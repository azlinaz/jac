from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class ResumeOptimizationRequest(BaseModel):
    student_id: int = Field(..., gt=0)
    job_description: str = Field("", max_length=20000)
    experience_level: Literal["undergraduate", "no_experience", "internship", "final_year"] = "undergraduate"
    source_version_id: Optional[int] = Field(None, gt=0)


class ResumeOptimizationSuggestion(BaseModel):
    suggestion_id: str
    category: str
    original: str
    rewritten: str
    reason: str
    action_verb: str = ""
    project_components: dict[str, str] = Field(default_factory=dict)


class ResumeOptimizationOut(BaseModel):
    source_name: str
    source_content: str
    source_type: str
    resume_id: Optional[int] = None
    quality_score: int
    ats_score: int
    completeness: dict
    formatting: dict
    skill_analysis: dict
    suggestion_error: Optional[str] = None
    keywords: dict
    suggestions: List[ResumeOptimizationSuggestion]
    experience_level: str


class ResumeOptimizationSuggestionsOut(BaseModel):
    suggestions: List[ResumeOptimizationSuggestion]
    warning: Optional[str] = None


class ResumeOptimizationPdfRequest(BaseModel):
    name: str = Field("optimized-resume", max_length=120)
    content: str = Field(..., min_length=1, max_length=40000)


class ResumeVersionCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    target_role: str = Field("", max_length=160)
    original_content: str = Field(..., min_length=1, max_length=40000)
    content: str = Field(..., min_length=1, max_length=40000)
    parent_version_id: Optional[int] = Field(None, gt=0)


class ResumeVersionUpdate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    target_role: str = Field("", max_length=160)
    content: str = Field(..., min_length=1, max_length=40000)


class ResumeVersionOut(BaseModel):
    version_id: int
    student_id: int
    parent_version_id: Optional[int]
    name: str
    target_role: str
    original_content: str
    content: str
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
