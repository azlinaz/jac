from sqlalchemy import BigInteger, Boolean, Column, Integer, JSON, String, TIMESTAMP, func
from app.database import Base


class Student(Base):
    __tablename__ = "students"

    student_id = Column(BigInteger, primary_key=True, autoincrement=True)
    matric_number = Column(String(30), nullable=True)
    fullname = Column(String(200), nullable=False)
    email = Column(String(100), unique=True, nullable=False, index=True)
    password = Column(String(255), nullable=True)
    phone_number = Column(String(50), nullable=True)
    programme = Column(String(100), nullable=True)
    level = Column(String(20), nullable=True)
    year_of_study = Column(Integer, nullable=True)
    internship_sem = Column(Boolean, nullable=False, default=False)
    interests = Column(JSON, nullable=False, default=list)
    skills = Column(JSON, nullable=False, default=list)
    projects = Column(JSON, nullable=False, default=list)
    certificates = Column(JSON, nullable=False, default=list)
    activities = Column(JSON, nullable=False, default=list)
    linkedin_url = Column(String(200), nullable=True)
    github_url = Column(String(200), nullable=True)
    # Email verification
    email_verified = Column(Boolean, nullable=False, default=False)
    verification_token = Column(String(255), nullable=True)
    verification_token_expires = Column(TIMESTAMP, nullable=True)
    created_at = Column(TIMESTAMP, server_default=func.now())