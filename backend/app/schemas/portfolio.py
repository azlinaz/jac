from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class CareerPortfolioOut(BaseModel):
    portfolio_id: int
    student_id: int
    job_id: int
    job_title: Optional[str] = None
    resume_quality_score: Optional[int]
    ats_compatibiltiy_score: Optional[int]
    skill_match_score: Optional[int]
    simulation_score: Optional[int]
    career_readiness_score: Optional[int]
    portfolio_status: str

    class Config:
        from_attributes = True


class EmployabilitySimulationOut(BaseModel):
    attempt_id: int
    job_id: int
    job_title: str
    score: Optional[int] = None
    completed_at: Optional[datetime] = None


class EmployabilityPortfolioOut(BaseModel):
    student_id: int
    full_name: str
    resume_source_name: Optional[str] = None
    resume_text: Optional[str] = None
    programme: Optional[str] = None
    email: str
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    summary: Optional[str] = None
    education: list[dict]
    experience: list[dict]
    projects: list[dict]
    skills: list[str]
    certifications: list[str]
    hackathons: list[str]
    achievements: list[str]
    resume_quality_score: Optional[int] = None
    ats_compatibility_score: Optional[int] = None
    simulation_results: list[EmployabilitySimulationOut]