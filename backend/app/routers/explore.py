import csv
import io
import json
from datetime import date
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, field_validator
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.student import Student
from app.models.explore import CareerPath, ProgrammeCareerMapping, StudentCareerTarget, student_career_bookmarks
from app.models.job_application import Application
from app.models.job import Job
from app.models.industry import IndustryRepresentative
from app.routers.admin_analytics import require_admin
from app.services.career_ranking import recommend_career_paths


router = APIRouter(prefix="/explore", tags=["explore"])


class ProfileInput(BaseModel):
    matric_number: Optional[str] = None
    fullname: Optional[str] = None
    email: Optional[str] = None
    phone_number: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    programme: Optional[str] = None
    level: Optional[str] = None
    year_of_study: Optional[int] = None
    internship_sem: bool = False

    @field_validator("level", mode="before")
    @classmethod
    def normalize_level(cls, value):
        if value is None:
            return None
        value = str(value).strip().casefold()
        return value or None


class CareerPathInput(BaseModel):
    name: str
    description: Optional[str] = None
    typical_roles: list[str] = []
    core_skills: list[str] = []
    tools: list[str] = []
    certifications: list[str] = []
    salary_min: Optional[float] = None
    salary_max: Optional[float] = None
    salary_source: Optional[str] = None
    salary_last_updated: Optional[date] = None
    source_url: Optional[str] = None


class MappingInput(BaseModel):
    programme: str
    career_path_id: int
    weight: float = 1


class ExternalApplicationInput(BaseModel):
    source: str
    company_name: str
    role_title: str
    status: str = "saved"
    application_date: Optional[date] = None
    interview_date: Optional[date] = None
    offer_date: Optional[date] = None
    url: Optional[str] = None


class ExternalApplicationStatusInput(BaseModel):
    status: str


def _path_output(path: CareerPath):
    return {
        "career_path_id": path.career_path_id,
        "name": path.name,
        "description": path.description,
        "typical_roles": path.typical_roles or [],
        "core_skills": path.core_skills or [],
        "tools": path.tools or [],
        "certifications": path.certifications or [],
        "salary_min": path.salary_min,
        "salary_max": path.salary_max,
        "salary_source": path.salary_source,
        "salary_last_updated": path.salary_last_updated,
        "source_url": path.source_url,
    }


@router.get("/config")
def mode_config():
    config_path = Path(__file__).resolve().parents[1] / "config" / "final_year_thresholds.json"
    return json.loads(config_path.read_text())


@router.get("/profile/{student_id}")
def get_profile(student_id: int, db: Session = Depends(get_db)):
    student = db.get(Student, student_id)
    if not student:
        raise HTTPException(404, "Student not found")
    return {
        "student_id": student.student_id, "matric_number": student.matric_number,
        "fullname": student.fullname, "email": student.email, "phone_number": student.phone_number,
        "linkedin_url": student.linkedin_url, "github_url": student.github_url,
        "programme": student.programme, "level": student.level,
        "year_of_study": student.year_of_study, "internship_sem": bool(student.internship_sem),
    }


@router.put("/profile/{student_id}")
def save_profile(student_id: int, data: ProfileInput, db: Session = Depends(get_db)):
    student = db.get(Student, student_id)
    if not student:
        raise HTTPException(404, "Student not found")
    if data.level not in (None, "diploma", "degree"):
        raise HTTPException(422, "level must be diploma or degree")
    values = data.model_dump()
    values["level"] = data.level
    if not values.get("fullname"):
        raise HTTPException(422, "fullname is required")
    if not values.get("email"):
        raise HTTPException(422, "email is required")
    for field, value in values.items():
        setattr(student, field, value)
    db.commit()
    return get_profile(student_id, db)


@router.get("/paths")
def paths(db: Session = Depends(get_db)):
    return [_path_output(path) for path in db.query(CareerPath).order_by(CareerPath.name).all()]


@router.get("/paths/{path_id}")
def path_detail(path_id: int, student_id: int, db: Session = Depends(get_db)):
    path = db.get(CareerPath, path_id)
    if not path:
        raise HTTPException(404, "Career path not found")
    student = db.get(Student, student_id)
    have = set(skill.get("name", "").casefold() for skill in (student.skills or []) if isinstance(skill, dict) and skill.get("rating", 0) >= 3)
    core = path.core_skills or []
    return {
        **_path_output(path),
        "you_already_have": [skill for skill in core if skill.casefold() in have],
        "to_learn": [skill for skill in core if skill.casefold() not in have],
    }


@router.get("/recommendations/{student_id}")
def recommendations(student_id: int, limit: int = 5, db: Session = Depends(get_db)):
    student = db.get(Student, student_id)
    if not student:
        raise HTTPException(404, "Student not found")
    mappings = db.query(ProgrammeCareerMapping).filter(ProgrammeCareerMapping.programme == (student.programme or "")).all()
    mapping_dicts = [{"career_path_id": m.career_path_id, "weight": m.weight} for m in mappings]
    paths = [_path_output(p) for p in db.query(CareerPath).all()]
    student_dict = {"interests": student.interests or [], "skills": student.skills or []}
    ranked = recommend_career_paths(student_dict, paths, mapping_dicts, limit)
    for item in ranked:
        overlap = item["overlap"]
        item["why"] = (
            f"Matches your interests/skills: {', '.join(overlap)}."
            if overlap else "Relevant because of its programme mapping."
        )
    return ranked


@router.put("/targets/{student_id}/{path_id}")
def set_target(student_id: int, path_id: int, db: Session = Depends(get_db)):
    if not db.get(Student, student_id) or not db.get(CareerPath, path_id):
        raise HTTPException(404, "Student or career path not found")
    target = db.get(StudentCareerTarget, student_id)
    if target:
        target.career_path_id = path_id
    else:
        db.add(StudentCareerTarget(student_id=student_id, career_path_id=path_id))
    db.commit()
    return {"career_path_id": path_id}


@router.post("/bookmarks/{student_id}/{path_id}")
def add_bookmark(student_id: int, path_id: int, db: Session = Depends(get_db)):
    db.execute(student_career_bookmarks.insert().values(student_id=student_id, career_path_id=path_id))
    db.commit()
    return {"status": "bookmarked"}


@router.delete("/bookmarks/{student_id}/{path_id}")
def remove_bookmark(student_id: int, path_id: int, db: Session = Depends(get_db)):
    db.execute(student_career_bookmarks.delete().where(
        student_career_bookmarks.c.student_id == student_id,
        student_career_bookmarks.c.career_path_id == path_id,
    ))
    db.commit()
    return {"status": "removed"}


@router.post("/admin/paths")
def create_path(data: CareerPathInput, db: Session = Depends(get_db), _: int = Depends(require_admin)):
    path = CareerPath(**data.model_dump())
    db.add(path)
    db.commit()
    db.refresh(path)
    return _path_output(path)


@router.put("/admin/paths/{path_id}")
def update_path(path_id: int, data: CareerPathInput, db: Session = Depends(get_db), _: int = Depends(require_admin)):
    path = db.get(CareerPath, path_id)
    if not path:
        raise HTTPException(404, "Career path not found")
    for key, value in data.model_dump().items():
        setattr(path, key, value)
    db.commit()
    db.refresh(path)
    return _path_output(path)


@router.delete("/admin/paths/{path_id}")
def delete_path(path_id: int, db: Session = Depends(get_db), _: int = Depends(require_admin)):
    path = db.get(CareerPath, path_id)
    if not path:
        raise HTTPException(404, "Career path not found")
    db.delete(path)
    db.commit()
    return {"status": "deleted"}


@router.post("/admin/import")
async def import_paths(format: str, file: UploadFile = File(...), db: Session = Depends(get_db), _: int = Depends(require_admin)):
    content = (await file.read()).decode("utf-8-sig")
    if format.lower() == "json":
        rows = json.loads(content)
    else:
        rows = list(csv.DictReader(io.StringIO(content)))
        for row in rows:
            for key in ("typical_roles", "core_skills", "tools", "certifications"):
                value = row.get(key) or ""
                row[key] = [item.strip() for item in value.split("|") if item.strip()]
            for key in ("salary_min", "salary_max"):
                value = row.get(key)
                row[key] = float(value) if value not in (None, "") else None
            for key in ("salary_last_updated",):
                value = row.get(key)
                row[key] = date.fromisoformat(value) if value else None
            for key in ("salary_source", "source_url"):
                if key in row and row[key] == "":
                    row[key] = None
    for row in rows:
        path = CareerPath(**row)
        db.add(path)
    db.commit()
    return {"imported": len(rows)}


@router.get("/admin/mappings")
def mappings(db: Session = Depends(get_db), _: int = Depends(require_admin)):
    return [
        {"mapping_id": m.mapping_id, "programme": m.programme, "career_path_id": m.career_path_id, "weight": m.weight}
        for m in db.query(ProgrammeCareerMapping).all()
    ]


@router.post("/admin/mappings")
def create_mapping(data: MappingInput, db: Session = Depends(get_db), _: int = Depends(require_admin)):
    mapping = ProgrammeCareerMapping(**data.model_dump())
    db.add(mapping)
    db.commit()
    db.refresh(mapping)
    return {"mapping_id": mapping.mapping_id, "programme": mapping.programme, "career_path_id": mapping.career_path_id, "weight": mapping.weight}


@router.delete("/admin/mappings/{mapping_id}")
def delete_mapping(mapping_id: int, db: Session = Depends(get_db), _: int = Depends(require_admin)):
    mapping = db.get(ProgrammeCareerMapping, mapping_id)
    if not mapping:
        raise HTTPException(404, "Mapping not found")
    db.delete(mapping)
    db.commit()
    return {"status": "deleted"}


@router.get("/applications/{student_id}")
def application_tracker(student_id: int, db: Session = Depends(get_db)):
    applications = db.query(Application).filter(Application.student_id == student_id).all()
    result = []
    for app in applications:
        if app.application_type == "external":
            result.append({
                "application_id": f"external-{app.application_id}",
                "source": app.source,
                "company_name": app.company_name,
                "role_title": app.role_title,
                "status": app.status,
                "application_date": app.application_date,
                "url": app.url,
                "kind": "external",
            })
            continue

        job = db.get(Job, app.job_id)
        industry = db.get(IndustryRepresentative, job.industry_id) if job else None
        result.append({
            "application_id": f"internal-{app.application_id}",
            "source": "AI-CROS",
            "company_name": industry.company_name if industry else app.company_name or "",
            "role_title": job.job_title if job else app.role_title or "",
            "status": "applied" if (app.status or "").casefold() in ("pending", "applied") else (app.status or "").casefold(),
            "application_date": app.applied_at.date() if app.applied_at else app.application_date,
            "url": None,
            "kind": "internal",
        })
    return result


@router.post("/applications/{student_id}")
def create_external_application(student_id: int, data: ExternalApplicationInput, db: Session = Depends(get_db)):
    app = Application(
        student_id=student_id,
        application_type="external",
        **data.model_dump(),
    )
    db.add(app)
    db.commit()
    db.refresh(app)
    return {"application_id": f"external-{app.application_id}", "source": app.source}


@router.put("/applications/external/{application_id}")
def update_external_application_status(application_id: int, data: ExternalApplicationStatusInput, db: Session = Depends(get_db)):
    allowed = {"saved", "applied", "interview", "offer", "rejected"}
    if data.status not in allowed:
        raise HTTPException(422, "Invalid application status")
    app = db.query(Application).filter(
        Application.application_id == application_id,
        Application.application_type == "external",
    ).first()
    if not app:
        raise HTTPException(404, "Application not found")
    app.status = data.status
    db.commit()
    return {"application_id": f"external-{app.application_id}", "status": app.status}
