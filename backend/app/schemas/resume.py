from pydantic import BaseModel, Field
from typing import Optional, List


class ResumeEvaluationOut(BaseModel):
    resume_quality_score: int = 0
    ats_compatibility_score: int = 0
    resume_score_breakdown: dict = {}
    ats_score_breakdown: dict = {}
    missing_sections: List[str] = []
    detected_issues: List[str] = []
    improvement_suggestions: str = ""


class SkillOut(BaseModel):
    skill_name: str
    skill_category: str
    confidence_score: int


class ResumeOut(BaseModel):
    resume_id: int
    student_id: int
    file_name: str
    file_type: str
    resume_quality_score: Optional[int]
    ats_compatibility_score: Optional[int]
    extraction_status: str
    evaluation: Optional[ResumeEvaluationOut] = None
    skills: List[SkillOut] = []

    class Config:
        from_attributes = True


class JobDescriptionEvaluationRequest(BaseModel):
    job_description: str = Field(..., min_length=20, max_length=20000)


class JobDescriptionEvaluationOut(BaseModel):
    match_score: int
    criteria_label: str
    matched_items: List[str]
    missing_items: List[str]
    suggestions: List[str]


class BulletRewriteOut(BaseModel):
    original_bullet: str
    issue: str
    rewritten_bullet: str


class BulletAnalysisOut(BaseModel):
    bullets: List[BulletRewriteOut]


class ATSPreviewOut(BaseModel):
    extracted_text: str

0