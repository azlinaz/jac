from sqlalchemy import Column, BigInteger, String, Text, TIMESTAMP, JSON, ForeignKey
from sqlalchemy.sql import func

from app.database import Base


class JobMatchAnalysis(Base):
    __tablename__ = "job_match_analyses"

    analysis_id = Column(BigInteger, primary_key=True, autoincrement=True)
    student_id = Column(BigInteger, ForeignKey("students.student_id"), nullable=False)
    job_id = Column(BigInteger, ForeignKey("jobs.job_id"), nullable=False)
    resume_id = Column(BigInteger, ForeignKey("resumes.resume_id"), nullable=True)
    resume_version_hash = Column(String(64), nullable=False)
    analysis = Column(JSON, nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now())
