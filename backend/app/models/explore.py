from sqlalchemy import BigInteger, Column, Float, ForeignKey, Integer, String, Text, JSON, Date, Table
from sqlalchemy.orm import relationship

from app.database import Base


student_career_bookmarks = Table(
    "student_career_bookmarks",
    Base.metadata,
    Column("student_id", BigInteger, ForeignKey("students.student_id"), primary_key=True),
    Column("career_path_id", BigInteger, ForeignKey("career_paths.career_path_id"), primary_key=True),
)


class CareerPath(Base):
    __tablename__ = "career_paths"

    career_path_id = Column(BigInteger, primary_key=True, autoincrement=True)
    name = Column(String(160), nullable=False, unique=True)
    description = Column(Text, nullable=True)
    typical_roles = Column(JSON, nullable=False, default=list)
    core_skills = Column(JSON, nullable=False, default=list)
    tools = Column(JSON, nullable=False, default=list)
    certifications = Column(JSON, nullable=False, default=list)
    salary_min = Column(Float, nullable=True)
    salary_max = Column(Float, nullable=True)
    salary_source = Column(String(255), nullable=True)
    salary_last_updated = Column(Date, nullable=True)
    source_url = Column(String(500), nullable=True)


class ProgrammeCareerMapping(Base):
    __tablename__ = "programme_career_mappings"

    mapping_id = Column(BigInteger, primary_key=True, autoincrement=True)
    programme = Column(String(150), nullable=False)
    career_path_id = Column(BigInteger, ForeignKey("career_paths.career_path_id"), nullable=False)
    weight = Column(Float, nullable=False, default=1)


class StudentCareerTarget(Base):
    __tablename__ = "student_career_targets"

    student_id = Column(BigInteger, ForeignKey("students.student_id"), primary_key=True)
    career_path_id = Column(BigInteger, ForeignKey("career_paths.career_path_id"), nullable=False)
