import base64
import binascii
from typing import List, Literal

from pydantic import BaseModel, Field, field_validator


class ResumeBuilderExperience(BaseModel):
    experience_type: Literal["work", "internship"] = "work"
    position: str = Field("", max_length=200)
    company: str = Field("", max_length=200)
    location: str = Field("", max_length=200)
    start_date: str = Field("", max_length=50)
    end_date: str = Field("", max_length=50)
    currently_working: bool = False
    details: str = Field("", max_length=5000)


class ResumeBuilderEducation(BaseModel):
    degree: str = Field("", max_length=200)
    institution: str = Field("", max_length=200)
    field: str = Field("", max_length=200)
    location: str = Field("", max_length=200)
    start_date: str = Field("", max_length=50)
    end_date: str = Field("", max_length=50)
    currently_studying: bool = False
    details: str = Field("", max_length=5000)


class ResumeBuilderProject(BaseModel):
    name: str = Field("", max_length=200)
    link: str = Field("", max_length=500)
    details: str = Field("", max_length=5000)


class ResumeBuilderCertification(BaseModel):
    title: str = Field("", max_length=250)
    issuing_organization: str = Field("", max_length=250)
    date_issued: str = Field("", max_length=50)
    expiry_date: str = Field("", max_length=50)
    credential_id: str = Field("", max_length=200)
    credential_url: str = Field("", max_length=500)
    document_id: int | None = Field(default=None, gt=0)
    document_name: str = Field("", max_length=255)


class ResumeBuilderAchievement(BaseModel):
    title: str = Field("", max_length=250)
    issuing_organization: str = Field("", max_length=250)
    date_received: str = Field("", max_length=50)
    details: str = Field("", max_length=5000)
    document_id: int | None = Field(default=None, gt=0)
    document_name: str = Field("", max_length=255)


class ResumeBuilderContent(BaseModel):
    full_name: str = Field("", max_length=200)
    email: str = Field("", max_length=200)
    phone: str = Field("", max_length=50)
    location: str = Field("", max_length=200)
    linkedin_url: str = Field("", max_length=500)
    github_url: str = Field("", max_length=500)
    portfolio_url: str = Field("", max_length=500)
    summary: str = Field("", max_length=5000)
    template: Literal["classic", "modern", "compact"] = "classic"
    color_theme: Literal["blue", "green", "rose", "purple"] = "blue"
    photo: str = Field("", max_length=700000)
    education: List[ResumeBuilderEducation] = Field(default_factory=list)
    experience: List[ResumeBuilderExperience] = Field(default_factory=list)
    projects: List[ResumeBuilderProject] = Field(default_factory=list)
    skills: List[str] = Field(default_factory=list)
    certifications: List[ResumeBuilderCertification] = Field(default_factory=list)
    hackathons: List[str] = Field(default_factory=list)
    achievements: List[ResumeBuilderAchievement] = Field(default_factory=list)

    @field_validator("photo")
    @classmethod
    def validate_photo(cls, value):
        if not value:
            return value

        prefix, separator, encoded_image = value.partition(",")
        allowed_types = {
            "data:image/jpeg;base64": b"\xff\xd8\xff",
            "data:image/png;base64": b"\x89PNG\r\n\x1a\n",
        }
        signature = allowed_types.get(prefix)
        if not separator or not signature:
            raise ValueError("Photo must be a PNG or JPEG image.")

        try:
            image_bytes = base64.b64decode(encoded_image, validate=True)
        except (binascii.Error, ValueError) as error:
            raise ValueError("Photo data is invalid.") from error

        if len(image_bytes) > 512 * 1024:
            raise ValueError("Photo must be no larger than 512 KB.")
        if not image_bytes.startswith(signature):
            raise ValueError("Photo contents do not match the selected image type.")
        return value

    @field_validator("certifications", mode="before")
    @classmethod
    def preserve_legacy_certifications(cls, value):
        if isinstance(value, list):
            return [{"title": item} if isinstance(item, str) else item for item in value]
        return value

    @field_validator("achievements", mode="before")
    @classmethod
    def preserve_legacy_achievements(cls, value):
        if isinstance(value, list):
            return [{"title": item} if isinstance(item, str) else item for item in value]
        return value


class ResumeBuilderDraftOut(BaseModel):
    student_id: int
    content: ResumeBuilderContent

    class Config:
        from_attributes = True
