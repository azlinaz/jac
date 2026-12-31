from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    Date,
    ForeignKey,
    Integer,
    String,
    Table,
    Text,
    TIMESTAMP,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import relationship

from app.database import Base


career_role_courses = Table(
    "career_role_courses",
    Base.metadata,
    Column("career_role_id", BigInteger, ForeignKey("career_roles.career_role_id"), primary_key=True),
    Column("course_id", BigInteger, ForeignKey("fk_courses.course_id"), primary_key=True),
)

student_target_companies = Table(
    "student_target_companies",
    Base.metadata,
    Column("student_id", BigInteger, ForeignKey("student_career_plans.student_id"), primary_key=True),
    Column("company_id", BigInteger, ForeignKey("target_companies.company_id"), primary_key=True),
)


class FKCourse(Base):
    __tablename__ = "fk_courses"
    __table_args__ = (
        UniqueConstraint("programme", "course_code", name="uq_fk_course_programme_code"),
    )

    course_id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    programme = Column(String(150), nullable=False, index=True)
    course_code = Column(String(30), nullable=False)
    course_name = Column(String(255), nullable=False)
    year = Column(Integer, nullable=False)
    semester = Column(Integer, nullable=False)
    description = Column(Text, nullable=True)
    learning_outcomes = Column(Text, nullable=True)
    is_elective = Column(Boolean, nullable=False, default=False)

    career_roles = relationship(
        "CareerRole",
        secondary=career_role_courses,
        back_populates="courses",
    )


class CareerRole(Base):
    __tablename__ = "career_roles"

    career_role_id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    title = Column(String(160), nullable=False, unique=True)
    description = Column(Text, nullable=True)
    industry_sector = Column(String(120), nullable=True)
    courses = relationship(
        "FKCourse",
        secondary=career_role_courses,
        back_populates="career_roles",
    )


class TargetCompany(Base):
    __tablename__ = "target_companies"

    company_id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    company_name = Column(String(200), nullable=False, unique=True)
    industry_sector = Column(String(120), nullable=True)
    website_url = Column(String(500), nullable=True)
    description = Column(Text, nullable=True)


class StudentCareerPlan(Base):
    __tablename__ = "student_career_plans"

    student_id = Column(
        BigInteger,
        ForeignKey("students.student_id"),
        primary_key=True,
    )
    programme = Column(String(150), nullable=False)
    year_of_study = Column(Integer, nullable=False)
    current_semester = Column(Integer, nullable=False)
    expected_internship_date = Column(Date, nullable=True)
    target_role_id = Column(
        BigInteger,
        ForeignKey("career_roles.career_role_id"),
        nullable=True,
    )
    interests = Column(Text, nullable=True)
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())

    target_role = relationship("CareerRole")
    target_companies = relationship(
        "TargetCompany",
        secondary=student_target_companies,
    )
