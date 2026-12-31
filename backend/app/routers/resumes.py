import hashlib
import os
import logging
import re
import difflib
import uuid
from datetime import datetime
from pathlib import Path
from typing import Literal
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.database import get_db
from app.models.resume import Resume
from app.models.resume_builder import ResumeBuilderDocument, ResumeBuilderDraft
from app.models.resume_skill import ResumeSkill
from app.models.resume_version import ResumeVersion
from app.models.student import Student
from app.schemas.resume import (
    ATSPreviewOut,
    BulletAnalysisOut,
    JobDescriptionEvaluationOut,
    JobDescriptionEvaluationRequest,
    ResumeOut,
)
from app.schemas.resume_builder import ResumeBuilderContent, ResumeBuilderDraftOut
from app.schemas.resume_optimization import (
    ResumeOptimizationOut,
    ResumeOptimizationPdfRequest,
    ResumeOptimizationRequest,
    ResumeOptimizationSuggestionsOut,
    ResumeVersionCreate,
    ResumeVersionOut,
    ResumeVersionUpdate,
)
from app.services.resume.builder_pdf import (
    extract_optimized_resume_name,
    generate_built_resume,
    generate_optimized_resume_pdf,
)
from app.services.resume.certificate_extractor import (
    MAX_DOCUMENT_BYTES,
    extract_certificate_information,
)
from app.services.resume.resume_parser import extract_text, score_resume
from app.services.resume.skill_extractor import extract_skills
from app.services.resume.report_generator import generate_resume_report
from app.services.resume.job_match_evaluator import evaluate_resume_for_job
from app.services.resume.optimization import (
    analyze_resume,
    generate_resume_suggestions as build_resume_suggestions,
    get_student_resume_source,
)
from app.services.ai.gemini_service import (
    analyze_resume_bullets_with_ai,
    grade_resume_with_ai,
)

router = APIRouter(prefix="/resumes", tags=["resumes"])
logger = logging.getLogger(__name__)

UPLOAD_DIR = "app/uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)
RESUME_BUILDER_DOCUMENT_DIR = Path(__file__).resolve().parents[1] / "uploads" / "resume-builder"
DOCUMENT_TYPES = {
    "application/pdf": (".pdf", b"%PDF-"),
    "image/jpeg": (".jpg", b"\xff\xd8\xff"),
    "image/png": (".png", b"\x89PNG\r\n\x1a\n"),
}

BULLET_LINE = re.compile(r"^\s*(?:[•●▪◦‣*-]|\d{1,2}[.)])\s+(.+?)\s*$")


def _extract_resume_bullets(resume_text: str) -> list[str]:
    bullets = []
    for line in resume_text.splitlines():
        match = BULLET_LINE.match(line)
        if match:
            bullet = match.group(1).strip()
            if bullet:
                bullets.append(bullet)
    return bullets[:10]


def _default_builder_content(student):
    return {
        "full_name": student.fullname or "",
        "email": student.email or "",
        "phone": student.phone_number or "",
        "location": "",
        "linkedin_url": student.linkedin_url or "",
        "github_url": student.github_url or "",
        "portfolio_url": "",
        "summary": "",
        "education": [],
        "experience": [],
        "projects": [],
        "skills": [],
        "certifications": [],
        "hackathons": [],
        "achievements": [],
    }


def _validate_document_references(db, student_id, content):
    references = [
        ("certification", item.document_id)
        for item in content.certifications
        if item.document_id is not None
    ] + [
        ("achievement", item.document_id)
        for item in content.achievements
        if item.document_id is not None
    ]
    document_ids = [document_id for _, document_id in references]
    if len(document_ids) != len(set(document_ids)):
        raise HTTPException(status_code=422, detail="A certificate document can only be attached to one entry.")

    for category, document_id in references:
        document = (
            db.query(ResumeBuilderDocument)
            .filter(
                ResumeBuilderDocument.document_id == document_id,
                ResumeBuilderDocument.student_id == student_id,
                ResumeBuilderDocument.category == category,
            )
            .first()
        )
        if not document:
            raise HTTPException(status_code=422, detail="A certificate document is invalid or belongs to another account.")


def _detach_document_from_draft(db, student_id, document_id):
    draft = db.query(ResumeBuilderDraft).filter(ResumeBuilderDraft.student_id == student_id).first()
    if not draft:
        return
    content = dict(draft.content)
    for section in ("certifications", "achievements"):
        entries = []
        for entry in content.get(section, []):
            entry = dict(entry) if isinstance(entry, dict) else entry
            if isinstance(entry, dict) and entry.get("document_id") == document_id:
                entry["document_id"] = None
                entry["document_name"] = ""
            entries.append(entry)
        content[section] = entries
    draft.content = content


async def _read_certificate_upload(file):
    content_type = (file.content_type or "").split(";", 1)[0].strip().lower()
    file_type = DOCUMENT_TYPES.get(content_type)
    if not file_type:
        raise HTTPException(status_code=415, detail="Upload a PDF, JPEG, or PNG certificate.")

    contents = bytearray()
    while True:
        chunk = await file.read(64 * 1024)
        if not chunk:
            break
        contents.extend(chunk)
        if len(contents) > MAX_DOCUMENT_BYTES:
            raise HTTPException(status_code=413, detail="Document must be no larger than 8 MB.")

    file_bytes = bytes(contents)
    if not file_bytes.startswith(file_type[1]):
        raise HTTPException(status_code=415, detail="The document contents do not match its file type.")

    safe_filename = Path((file.filename or "certificate").replace("\\", "/")).name
    safe_filename = re.sub(r"[\x00-\x1f\x7f]", "", safe_filename).strip()[:255] or "certificate"
    return file_bytes, content_type, file_type[0], safe_filename


def _get_owned_version(db: Session, student_id: int, version_id: int) -> ResumeVersion:
    version = (
        db.query(ResumeVersion)
        .filter(
            ResumeVersion.version_id == version_id,
            ResumeVersion.student_id == student_id,
        )
        .first()
    )
    if not version:
        raise HTTPException(status_code=404, detail="Resume version not found.")
    return version


def _get_optimization_source(db: Session, student_id: int, source_version_id: int | None) -> dict:
    if source_version_id is not None:
        version = _get_owned_version(db, student_id, source_version_id)
        return {
            "source_name": version.name,
            "source_content": version.content,
            "source_type": "version",
            "resume_id": None,
            "file_path": None,
            "file_type": None,
        }
    return get_student_resume_source(db, student_id)


@router.get("/builder/{student_id}", response_model=ResumeBuilderDraftOut)
def get_resume_builder_draft(student_id: int, db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.student_id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    draft = db.query(ResumeBuilderDraft).filter(ResumeBuilderDraft.student_id == student_id).first()
    content = draft.content if draft else _default_builder_content(student)
    return {"student_id": student_id, "content": content}


@router.put("/builder/{student_id}", response_model=ResumeBuilderDraftOut)
def save_resume_builder_draft(
    student_id: int,
    content: ResumeBuilderContent,
    db: Session = Depends(get_db),
):
    student = db.query(Student).filter(Student.student_id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    _validate_document_references(db, student_id, content)
    draft = db.query(ResumeBuilderDraft).filter(ResumeBuilderDraft.student_id == student_id).first()
    if draft is None:
        draft = ResumeBuilderDraft(student_id=student_id, content=content.dict())
        db.add(draft)
    else:
        draft.content = content.dict()

    db.commit()
    db.refresh(draft)
    return {"student_id": student_id, "content": draft.content}


@router.post("/builder/{student_id}/documents")
async def upload_resume_builder_document(
    student_id: int,
    category: Literal["certification", "achievement"] = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not db.query(Student.student_id).filter(Student.student_id == student_id).first():
        raise HTTPException(status_code=404, detail="Student not found.")

    file_bytes, content_type, extension, original_filename = await _read_certificate_upload(file)
    file_hash = hashlib.sha256(file_bytes).hexdigest()
    existing = (
        db.query(ResumeBuilderDocument.document_id)
        .filter(
            ResumeBuilderDocument.student_id == student_id,
            ResumeBuilderDocument.sha256 == file_hash,
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="This document has already been uploaded.")

    try:
        extracted = await run_in_threadpool(
            extract_certificate_information,
            file_bytes,
            content_type,
            category,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except RuntimeError as error:
        logger.error("Local certificate OCR is unavailable for student %s: %s", student_id, error)
        raise HTTPException(status_code=503, detail=str(error)) from error

    student_directory = RESUME_BUILDER_DOCUMENT_DIR / str(student_id)
    student_directory.mkdir(parents=True, exist_ok=True)
    stored_filename = f"{uuid.uuid4().hex}{extension}"
    stored_path = student_directory / stored_filename
    stored_path.write_bytes(file_bytes)

    document = ResumeBuilderDocument(
        student_id=student_id,
        stored_filename=stored_filename,
        original_filename=original_filename,
        content_type=content_type,
        category=category,
        sha256=file_hash,
    )
    db.add(document)
    try:
        db.commit()
        db.refresh(document)
    except IntegrityError as error:
        db.rollback()
        if stored_path.exists():
            stored_path.unlink()
        existing = (
            db.query(ResumeBuilderDocument.document_id)
            .filter(
                ResumeBuilderDocument.student_id == student_id,
                ResumeBuilderDocument.sha256 == file_hash,
            )
            .first()
        )
        if existing:
            raise HTTPException(status_code=409, detail="This document has already been uploaded.") from error
        logger.exception("Could not save certificate document for student %s", student_id)
        raise HTTPException(status_code=500, detail="Could not save the uploaded document.") from error
    except SQLAlchemyError as error:
        db.rollback()
        if stored_path.exists():
            stored_path.unlink()
        logger.exception("Could not save certificate document for student %s", student_id)
        raise HTTPException(status_code=500, detail="Could not save the uploaded document.") from error

    return {
        "document_id": document.document_id,
        "original_filename": original_filename,
        "category": category,
        "extracted": extracted,
    }


@router.delete("/builder/{student_id}/documents/{document_id}", status_code=204)
def delete_resume_builder_document(
    student_id: int,
    document_id: int,
    db: Session = Depends(get_db),
):
    document = (
        db.query(ResumeBuilderDocument)
        .filter(
            ResumeBuilderDocument.document_id == document_id,
            ResumeBuilderDocument.student_id == student_id,
        )
        .first()
    )
    if not document:
        raise HTTPException(status_code=404, detail="Certificate document not found.")

    student_directory = (RESUME_BUILDER_DOCUMENT_DIR / str(student_id)).resolve()
    stored_path = (student_directory / document.stored_filename).resolve()
    if stored_path.parent != student_directory:
        logger.error("Invalid stored certificate path for document %s", document_id)
        raise HTTPException(status_code=500, detail="Certificate document storage is invalid.")
    try:
        if stored_path.exists():
            stored_path.unlink()
    except OSError as error:
        logger.exception("Could not delete certificate file %s", document_id)
        raise HTTPException(status_code=500, detail="Could not delete the certificate document.") from error

    _detach_document_from_draft(db, student_id, document_id)
    db.delete(document)
    db.commit()
    return Response(status_code=204)


@router.get("/optimization/source/{student_id}")
def get_resume_optimization_source(student_id: int, db: Session = Depends(get_db)):
    try:
        source = get_student_resume_source(db, student_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {key: source[key] for key in ("source_name", "source_content", "source_type", "resume_id")}


@router.post("/optimization/analyze", response_model=ResumeOptimizationOut)
def optimize_resume(request: ResumeOptimizationRequest, db: Session = Depends(get_db)):
    try:
        source = _get_optimization_source(db, request.student_id, request.source_version_id)
        return analyze_resume(source, request.experience_level, request.job_description)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except TimeoutError as error:
        logger.warning("Resume optimization timed out for student %s", request.student_id)
        raise HTTPException(
            status_code=504,
            detail="Resume analysis took too long. Please try again.",
        ) from error
    except Exception as error:
        logger.exception("Resume optimization failed for student %s", request.student_id)
        raise HTTPException(
            status_code=502,
            detail="Resume optimization is temporarily unavailable. Please try again.",
        ) from error


@router.post("/optimization/suggestions", response_model=ResumeOptimizationSuggestionsOut)
def optimize_resume_suggestions(
    request: ResumeOptimizationRequest,
    db: Session = Depends(get_db),
):
    try:
        source = _get_optimization_source(db, request.student_id, request.source_version_id)
        return build_resume_suggestions(
            source,
            request.experience_level,
            request.job_description,
        )
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except TimeoutError as error:
        logger.warning("Resume suggestions timed out for student %s", request.student_id)
        raise HTTPException(
            status_code=504,
            detail="AI rewrite suggestions timed out. Resume insights are still available.",
        ) from error
    except Exception as error:
        logger.exception("Resume suggestions failed for student %s", request.student_id)
        raise HTTPException(
            status_code=502,
            detail="AI rewrite suggestions are temporarily unavailable.",
        ) from error


@router.post("/optimization/pdf")
def download_optimized_resume_pdf(request: ResumeOptimizationPdfRequest):
    if not request.content.strip():
        raise HTTPException(status_code=422, detail="Resume content cannot be empty.")
    pdf_buffer = generate_optimized_resume_pdf(request.content)
    full_name = extract_optimized_resume_name(request.content)
    safe_name = re.sub(r"[^A-Za-z0-9_-]+", "-", full_name).strip("-_") or "optimized-resume"
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}.pdf"'},
    )


@router.get("/optimization/versions/{student_id}", response_model=list[ResumeVersionOut])
def list_resume_versions(student_id: int, db: Session = Depends(get_db)):
    if not db.query(Student.student_id).filter(Student.student_id == student_id).first():
        raise HTTPException(status_code=404, detail="Student not found.")
    return (
        db.query(ResumeVersion)
        .filter(ResumeVersion.student_id == student_id)
        .order_by(ResumeVersion.updated_at.desc(), ResumeVersion.version_id.desc())
        .all()
    )


@router.post("/optimization/versions/{student_id}", response_model=ResumeVersionOut, status_code=201)
def create_resume_version(
    student_id: int,
    request: ResumeVersionCreate,
    db: Session = Depends(get_db),
):
    if not db.query(Student.student_id).filter(Student.student_id == student_id).first():
        raise HTTPException(status_code=404, detail="Student not found.")
    if request.parent_version_id is not None:
        _get_owned_version(db, student_id, request.parent_version_id)
    if not request.content.strip() or not request.original_content.strip():
        raise HTTPException(status_code=422, detail="Resume version content cannot be empty.")

    version = ResumeVersion(
        student_id=student_id,
        parent_version_id=request.parent_version_id,
        name=request.name.strip(),
        target_role=request.target_role.strip(),
        original_content=request.original_content,
        content=request.content,
    )
    db.add(version)
    db.commit()
    db.refresh(version)
    return version


@router.put("/optimization/versions/{student_id}/{version_id}", response_model=ResumeVersionOut)
def update_resume_version(
    student_id: int,
    version_id: int,
    request: ResumeVersionUpdate,
    db: Session = Depends(get_db),
):
    version = _get_owned_version(db, student_id, version_id)
    if not request.content.strip():
        raise HTTPException(status_code=422, detail="Resume version content cannot be empty.")
    version.name = request.name.strip()
    version.target_role = request.target_role.strip()
    version.content = request.content
    db.commit()
    db.refresh(version)
    return version


@router.delete("/optimization/versions/{student_id}/{version_id}")
def delete_resume_version(student_id: int, version_id: int, db: Session = Depends(get_db)):
    version = _get_owned_version(db, student_id, version_id)
    db.query(ResumeVersion).filter(ResumeVersion.parent_version_id == version_id).update(
        {"parent_version_id": None},
        synchronize_session=False,
    )
    db.delete(version)
    db.commit()
    return {"message": "Resume version deleted."}


@router.get("/optimization/versions/{student_id}/{version_id}/compare")
def compare_resume_version(student_id: int, version_id: int, db: Session = Depends(get_db)):
    version = _get_owned_version(db, student_id, version_id)
    before_score = score_resume(version.original_content)
    after_score = score_resume(version.content)
    changes = []
    before_lines = version.original_content.splitlines()
    after_lines = version.content.splitlines()
    for operation, before_start, before_end, after_start, after_end in difflib.SequenceMatcher(
        a=before_lines,
        b=after_lines,
        autojunk=False,
    ).get_opcodes():
        if operation in ("delete", "replace"):
            changes.extend({"type": "removed", "text": line} for line in before_lines[before_start:before_end])
        if operation in ("insert", "replace"):
            changes.extend({"type": "added", "text": line} for line in after_lines[after_start:after_end])
    return {
        "version_id": version.version_id,
        "name": version.name,
        "target_role": version.target_role,
        "original_content": version.original_content,
        "content": version.content,
        "changes": changes,
        "before": {
            "quality_score": before_score["resume_quality_score"],
            "ats_score": before_score["ats_compatibility_score"],
        },
        "after": {
            "quality_score": after_score["resume_quality_score"],
            "ats_score": after_score["ats_compatibility_score"],
        },
    }


@router.get("/builder/{student_id}/pdf")
def download_built_resume(student_id: int, db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.student_id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    draft = db.query(ResumeBuilderDraft).filter(ResumeBuilderDraft.student_id == student_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Save your resume draft before downloading it.")

    content = ResumeBuilderContent(**draft.content)
    pdf_buffer = generate_built_resume(content)
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="resume.pdf"'},
    )


@router.post("/upload/{student_id}", response_model=ResumeOut)
async def upload_resume(student_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    filename = file.filename
    ext = filename.split(".")[-1].upper()
    if ext not in ("PDF", "DOCX"):
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported.")

    file_bytes = await file.read()

    db.query(Resume).filter(Resume.student_id == student_id, Resume.is_latest == True).update({"is_latest": False})

    file_path = os.path.join(UPLOAD_DIR, f"{student_id}_{filename}")
    with open(file_path, "wb") as f:
        f.write(file_bytes)

    try:
        extracted = extract_text(file_bytes, ext)
        try:
            nlp_result = grade_resume_with_ai(extracted)
            print(f"[GEMINI SUCCESS - resume]: {nlp_result}")
        except Exception as e:
            print(f"[GEMINI ERROR - resume]: {e}")
            nlp_result = {}
        dss_result = score_resume(extracted, nlp_result.get("skills", []))
        result = {**dss_result, **nlp_result}
        extraction_status = "Completed"
    except Exception as e:
        print(f"[EXTRACTION ERROR]: {e}")
        extracted = ""
        result = None
        extraction_status = "Failed"

    resume = Resume(
        student_id=student_id,
        file_path=file_path,
        file_name=filename,
        file_type=ext,
        extracted_text=extracted,
        extraction_status=extraction_status,
        resume_quality_score=result.get("resume_quality_score", 0) if result else None,
        ats_compatibility_score=result.get("ats_compatibility_score", 0) if result else None,
        is_latest=True,
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)

    if result:
        resume.resume_score_breakdown = result.get("resume_score_breakdown", {})
        resume.ats_score_breakdown = result.get("ats_score_breakdown", {})
        resume.missing_sections = result.get("missing_sections", [])
        resume.detected_issues = result.get("detected_issues", [])
        resume.improvement_suggestions = result.get("improvement_suggestions", "")
        resume.evaluation_status = "Completed"
        resume.evaluated_at = datetime.now()
        db.add(resume)
        db.commit()

    skills_found = result.get("skills", []) if result else []
    if extracted and skills_found:
        for skill in skills_found:
            db.add(ResumeSkill(resume_id=resume.resume_id, **skill))
        db.commit()

    return {
        "resume_id": resume.resume_id,
        "student_id": resume.student_id,
        "file_name": resume.file_name,
        "file_type": resume.file_type,
        "resume_quality_score": resume.resume_quality_score,
        "ats_compatibility_score": resume.ats_compatibility_score,
        "extraction_status": resume.extraction_status,
        "evaluation": result,
        "skills": skills_found,
    }


@router.get("/latest/{student_id}", response_model=ResumeOut)
def get_latest_resume(student_id: int, db: Session = Depends(get_db)):
    resume = db.query(Resume).filter(Resume.student_id == student_id, Resume.is_latest == True).first()
    if not resume:
        raise HTTPException(status_code=404, detail="No resume found for this student.")

    eval_data = None
    if resume.evaluation_status == "Completed":
        eval_data = {
            "resume_quality_score": resume.resume_quality_score,
            "ats_compatibility_score": resume.ats_compatibility_score,
            "resume_score_breakdown": resume.resume_score_breakdown,
            "ats_score_breakdown": resume.ats_score_breakdown,
            "missing_sections": resume.missing_sections,
            "detected_issues": resume.detected_issues,
            "improvement_suggestions": resume.improvement_suggestions,
        }

    skills = [
        {
            "skill_name": skill.skill_name,
            "skill_category": skill.skill_category,
            "confidence_score": skill.confidence_score,
        }
        for skill in db.query(ResumeSkill)
        .filter(ResumeSkill.resume_id == resume.resume_id)
        .order_by(ResumeSkill.resume_skill_id)
        .all()
    ]

    return {
        "resume_id": resume.resume_id,
        "student_id": resume.student_id,
        "file_name": resume.file_name,
        "file_type": resume.file_type,
        "resume_quality_score": resume.resume_quality_score,
        "ats_compatibility_score": resume.ats_compatibility_score,
        "extraction_status": resume.extraction_status,
        "evaluation": eval_data,
        "skills": skills,
    }


@router.get("/{resume_id}/ats-preview", response_model=ATSPreviewOut)
def get_ats_preview(resume_id: int, db: Session = Depends(get_db)):
    resume = db.query(Resume).filter(Resume.resume_id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")
    if not resume.extracted_text:
        raise HTTPException(
            status_code=422,
            detail="No readable text was extracted from this resume.",
        )
    return {"extracted_text": resume.extracted_text}


@router.post("/{resume_id}/analyze-bullets", response_model=BulletAnalysisOut)
def analyze_resume_bullets(resume_id: int, db: Session = Depends(get_db)):
    resume = db.query(Resume).filter(Resume.resume_id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")

    bullets = _extract_resume_bullets(resume.extracted_text or "")
    if not bullets:
        raise HTTPException(
            status_code=422,
            detail="No bullet points were detected in this resume. Use bullet points in your resume and upload it again.",
        )

    try:
        return {"bullets": analyze_resume_bullets_with_ai(bullets)}
    except Exception as error:
        logger.exception("Failed to analyze resume bullets for resume %s", resume_id)
        raise HTTPException(
            status_code=502,
            detail="Bullet analysis is temporarily unavailable. Please try again.",
        ) from error


@router.post(
    "/{resume_id}/evaluate-job",
    response_model=JobDescriptionEvaluationOut,
)
def evaluate_resume_against_job(
    resume_id: int,
    request: JobDescriptionEvaluationRequest,
    db: Session = Depends(get_db),
):
    resume = db.query(Resume).filter(Resume.resume_id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")
    if not request.job_description.strip():
        raise HTTPException(status_code=422, detail="Job description cannot be empty.")

    try:
        return evaluate_resume_for_job(resume.extracted_text or "", request.job_description)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/{resume_id}/report")
def download_resume_report(resume_id: int, db: Session = Depends(get_db)):
    resume = db.query(Resume).filter(Resume.resume_id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")

    student = db.query(Student).filter(Student.student_id == resume.student_id).first()
    skill_rows = db.query(ResumeSkill).filter(ResumeSkill.resume_id == resume_id).all()
    skills = [{"skill_name": s.skill_name} for s in skill_rows]

    pdf_buffer = generate_resume_report(
        student_name=student.fullname if student else "Unknown",
        file_name=resume.file_name,
        resume_quality_score=resume.resume_quality_score or 0,
        ats_compatibility_score=resume.ats_compatibility_score or 0,
        missing_sections=resume.missing_sections or [],
        detected_issues=resume.detected_issues or [],
        improvement_suggestions=resume.improvement_suggestions or "",
        skills=skills,
    )

    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=resume_report_{resume_id}.pdf"},
    )