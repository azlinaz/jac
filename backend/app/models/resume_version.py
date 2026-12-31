from sqlalchemy import BigInteger, Column, ForeignKey, String, Text, TIMESTAMP, func

from app.database import Base


class ResumeVersion(Base):
    __tablename__ = "resume_versions"

    version_id = Column(BigInteger, primary_key=True, autoincrement=True)
    student_id = Column(BigInteger, ForeignKey("students.student_id"), nullable=False, index=True)
    parent_version_id = Column(BigInteger, ForeignKey("resume_versions.version_id"), nullable=True)
    name = Column(String(120), nullable=False)
    target_role = Column(String(160), nullable=False, default="")
    original_content = Column(Text, nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now(), nullable=False)
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now(), nullable=False)
