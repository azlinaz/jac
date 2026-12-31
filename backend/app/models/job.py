from sqlalchemy import Column, BigInteger, String, Text, TIMESTAMP, JSON
from sqlalchemy.sql import func
from app.database import Base


class Job(Base):
    __tablename__ = "jobs"

    job_id = Column(BigInteger, primary_key=True, autoincrement=True)
    industry_id = Column(BigInteger, nullable=True)
    job_title = Column(String(100))
    job_description = Column(Text)
    responsibilities = Column(String(255))
    job_scope = Column(Text)
    job_requirements = Column(JSON)
    ai_suggested_skills = Column(JSON)
    requirements_text_hash = Column(String(64))
    embedding = Column(JSON)
    embedding_text_hash = Column(String(64))
    skills_required = Column(Text)
    location = Column(String(100))
    salary = Column(String(100))
    job_type = Column(String(100))
    posted_at = Column(TIMESTAMP, server_default=func.now())