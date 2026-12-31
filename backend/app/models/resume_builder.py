from sqlalchemy import BigInteger, Column, ForeignKey, JSON, String, TIMESTAMP, UniqueConstraint
from sqlalchemy.sql import func

from app.database import Base


class ResumeBuilderDraft(Base):
    __tablename__ = "resume_builder_drafts"
    __table_args__ = (UniqueConstraint("student_id", name="uq_resume_builder_student"),)

    draft_id = Column(BigInteger, primary_key=True, autoincrement=True)
    student_id = Column(BigInteger, ForeignKey("students.student_id"), nullable=False)
    content = Column(JSON, nullable=False)
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())


class ResumeBuilderDocument(Base):
    __tablename__ = "resume_builder_documents"
    __table_args__ = (
        UniqueConstraint("student_id", "sha256", name="uq_resume_builder_document_hash"),
    )

    document_id = Column(BigInteger, primary_key=True, autoincrement=True)
    student_id = Column(BigInteger, ForeignKey("students.student_id"), nullable=False, index=True)
    stored_filename = Column(String(64), nullable=False, unique=True)
    original_filename = Column(String(255), nullable=False)
    content_type = Column(String(100), nullable=False)
    category = Column(String(20), nullable=False)
    sha256 = Column(String(64), nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now())
