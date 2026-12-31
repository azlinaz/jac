from sqlalchemy import Column, BigInteger, String, Integer, Text, TIMESTAMP, Boolean, Enum, ForeignKey, JSON
from sqlalchemy.sql import func
from app.database import Base


class Resume(Base):
    __tablename__ = "resumes"

    resume_id = Column(BigInteger, primary_key=True, autoincrement=True)
    student_id = Column(BigInteger, ForeignKey("students.student_id"), nullable=False)
    file_path = Column(String(200))
    resume_quality_score = Column(Integer)
    ats_compatibility_score = Column(Integer)
    extracted_text = Column(Text)
    extraction_status = Column(Enum("Pending", "Completed", "Failed"), default="Pending")
    evaluation_status = Column(Enum("Pending", "Completed", "Failed"), default="Pending")
    resume_score_breakdown = Column(JSON)
    ats_score_breakdown = Column(JSON)
    missing_sections = Column(JSON)
    detected_issues = Column(JSON)
    improvement_suggestions = Column(Text)
    evaluated_at = Column(TIMESTAMP)
    file_name = Column(String(255))
    file_type = Column(Enum("PDF", "DOCX"))
    is_latest = Column(Boolean, default=True)
    uploaded_at = Column(TIMESTAMP, server_default=func.now())
    embedding = Column(JSON)
    embedding_text_hash = Column(String(64))