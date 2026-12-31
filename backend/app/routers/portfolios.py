from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.career_portfolio import CareerPortfolio
from app.models.resume import Resume
from app.models.resume_builder import ResumeBuilderDraft
from app.models.resume_skill import ResumeSkill
from app.models.job import Job
from app.models.job_required_skill import JobRequiredSkill
from app.models.simulation_attempt import StudentSimulationAttempt
from app.models.student import Student
from app.schemas.portfolio import CareerPortfolioOut, EmployabilityPortfolioOut
from app.services.career_opportunities.skill_matcher import calculate_compatibility
from app.services.career_opportunities.compatibility_calculator import calculate_career_readiness
from app.services.resume.portfolio_parser import parse_resume_for_portfolio

router = APIRouter(prefix="/portfolios", tags=["portfolios"])


@router.get("/student/{student_id}", response_model=EmployabilityPortfolioOut)
def get_employability_portfolio(student_id: int, db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.student_id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    resume = (
        db.query(Resume)
        .filter(Resume.student_id == student_id, Resume.is_latest.is_(True))
        .first()
    )
    draft = db.query(ResumeBuilderDraft).filter(
        ResumeBuilderDraft.student_id == student_id
    ).first()
    has_readable_resume = bool(resume and resume.extracted_text and resume.extracted_text.strip())
    content = (
        parse_resume_for_portfolio(resume.extracted_text, student, resume)
        if has_readable_resume
        else (draft.content if draft else {})
    )
    extracted_skills = (
        db.query(ResumeSkill.skill_name)
        .filter(ResumeSkill.resume_id == resume.resume_id)
        .all()
        if resume
        else []
    )
    skills = list(dict.fromkeys(
        skill.strip()
        for skill in (content.get("skills") or []) + [row[0] for row in extracted_skills]
        if isinstance(skill, str) and skill.strip()
    ))
    completed_attempts = (
        db.query(StudentSimulationAttempt, Job.job_title)
        .join(Job, Job.job_id == StudentSimulationAttempt.job_id)
        .filter(
            StudentSimulationAttempt.student_id == student_id,
            StudentSimulationAttempt.attempt_status == "Completed",
        )
        .order_by(StudentSimulationAttempt.completed_at.desc())
        .limit(20)
        .all()
    )

    return {
        "student_id": student_id,
        "full_name": content.get("full_name") or student.fullname,
        "resume_source_name": content.get("resume_source_name"),
        "resume_text": content.get("resume_text"),
        "programme": student.programme,
        "email": content.get("email") or student.email,
        "phone": content.get("phone") or student.phone_number,
        "location": content.get("location") or "",
        "linkedin_url": content.get("linkedin_url") or student.linkedin_url,
        "github_url": content.get("github_url") or student.github_url,
        "portfolio_url": content.get("portfolio_url") or "",
        "summary": content.get("summary") or "",
        "education": content.get("education") or [],
        "experience": content.get("experience") or [],
        "projects": content.get("projects") or [],
        "skills": skills,
        "certifications": content.get("certifications") or [],
        "hackathons": content.get("hackathons") or [],
        "achievements": content.get("achievements") or [],
        "resume_quality_score": resume.resume_quality_score if resume else None,
        "ats_compatibility_score": resume.ats_compatibility_score if resume else None,
        "simulation_results": [
            {
                "attempt_id": attempt.attempt_id,
                "job_id": attempt.job_id,
                "job_title": job_title or "Career simulation",
                "score": attempt.simulation_score,
                "completed_at": attempt.completed_at,
            }
            for attempt, job_title in completed_attempts
        ],
    }


@router.get("/{student_id}/{job_id}", response_model=CareerPortfolioOut)
def get_or_create_portfolio(student_id: int, job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.job_id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    resume = db.query(Resume).filter(Resume.student_id == student_id, Resume.is_latest == True).first()
    if not resume:
        raise HTTPException(status_code=400, detail="Upload a resume before viewing your portfolio.")

    attempt = (
        db.query(StudentSimulationAttempt)
        .filter(
            StudentSimulationAttempt.student_id == student_id,
            StudentSimulationAttempt.job_id == job_id,
            StudentSimulationAttempt.attempt_status == "Completed",
        )
        .order_by(StudentSimulationAttempt.completed_at.desc())
        .first()
    )

    student_skills = [s.skill_name for s in db.query(ResumeSkill).filter(ResumeSkill.resume_id == resume.resume_id).all()]
    job_required_skills = [r.skill_name for r in db.query(JobRequiredSkill).filter(JobRequiredSkill.job_id == job_id).all()]
    match = calculate_compatibility(student_skills, job_required_skills)

    resume_quality_score = resume.resume_quality_score or 0
    ats_score = resume.ats_compatibility_score or 0
    skill_match_score = match["compatibility_score"]
    simulation_score = attempt.simulation_score if attempt else 0

    readiness_score = calculate_career_readiness(
        resume_quality_score, ats_score, skill_match_score, simulation_score
    )

    portfolio = db.query(CareerPortfolio).filter(
        CareerPortfolio.student_id == student_id, CareerPortfolio.job_id == job_id
    ).first()

    if portfolio:
        portfolio.resume_id = resume.resume_id
        portfolio.attempt_id = attempt.attempt_id if attempt else None
        portfolio.resume_quality_score = resume_quality_score
        portfolio.ats_compatibiltiy_score = ats_score
        portfolio.skill_match_score = skill_match_score
        portfolio.simulation_score = simulation_score
        portfolio.career_readiness_score = readiness_score
    else:
        portfolio = CareerPortfolio(
            student_id=student_id,
            job_id=job_id,
            resume_id=resume.resume_id,
            attempt_id=attempt.attempt_id if attempt else None,
            resume_quality_score=resume_quality_score,
            ats_compatibiltiy_score=ats_score,
            skill_match_score=skill_match_score,
            simulation_score=simulation_score,
            career_readiness_score=readiness_score,
            portfolio_status="Generated",
        )
        db.add(portfolio)

    db.commit()
    db.refresh(portfolio)

    return {
        "portfolio_id": portfolio.portfolio_id,
        "student_id": portfolio.student_id,
        "job_id": portfolio.job_id,
        "job_title": job.job_title,
        "resume_quality_score": portfolio.resume_quality_score,
        "ats_compatibiltiy_score": portfolio.ats_compatibiltiy_score,
        "skill_match_score": portfolio.skill_match_score,
        "simulation_score": portfolio.simulation_score,
        "career_readiness_score": portfolio.career_readiness_score,
        "portfolio_status": portfolio.portfolio_status,
    }