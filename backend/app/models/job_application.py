from sqlalchemy import (
    BigInteger,
    Column,
    Date,
    ForeignKey,
    String,
    Text,
    TIMESTAMP,
)
from sqlalchemy.orm import synonym
from sqlalchemy.sql import func

from app.database import Base


class Application(Base):
    __tablename__ = "applications"

    application_id = Column(BigInteger, primary_key=True, autoincrement=True)
    legacy_application_id = Column(BigInteger, nullable=True)
    student_id = Column(BigInteger, ForeignKey("students.student_id"), nullable=False)
    application_type = Column(String(20), nullable=False)
    source = Column(String(30), nullable=False)
    resume_id = Column(BigInteger, ForeignKey("resumes.resume_id"), nullable=True)
    job_id = Column(BigInteger, ForeignKey("jobs.job_id"), nullable=True)
    portfolio_id = Column(BigInteger, nullable=True)
    company_name = Column(String(200), nullable=True)
    role_title = Column(String(200), nullable=True)
    status = Column(String(30), nullable=False, default="saved")
    application_status = synonym("status")
    application_date = Column(Date, nullable=True)
    interview_date = Column(Date, nullable=True)
    offer_date = Column(Date, nullable=True)
    url = Column(Text, nullable=True)
    applied_at = Column(TIMESTAMP, server_default=func.now())


# Keep existing imports working while the codebase transitions to Application.
JobApplication = Application
