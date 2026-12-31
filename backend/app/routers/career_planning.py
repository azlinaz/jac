from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.career_planning import (
    CareerRole,
    FKCourse,
    StudentCareerPlan,
    TargetCompany,
    student_target_companies,
)
from app.models.resume import Resume
from app.models.resume_skill import ResumeSkill
from app.models.student import Student
from app.routers.admin_analytics import require_admin
from app.services.resume.portfolio_parser import parse_resume_for_portfolio


router = APIRouter(prefix="/career-planning", tags=["career planning"])

PROGRAMMES = [
    "Software Engineering with Honours",
    "Computer Systems & Networking with Honours",
    "Cyber Security with Honours",
    "Multimedia Software with Honours",
]


class CourseInput(BaseModel):
    programme: str = Field(min_length=1, max_length=150)
    course_code: str = Field(min_length=1, max_length=30)
    course_name: str = Field(min_length=1, max_length=255)
    year: int = Field(ge=1, le=4)
    semester: int = Field(ge=1, le=8)
    description: Optional[str] = None
    learning_outcomes: Optional[str] = None
    is_elective: bool = False


class CareerRoleInput(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    description: Optional[str] = None
    industry_sector: Optional[str] = Field(default=None, max_length=120)
    course_ids: list[int] = Field(default_factory=list)


class TargetCompanyInput(BaseModel):
    company_name: str = Field(min_length=1, max_length=200)
    industry_sector: Optional[str] = Field(default=None, max_length=120)
    website_url: Optional[str] = Field(default=None, max_length=500)
    description: Optional[str] = None


class StudentCareerPlanInput(BaseModel):
    programme: str
    year_of_study: int = Field(ge=1, le=4)
    current_semester: int = Field(ge=1, le=2)
    expected_internship_date: Optional[date] = None
    target_role_id: Optional[int] = None
    interests: Optional[str] = None
    company_ids: list[int] = Field(default_factory=list)


def _course_output(course: FKCourse) -> dict:
    return {
        "course_id": course.course_id,
        "programme": course.programme,
        "course_code": course.course_code,
        "course_name": course.course_name,
        "year": course.year,
        "semester": course.semester,
        "description": course.description,
        "learning_outcomes": course.learning_outcomes,
        "is_elective": course.is_elective,
    }


def _role_output(role: CareerRole) -> dict:
    return {
        "career_role_id": role.career_role_id,
        "title": role.title,
        "description": role.description,
        "industry_sector": role.industry_sector,
        "course_ids": [course.course_id for course in role.courses],
        "courses": [
            {
                "course_id": course.course_id,
                "programme": course.programme,
                "course_code": course.course_code,
                "course_name": course.course_name,
            }
            for course in role.courses
        ],
    }


def _company_output(company: TargetCompany) -> dict:
    return {
        "company_id": company.company_id,
        "company_name": company.company_name,
        "industry_sector": company.industry_sector,
        "website_url": company.website_url,
        "description": company.description,
    }


@router.get("/catalogue")
def get_catalogue(db: Session = Depends(get_db)):
    courses = db.query(FKCourse).order_by(FKCourse.programme, FKCourse.year, FKCourse.semester, FKCourse.course_code).all()
    roles = db.query(CareerRole).order_by(CareerRole.title).all()
    companies = db.query(TargetCompany).order_by(TargetCompany.company_name).all()
    return {
        "programmes": PROGRAMMES,
        "courses": [_course_output(course) for course in courses],
        "career_roles": [_role_output(role) for role in roles],
        "companies": [_company_output(company) for company in companies],
    }


_MATCH_STOPWORDS = {
    "and", "for", "from", "into", "with", "the", "of", "to", "in", "on",
    "a", "an", "is", "are", "as", "at", "by", "or", "our", "your",
}


def _match_terms(text: str) -> set[str]:
    import re

    return {
        term
        for term in re.findall(r"[a-z0-9]+", (text or "").casefold())
        if len(term) >= 3 and term not in _MATCH_STOPWORDS
    }


def _evidence_match_score(role_text: str, evidence_text: str) -> float:
    role_terms = _match_terms(role_text)
    evidence_terms = _match_terms(evidence_text)
    if not role_terms or not evidence_terms:
        return 0.0
    overlap = sum(
        1
        for term in evidence_terms
        if term in role_terms
        or any(term.startswith(role_term) or role_term.startswith(term) for role_term in role_terms)
    )
    return (overlap / len(evidence_terms)) * 100


@router.get("/recommendations/{student_id}")
def get_career_recommendations(
    student_id: int,
    programme: Optional[str] = None,
    db: Session = Depends(get_db),
):
    student = db.query(Student).filter(Student.student_id == student_id).first()
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found.")

    plan = db.query(StudentCareerPlan).filter(StudentCareerPlan.student_id == student_id).first()
    selected_programme = programme or (plan.programme if plan else student.programme)
    if not selected_programme:
        raise HTTPException(status_code=422, detail="A programme is required.")

    resume = (
        db.query(Resume)
        .filter(Resume.student_id == student_id, Resume.is_latest == True)
        .order_by(Resume.uploaded_at.desc())
        .first()
    )
    skill_names = []
    achievement_text = ""
    achievements = []
    if resume:
        skill_names = [
            skill.skill_name
            for skill in db.query(ResumeSkill).filter(ResumeSkill.resume_id == resume.resume_id).all()
            if skill.skill_name
        ]
        if resume.extracted_text:
            try:
                portfolio = parse_resume_for_portfolio(resume.extracted_text, student, resume)
                achievements = portfolio.get("achievements") or []
                achievement_text = "\n".join(achievements)
            except (AttributeError, KeyError, TypeError, ValueError):
                achievement_text = ""

    skill_text = "\n".join(skill_names)
    interests_text = plan.interests if plan and plan.interests else ""
    opportunities = []
    for role in db.query(CareerRole).order_by(CareerRole.title).all():
        role_text = "\n".join(
            value
            for value in (role.title, role.description, role.industry_sector)
            if value
        )
        skill_score = _evidence_match_score(role_text, skill_text) if skill_text else 0.0
        achievement_score = _evidence_match_score(role_text, achievement_text) if achievement_text else 0.0
        interest_score = _evidence_match_score(role_text, interests_text) if interests_text else 0.0
        programme_courses = [course for course in role.courses if course.programme == selected_programme]
        academic_score = 100.0 if programme_courses else (40.0 if role.courses else 20.0)

        weighted_factors = []
        if skill_text:
            weighted_factors.append((skill_score, 0.50))
        if achievement_text:
            weighted_factors.append((achievement_score, 0.25))
        if interests_text:
            weighted_factors.append((interest_score, 0.15))
        weighted_factors.append((academic_score, 0.10))
        total_weight = sum(weight for _, weight in weighted_factors)
        score = sum(value * weight for value, weight in weighted_factors) / total_weight

        opportunities.append({
            "career_role_id": role.career_role_id,
            "title": role.title,
            "description": role.description,
            "industry_sector": role.industry_sector,
            "match_score": round(score),
            "skill_match": round(skill_score),
            "achievement_match": round(achievement_score),
            "interest_match": round(interest_score),
            "programme_relevance": round(academic_score),
            "related_courses": [
                {
                    "course_id": course.course_id,
                    "course_code": course.course_code,
                    "course_name": course.course_name,
                    "programme": course.programme,
                }
                for course in role.courses
            ],
        })

    opportunities.sort(key=lambda item: (-item["match_score"], item["title"].casefold()))
    return {
        "programme": selected_programme,
        "student_skills": skill_names,
        "achievements": achievements,
        "interests": interests_text,
        "opportunities": opportunities,
    }

@router.get("/student/{student_id}")
def get_student_plan(student_id: int, db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.student_id == student_id).first()
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found.")
    plan = db.query(StudentCareerPlan).filter(StudentCareerPlan.student_id == student_id).first()
    if plan is None:
        return None
    return {
        "student_id": plan.student_id,
        "programme": plan.programme,
        "year_of_study": plan.year_of_study,
        "current_semester": plan.current_semester,
        "expected_internship_date": plan.expected_internship_date,
        "target_role_id": plan.target_role_id,
        "interests": plan.interests,
        "company_ids": [company.company_id for company in plan.target_companies],
        "updated_at": plan.updated_at,
    }


@router.put("/student/{student_id}")
def save_student_plan(
    student_id: int,
    data: StudentCareerPlanInput,
    db: Session = Depends(get_db),
):
    if data.programme not in PROGRAMMES:
        raise HTTPException(status_code=422, detail="Choose one of the supported UMPSA FK programmes.")

    student = db.query(Student).filter(Student.student_id == student_id).first()
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found.")
    if data.target_role_id is not None and db.get(CareerRole, data.target_role_id) is None:
        raise HTTPException(status_code=422, detail="The selected career role does not exist.")
    companies = db.query(TargetCompany).filter(TargetCompany.company_id.in_(data.company_ids)).all()
    if len(companies) != len(set(data.company_ids)):
        raise HTTPException(status_code=422, detail="One or more selected target companies do not exist.")

    plan = db.query(StudentCareerPlan).filter(StudentCareerPlan.student_id == student_id).first()
    if plan is None:
        plan = StudentCareerPlan(student_id=student_id)
        db.add(plan)
    plan.programme = data.programme
    plan.year_of_study = data.year_of_study
    plan.current_semester = data.current_semester
    plan.expected_internship_date = data.expected_internship_date
    plan.target_role_id = data.target_role_id
    plan.interests = data.interests.strip() if data.interests and data.interests.strip() else None
    plan.target_companies = companies
    student.programme = data.programme
    db.commit()
    db.refresh(plan)
    return {
        "student_id": plan.student_id,
        "programme": plan.programme,
        "year_of_study": plan.year_of_study,
        "current_semester": plan.current_semester,
        "expected_internship_date": plan.expected_internship_date,
        "target_role_id": plan.target_role_id,
        "interests": plan.interests,
        "company_ids": [company.company_id for company in plan.target_companies],
        "updated_at": plan.updated_at,
    }


@router.post("/admin/courses")
def create_course(
    data: CourseInput,
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    if data.programme not in PROGRAMMES:
        raise HTTPException(status_code=422, detail="Choose one of the supported UMPSA FK programmes.")
    course = FKCourse(**data.model_dump())
    db.add(course)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="That course code already exists for this programme.") from error
    db.refresh(course)
    return _course_output(course)


@router.put("/admin/courses/{course_id}")
def update_course(
    course_id: int,
    data: CourseInput,
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    course = db.get(FKCourse, course_id)
    if course is None:
        raise HTTPException(status_code=404, detail="Course not found.")
    if data.programme not in PROGRAMMES:
        raise HTTPException(status_code=422, detail="Choose one of the supported UMPSA FK programmes.")
    for key, value in data.model_dump().items():
        setattr(course, key, value)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="That course code already exists for this programme.") from error
    db.refresh(course)
    return _course_output(course)


@router.delete("/admin/courses/{course_id}")
def delete_course(
    course_id: int,
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    course = db.get(FKCourse, course_id)
    if course is None:
        raise HTTPException(status_code=404, detail="Course not found.")
    if course.career_roles:
        raise HTTPException(status_code=409, detail="Remove this course from linked career roles before deleting it.")
    db.delete(course)
    db.commit()
    return {"status": "deleted"}


@router.post("/admin/roles")
def create_role(
    data: CareerRoleInput,
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    courses = db.query(FKCourse).filter(FKCourse.course_id.in_(data.course_ids)).all()
    if len(courses) != len(set(data.course_ids)):
        raise HTTPException(status_code=422, detail="One or more linked courses do not exist.")
    role = CareerRole(
        title=data.title.strip(),
        description=data.description,
        industry_sector=data.industry_sector,
        courses=courses,
    )
    db.add(role)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="A career role with that title already exists.") from error
    db.refresh(role)
    return _role_output(role)


@router.put("/admin/roles/{role_id}")
def update_role(
    role_id: int,
    data: CareerRoleInput,
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    role = db.get(CareerRole, role_id)
    if role is None:
        raise HTTPException(status_code=404, detail="Career role not found.")
    courses = db.query(FKCourse).filter(FKCourse.course_id.in_(data.course_ids)).all()
    if len(courses) != len(set(data.course_ids)):
        raise HTTPException(status_code=422, detail="One or more linked courses do not exist.")
    role.title = data.title.strip()
    role.description = data.description
    role.industry_sector = data.industry_sector
    role.courses = courses
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="A career role with that title already exists.") from error
    db.refresh(role)
    return _role_output(role)


@router.delete("/admin/roles/{role_id}")
def delete_role(
    role_id: int,
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    role = db.get(CareerRole, role_id)
    if role is None:
        raise HTTPException(status_code=404, detail="Career role not found.")
    if db.query(StudentCareerPlan).filter(StudentCareerPlan.target_role_id == role_id).first():
        raise HTTPException(status_code=409, detail="This role is selected in a student career plan.")
    db.delete(role)
    db.commit()
    return {"status": "deleted"}


@router.post("/admin/companies")
def create_company(
    data: TargetCompanyInput,
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    company = TargetCompany(**data.model_dump())
    company.company_name = company.company_name.strip()
    db.add(company)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="A target company with that name already exists.") from error
    db.refresh(company)
    return _company_output(company)


@router.put("/admin/companies/{company_id}")
def update_company(
    company_id: int,
    data: TargetCompanyInput,
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    company = db.get(TargetCompany, company_id)
    if company is None:
        raise HTTPException(status_code=404, detail="Target company not found.")
    for key, value in data.model_dump().items():
        setattr(company, key, value)
    company.company_name = company.company_name.strip()
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="A target company with that name already exists.") from error
    db.refresh(company)
    return _company_output(company)


@router.delete("/admin/companies/{company_id}")
def delete_company(
    company_id: int,
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    company = db.get(TargetCompany, company_id)
    if company is None:
        raise HTTPException(status_code=404, detail="Target company not found.")
    selected_by_student = (
        db.query(student_target_companies)
        .filter(student_target_companies.c.company_id == company_id)
        .first()
    )
    if selected_by_student:
        raise HTTPException(status_code=409, detail="This company is selected in a student career plan.")
    db.delete(company)
    db.commit()
    return {"status": "deleted"}
