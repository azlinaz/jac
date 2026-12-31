import json

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session

from app.database import get_db
from app.database import SessionLocal
from app.models.job import Job
from app.models.job_required_skill import JobRequiredSkill
from app.models.job_application import JobApplication
from app.models.simulation_attempt import StudentSimulationAttempt
from app.models.simulation_task import SimulationTask
from app.models.career_portfolio import CareerPortfolio
from app.models.resume import Resume
from app.models.resume_skill import ResumeSkill
from app.models.industry import IndustryRepresentative
from app.schemas.job import JobOut, JobApplicationCreate, JobApplicationOut
from app.services.career_opportunities.skill_matcher import calculate_compatibility
from app.schemas.job import JobCreate, JobUpdate, ApplicantOut, StatusUpdate
from app.models.student import Student
from app.models.job_match_analysis import JobMatchAnalysis
from app.services.job_ai_matching import (
    analyze_detailed,
    blended_score,
    ensure_embedding,
    extract_requirements,
    extract_skills_from_scope,
    fallback_detailed_match,
    text_hash,
)
from app.services.ai.embedding_service import cosine_similarity


router = APIRouter(prefix="/jobs", tags=["jobs"])


def _job_scope(job) -> str:
    return job.job_scope or job.responsibilities or ""


def _job_required_names(db: Session, job: Job) -> list[str]:
    required = db.query(JobRequiredSkill).filter(JobRequiredSkill.job_id == job.job_id).all()
    names = [skill.skill_name for skill in required]

    requirements = job.job_requirements or {}
    names.extend(requirements.get("hard_skills") or [])
    names.extend(requirements.get("tools") or [])
    names.extend(requirements.get("soft_skills") or [])
    names.extend(job.ai_suggested_skills or [])
    names.extend(extract_skills_from_scope(_job_scope(job)))

    deduplicated = []
    seen = set()
    for name in names:
        if not name:
            continue
        key = name.strip().casefold()
        if key not in seen:
            seen.add(key)
            deduplicated.append(name.strip())
    return deduplicated


def _extract_job_requirements(job_id: int) -> None:
    db = SessionLocal()
    try:
        job = db.query(Job).filter(Job.job_id == job_id).first()
        if not job:
            return
        scope = job.job_scope or job.responsibilities or ""
        source_hash = text_hash(job.job_description or "", scope)
        if job.requirements_text_hash == source_hash and job.job_requirements:
            return
        requirements = extract_requirements(job.job_description or "", scope)
        if not requirements:
            scope_skills = extract_skills_from_scope(scope)
            requirements = {
                "responsibilities": [scope] if scope else [],
                "hard_skills": scope_skills,
                "tools": [],
                "soft_skills": [],
                "implied_expectations": [],
                "experience_level": "unknown",
                "summary": "",
            }
        job.job_requirements = requirements
        job.requirements_text_hash = source_hash
        poster_skills = db.query(JobRequiredSkill).filter(JobRequiredSkill.job_id == job_id).all()
        extracted_skills = list(dict.fromkeys(requirements.get("hard_skills", []) + requirements.get("tools", [])))
        if not poster_skills:
            for skill in extracted_skills:
                db.add(JobRequiredSkill(job_id=job_id, skill_name=skill, proficiency_level=None))
            job.ai_suggested_skills = []
        else:
            existing = {skill.skill_name.casefold() for skill in poster_skills}
            job.ai_suggested_skills = [skill for skill in extracted_skills if skill.casefold() not in existing]
        embedding_source = "\n".join([
            job.job_description or "",
            scope,
            json.dumps(requirements, ensure_ascii=False),
        ])
        job.embedding, job.embedding_text_hash = ensure_embedding(
            embedding_source, job.embedding, job.embedding_text_hash
        )
        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()


def _get_student_skills(db: Session, student_id: int) -> list[str]:
    student = db.query(Student).filter(Student.student_id == student_id).first()
    skills = list(student.skills or []) if student and student.skills else []
    resume = db.query(Resume).filter(Resume.student_id == student_id, Resume.is_latest == True).first()
    if resume:
        skills.extend(
            s.skill_name
            for s in db.query(ResumeSkill).filter(ResumeSkill.resume_id == resume.resume_id).all()
        )

    deduplicated = []
    seen = set()
    for skill in skills:
        if not skill:
            continue
        key = str(skill).strip().casefold()
        if key not in seen:
            seen.add(key)
            deduplicated.append(str(skill).strip())
    return deduplicated


def _simulation_completed(db: Session, student_id: int, job_id: int) -> bool:
    return db.query(StudentSimulationAttempt).filter(
        StudentSimulationAttempt.student_id == student_id,
        StudentSimulationAttempt.job_id == job_id,
        StudentSimulationAttempt.attempt_status == "Completed",
    ).first() is not None


def _company_details(db: Session, industry_id: int | None) -> dict:
    if industry_id is None:
        return {}
    industry = db.query(IndustryRepresentative).filter(
        IndustryRepresentative.industry_id == industry_id
    ).first()
    if not industry:
        return {}
    return {
        "company_name": industry.company_name,
        "company_logo_url": industry.logo_url,
        "industry_sector": industry.industry_sector,
    }


@router.get("", response_model=list[JobOut])
def list_jobs(student_id: int, db: Session = Depends(get_db)):
    jobs = db.query(Job).all()
    student_skills = _get_student_skills(db, student_id)
    resume = db.query(Resume).filter(Resume.student_id == student_id, Resume.is_latest == True).first()
    student = db.query(Student).filter(Student.student_id == student_id).first()
    resume_source = "\n".join([
        resume.extracted_text or "" if resume else "",
        json.dumps({
            "skills": student.skills if student and student.skills else [],
            "projects": student.projects if student and student.projects else [],
            "certificates": student.certificates if student and student.certificates else [],
            "activities": student.activities if student and student.activities else [],
        }, ensure_ascii=False),
    ])
    resume_embedding = None
    if resume:
        resume_embedding, resume.embedding_text_hash = ensure_embedding(
            resume_source, resume.embedding, resume.embedding_text_hash
        )
        resume.embedding = resume_embedding
        db.commit()

    results = []
    for job in jobs:
        required = db.query(JobRequiredSkill).filter(JobRequiredSkill.job_id == job.job_id).all()
        required_names = _job_required_names(db, job)

        match = calculate_compatibility(student_skills, required_names)
        company = _company_details(db, job.industry_id)
        skill_overlap = match["compatibility_score"] / 100 if required_names else 0
        embedding_similarity = 0
        if resume_embedding and job.embedding:
            embedding_similarity = max(0.0, (cosine_similarity(resume_embedding, job.embedding) + 1) / 2)
        score = blended_score(embedding_similarity, skill_overlap) if resume_embedding and job.embedding else match["compatibility_score"]
        label = "strong" if score >= 80 else "good" if score >= 60 else "partial"

        results.append({
            "job_id": job.job_id,
            "industry_id": job.industry_id,
            "job_title": job.job_title,
            **company,
            "posted_at": job.posted_at,
            "job_description": job.job_description,
            "responsibilities": job.responsibilities,
            "job_scope": job.job_scope or job.responsibilities,
            "job_requirements": job.job_requirements,
            "ai_suggested_skills": job.ai_suggested_skills or [],
            "location": job.location,
            "salary": job.salary,
            "job_type": job.job_type,
            "required_skills": [{"skill_name": r.skill_name, "proficiency_level": r.proficiency_level} for r in required],
            "compatibility_score": score,
            "match_label": label,
            "matched_skills": match["matched_skills"],
            "missing_skills": match["missing_skills"],
            "simulation_completed": _simulation_completed(db, student_id, job.job_id),
        })

    results.sort(key=lambda j: j["compatibility_score"], reverse=True)
    return results


@router.get("/calendar/{student_id}")
def get_student_calendar_events(student_id: int, db: Session = Depends(get_db)):
    applications = db.query(JobApplication).filter(JobApplication.student_id == student_id).all()
    jobs = db.query(Job).all()
    events = []

    for job in jobs:
        if job.posted_at:
            events.append({
                "id": f"job-{job.job_id}",
                "date": job.posted_at.isoformat(),
                "title": job.job_title or "New opportunity",
                "type": "opportunity",
            })

    for application in applications:
        if application.application_type == "internal":
            job = db.query(Job).filter(Job.job_id == application.job_id).first()
            if application.applied_at:
                events.append({
                    "id": f"application-{application.application_id}",
                    "date": application.applied_at.isoformat(),
                    "title": job.job_title if job else "Job application",
                    "type": "application",
                    "status": application.application_status,
                })
        else:
            title = f"{application.role_title or 'Application'} at {application.company_name or 'company'}"
            if application.application_date:
                events.append({
                    "id": f"tracked-{application.application_id}",
                    "date": application.application_date.isoformat(),
                    "title": title,
                    "type": "application",
                    "status": application.status,
                    "source": application.source,
                })
            if application.interview_date:
                events.append({
                    "id": f"tracked-interview-{application.application_id}",
                    "date": application.interview_date.isoformat(),
                    "title": f"Interview: {application.role_title or 'Application'} at {application.company_name or 'company'}",
                    "type": "interview",
                    "status": application.status,
                    "source": application.source,
                })
            if application.offer_date:
                events.append({
                    "id": f"tracked-offer-{application.application_id}",
                    "date": application.offer_date.isoformat(),
                    "title": f"Offer: {application.role_title or 'Application'} at {application.company_name or 'company'}",
                    "type": "offer",
                    "status": application.status,
                    "source": application.source,
                })

    return events


@router.get("/{job_id}", response_model=JobOut)
def get_job(job_id: int, student_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.job_id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    required = db.query(JobRequiredSkill).filter(JobRequiredSkill.job_id == job.job_id).all()
    required_names = _job_required_names(db, job)
    student_skills = _get_student_skills(db, student_id)
    match = calculate_compatibility(student_skills, required_names)
    resume = db.query(Resume).filter(Resume.student_id == student_id, Resume.is_latest == True).first()
    student = db.query(Student).filter(Student.student_id == student_id).first()
    resume_source = "\n".join([
        resume.extracted_text or "" if resume else "",
        json.dumps({
            "skills": student.skills if student and student.skills else [],
            "projects": student.projects if student and student.projects else [],
        }, ensure_ascii=False),
    ])
    resume_embedding = None
    if resume:
        resume_embedding, resume.embedding_text_hash = ensure_embedding(
            resume_source, resume.embedding, resume.embedding_text_hash
        )
        resume.embedding = resume_embedding
        db.commit()
    embedding_similarity = 0
    if resume_embedding and job.embedding:
        embedding_similarity = max(0.0, (cosine_similarity(resume_embedding, job.embedding) + 1) / 2)
    skill_overlap = match["compatibility_score"] / 100 if required_names else 0
    score = blended_score(embedding_similarity, skill_overlap) if resume_embedding and job.embedding else match["compatibility_score"]
    label = "strong" if score >= 80 else "good" if score >= 60 else "partial"
    company = _company_details(db, job.industry_id)

    return {
        "job_id": job.job_id,
        "job_title": job.job_title,
        **company,
        "posted_at": job.posted_at,
        "job_description": job.job_description,
        "responsibilities": job.responsibilities,
        "job_scope": job.job_scope or job.responsibilities,
        "job_requirements": job.job_requirements,
        "ai_suggested_skills": job.ai_suggested_skills or [],
        "location": job.location,
        "salary": job.salary,
        "job_type": job.job_type,
        "required_skills": [{"skill_name": r.skill_name, "proficiency_level": r.proficiency_level} for r in required],
        "compatibility_score": score,
        "match_label": label,
        "matched_skills": match["matched_skills"],
        "missing_skills": match["missing_skills"],
        "simulation_completed": _simulation_completed(db, student_id, job.job_id),
    }


@router.post("/{job_id}/analyze")
def analyze_job_fit(job_id: int, student_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.job_id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    resume = db.query(Resume).filter(Resume.student_id == student_id, Resume.is_latest == True).first()
    student = db.query(Student).filter(Student.student_id == student_id).first()
    profile = {
        "resume_text": resume.extracted_text if resume else "",
        "skills": student.skills if student and student.skills else [],
        "projects": student.projects if student and student.projects else [],
        "certificates": student.certificates if student and student.certificates else [],
        "activities": student.activities if student and student.activities else [],
    }
    resume_version = text_hash(profile["resume_text"] or "", json.dumps(profile, ensure_ascii=False))
    cached = db.query(JobMatchAnalysis).filter(
        JobMatchAnalysis.student_id == student_id,
        JobMatchAnalysis.job_id == job_id,
        JobMatchAnalysis.resume_version_hash == resume_version,
    ).order_by(JobMatchAnalysis.created_at.desc()).first()
    if cached:
        return cached.analysis

    requirements = job.job_requirements or {}
    result = analyze_detailed(requirements, _job_scope(job), profile)
    if result is None:
        result = fallback_detailed_match(
            _job_required_names(db, job),
            _get_student_skills(db, student_id),
        )

    db.add(JobMatchAnalysis(
        student_id=student_id,
        job_id=job_id,
        resume_id=resume.resume_id if resume else None,
        resume_version_hash=resume_version,
        analysis=result,
    ))
    db.commit()
    return result


@router.post("/apply", response_model=JobApplicationOut)
def apply_to_job(data: JobApplicationCreate, db: Session = Depends(get_db)):
    if not _simulation_completed(db, data.student_id, data.job_id):
        raise HTTPException(status_code=403, detail="Complete the career simulation for this job before applying.")

    existing = db.query(JobApplication).filter(
        JobApplication.student_id == data.student_id,
        JobApplication.job_id == data.job_id,
        JobApplication.application_type == "internal",
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="You have already applied to this job.")

    application = JobApplication(
        student_id=data.student_id,
        application_type="internal",
        source="AI-CROS",
        resume_id=data.resume_id,
        job_id=data.job_id,
        status="Pending",
    )
    db.add(application)
    db.commit()
    db.refresh(application)
    return application

@router.get("/applications/{student_id}", response_model=list[JobApplicationOut])
def get_my_applications(student_id: int, db: Session = Depends(get_db)):
    applications = (
        db.query(JobApplication)
        .filter(
            JobApplication.student_id == student_id,
            JobApplication.application_type == "internal",
        )
        .order_by(JobApplication.applied_at.desc(), JobApplication.application_id.desc())
        .all()
    )

    results = []
    for app in applications:
        job = db.query(Job).filter(Job.job_id == app.job_id).first()
        industry = (
            db.query(IndustryRepresentative)
            .filter(IndustryRepresentative.industry_id == job.industry_id)
            .first()
            if job and job.industry_id
            else None
        )
        results.append({
            "application_id": app.application_id,
            "student_id": app.student_id,
            "resume_id": app.resume_id,
            "job_id": app.job_id,
            "job_title": job.job_title if job else None,
            "company_name": industry.company_name if industry else None,
            "applied_at": app.applied_at,
            "application_status": app.application_status,
        })
    return results


@router.post("", response_model=JobOut)
def create_job(data: JobCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    job = Job(
        industry_id=data.industry_id,
        job_title=data.job_title,
        job_description=data.job_description,
        responsibilities=data.job_scope or data.responsibilities,
        job_scope=data.job_scope or data.responsibilities,
        location=data.location,
        salary=data.salary,
        job_type=data.job_type,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    company = _company_details(db, job.industry_id)

    for skill in data.required_skills:
        db.add(JobRequiredSkill(job_id=job.job_id, skill_name=skill.skill_name, proficiency_level=skill.proficiency_level))
    db.commit()
    background_tasks.add_task(_extract_job_requirements, job.job_id)

    return {
        "job_id": job.job_id,
        "job_title": job.job_title,
        **company,
        "posted_at": job.posted_at,
        "job_description": job.job_description,
        "responsibilities": job.responsibilities,
        "job_scope": job.job_scope,
        "location": job.location,
        "salary": job.salary,
        "job_type": job.job_type,
        "required_skills": [{"skill_name": s.skill_name, "proficiency_level": s.proficiency_level} for s in data.required_skills],
        "compatibility_score": None,
        "matched_skills": [],
        "missing_skills": [],
    }


@router.put("/{job_id}", response_model=JobOut)
def update_job(job_id: int, industry_id: int, data: JobUpdate, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.job_id == job_id, Job.industry_id == industry_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found for this industry.")

    job.job_title = data.job_title
    old_description = job.job_description or ""
    old_scope = job.job_scope or job.responsibilities or ""
    job.job_description = data.job_description
    job.job_scope = data.job_scope or data.responsibilities
    job.responsibilities = data.job_scope or data.responsibilities
    job.location = data.location
    job.salary = data.salary
    job.job_type = data.job_type

    db.query(JobRequiredSkill).filter(JobRequiredSkill.job_id == job.job_id).delete(synchronize_session=False)
    required_skills = []
    for skill in data.required_skills:
        required_skills.append({
            "skill_name": skill.skill_name,
            "proficiency_level": skill.proficiency_level,
        })
        db.add(JobRequiredSkill(
            job_id=job.job_id,
            skill_name=skill.skill_name,
            proficiency_level=skill.proficiency_level,
        ))

    db.commit()
    if old_description != (data.job_description or "") or old_scope != (data.job_scope or data.responsibilities or ""):
        job.requirements_text_hash = None
        db.commit()
        background_tasks.add_task(_extract_job_requirements, job.job_id)
    else:
        background_tasks.add_task(_extract_job_requirements, job.job_id)
    db.refresh(job)
    company = _company_details(db, job.industry_id)

    return {
        "job_id": job.job_id,
        "job_title": job.job_title,
        **company,
        "posted_at": job.posted_at,
        "job_description": job.job_description,
        "responsibilities": job.responsibilities,
        "location": job.location,
        "salary": job.salary,
        "job_type": job.job_type,
        "required_skills": required_skills,
        "compatibility_score": None,
        "matched_skills": [],
        "missing_skills": [],
    }


@router.delete("/{job_id}")
def delete_job(job_id: int, industry_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.job_id == job_id, Job.industry_id == industry_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found for this industry.")

    has_applications = db.query(JobApplication.application_id).filter(
        JobApplication.job_id == job_id,
        JobApplication.application_type == "internal",
    ).first()
    has_simulation_tasks = db.query(SimulationTask.task_id).filter(SimulationTask.job_id == job_id).first()
    has_simulation_attempts = db.query(StudentSimulationAttempt.attempt_id).filter(
        StudentSimulationAttempt.job_id == job_id
    ).first()
    has_portfolios = db.query(CareerPortfolio.portfolio_id).filter(CareerPortfolio.job_id == job_id).first()
    if any((has_applications, has_simulation_tasks, has_simulation_attempts, has_portfolios)):
        raise HTTPException(
            status_code=409,
            detail="This job has linked applications or career records and cannot be deleted.",
        )

    db.query(JobRequiredSkill).filter(JobRequiredSkill.job_id == job_id).delete(synchronize_session=False)
    db.delete(job)
    db.commit()
    return {"message": "Job deleted successfully."}


@router.get("/industry/{industry_id}", response_model=list[JobOut])
def get_jobs_by_industry(industry_id: int, db: Session = Depends(get_db)):
    jobs = db.query(Job).filter(Job.industry_id == industry_id).all()
    company = _company_details(db, industry_id)
    results = []
    for job in jobs:
        required = db.query(JobRequiredSkill).filter(JobRequiredSkill.job_id == job.job_id).all()
        results.append({
            "job_id": job.job_id,
            "industry_id": job.industry_id,
            "job_title": job.job_title,
            **company,
            "posted_at": job.posted_at,
            "job_description": job.job_description,
            "responsibilities": job.responsibilities,
            "location": job.location,
            "salary": job.salary,
            "job_type": job.job_type,
            "required_skills": [{"skill_name": r.skill_name, "proficiency_level": r.proficiency_level} for r in required],
            "compatibility_score": None,
            "matched_skills": [],
            "missing_skills": [],
        })
    return results


@router.get("/industry/{industry_id}/applicants", response_model=list[ApplicantOut])
def get_applicants(industry_id: int, db: Session = Depends(get_db)):
    job_ids = [j.job_id for j in db.query(Job).filter(Job.industry_id == industry_id).all()]
    if not job_ids:
        return []

    applications = db.query(JobApplication).filter(
        JobApplication.job_id.in_(job_ids),
        JobApplication.application_type == "internal",
    ).all()

    results = []
    for app in applications:
        student = db.query(Student).filter(Student.student_id == app.student_id).first()
        job = db.query(Job).filter(Job.job_id == app.job_id).first()
        results.append({
            "application_id": app.application_id,
            "student_id": app.student_id,
            "student_name": student.fullname if student else "Unknown",
            "job_id": app.job_id,
            "job_title": job.job_title if job else "Unknown",
            "application_status": app.application_status,
        })
    return results


@router.put("/applications/{application_id}/status", response_model=JobApplicationOut)
def update_application_status(application_id: int, data: StatusUpdate, db: Session = Depends(get_db)):
    application = db.query(JobApplication).filter(
        JobApplication.application_id == application_id,
        JobApplication.application_type == "internal",
    ).first()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found.")

    application.application_status = data.application_status
    db.commit()
    db.refresh(application)

    job = db.query(Job).filter(Job.job_id == application.job_id).first()
    return {
        "application_id": application.application_id,
        "student_id": application.student_id,
        "resume_id": application.resume_id,
        "job_id": application.job_id,
        "job_title": job.job_title if job else None,
        "application_status": application.application_status,
    }