from pydantic import BaseModel, EmailStr, Field, HttpUrl, field_validator
from typing import Optional
from typing import Any


class StudentRegisterRequest(BaseModel):
    matric_number: str = Field(..., min_length=1, max_length=30)
    fullname: str = Field(..., min_length=2, max_length=200)
    email: EmailStr
    phone_number: Optional[str] = Field(None, max_length=50)
    programme: Optional[str] = Field(None, max_length=100)
    linkedin_url: Optional[HttpUrl] = None
    github_url: Optional[HttpUrl] = None


class StudentResponse(BaseModel):
    student_id: int
    matric_number: str
    fullname: str
    email: EmailStr
    phone_number: Optional[str] = None
    programme: Optional[str] = None
    linkedin_url: Optional[HttpUrl] = None
    github_url: Optional[HttpUrl] = None
    email_verified: bool


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str


class AdminLoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=100)
    password: str


class StudentOut(BaseModel):
    student_id: int
    matric_number: Optional[str]
    fullname: str
    email: str
    phone_number: Optional[str]
    programme: Optional[str]
    level: Optional[str] = None
    year_of_study: Optional[int] = None
    internship_sem: bool = False
    interests: list[str] = Field(default_factory=list)
    skills: list[Any] = Field(default_factory=list)
    projects: list[Any] = Field(default_factory=list)
    certificates: list[Any] = Field(default_factory=list)
    activities: list[Any] = Field(default_factory=list)
    linkedin_url: Optional[str]
    github_url: Optional[str]

    @field_validator("internship_sem", mode="before")
    @classmethod
    def normalize_internship_sem(cls, value):
        return bool(value) if value is not None else False

    @field_validator("interests", "projects", "certificates", "activities", mode="before")
    @classmethod
    def normalize_profile_lists(cls, value):
        return value if isinstance(value, list) else []

    @field_validator("skills", mode="before")
    @classmethod
    def normalize_skills(cls, value):
        return value if isinstance(value, list) else []

    class Config:
        from_attributes = True


class IndustryRegisterRequest(BaseModel):
    company_name: str
    industry_sector: Optional[str] = None
    website_url: Optional[str] = None
    contact_person: Optional[str] = None
    phone_number: Optional[str] = None
    email: EmailStr
    logo_url: Optional[str] = None


class IndustryOut(BaseModel):
    industry_id: int
    company_name: str
    logo_url: Optional[str] = None
    industry_sector: Optional[str] = None
    contact_person: Optional[str]
    email: str
    verification_status: str

    class Config:
        from_attributes = True

class AdminOut(BaseModel):
    admin_id: int
    username: str
    email: str
    access_token: str
    token_type: str = "bearer"

    class Config:
        from_attributes = True