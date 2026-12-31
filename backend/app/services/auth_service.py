from datetime import datetime, timedelta
from secrets import token_urlsafe

import bcrypt
import hmac
from sqlalchemy.orm import Session

from app.models.student import Student
from app.models.industry import IndustryRepresentative
from app.models.admin import Admin
from app.services.email_service import (
    EmailDeliveryError,
    send_industry_activation_email,
    send_student_verification_email,
)

class IndustryAccountNotFoundError(LookupError):
    pass


def hash_password(plain_password: str) -> str:
    password_bytes = plain_password.encode("utf-8")
    if len(password_bytes) > 72:
        raise ValueError("Password cannot be longer than 72 bytes.")
    return bcrypt.hashpw(password_bytes, bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(
        plain_password.encode("utf-8"),
        hashed_password.encode("utf-8"),
    )


def _verification_token() -> tuple[str, datetime]:
    return token_urlsafe(32), datetime.utcnow() + timedelta(hours=24)


def _validate_student_email(email: str) -> None:
    domain = email.rsplit("@", 1)[-1].lower()
    if domain != "adab.umpsa.edu.my":
        raise ValueError(
            "Student registration requires a @adab.umpsa.edu.my email."
        )


def register_student(db: Session, data) -> Student:
    _validate_student_email(data.email)
    existing = db.query(Student).filter(Student.email == data.email).first()
    if existing:
        raise ValueError("An account with this email already exists.")

    token, expires = _verification_token()
    new_student = Student(
        matric_number=data.matric_number,
        fullname=data.fullname,
        email=data.email,
        password=None,
        phone_number=data.phone_number,
        programme=data.programme,
        linkedin_url=data.linkedin_url,
        github_url=data.github_url,
        email_verified=False,
        verification_token=token,
        verification_token_expires=expires,
    )
    db.add(new_student)
    db.flush()
    try:
        send_student_verification_email(new_student.email, token)
    except EmailDeliveryError as exc:
        db.rollback()
        raise ValueError(
            "Unable to send the verification email. Please try again later."
        ) from exc
    db.commit()
    db.refresh(new_student)
    return new_student


def authenticate_student(db: Session, email: str, password: str) -> Student:
    student = db.query(Student).filter(Student.email == email).first()
    if (
        not student
        or not student.password
        or not verify_password(password, student.password)
    ):
        raise ValueError("Invalid email or password.")
    if not student.email_verified:
        raise ValueError("Please verify your email before logging in.")
    return student


def get_student_for_verification(db: Session, token: str) -> Student:
    student = (
        db.query(Student)
        .filter(Student.verification_token == token)
        .first()
    )
    if (
        not student
        or not student.verification_token_expires
        or student.verification_token_expires < datetime.utcnow()
    ):
        raise ValueError("The verification link is invalid or has expired.")
    return student


def verify_student_email(db: Session, token: str, password: str) -> Student:
    student = get_student_for_verification(db, token)

    if len(password.encode("utf-8")) < 8 or len(password.encode("utf-8")) > 72:
        raise ValueError("Password must be between 8 and 72 bytes.")

    student.password = hash_password(password)
    student.email_verified = True
    student.verification_token = None
    student.verification_token_expires = None
    db.commit()
    db.refresh(student)
    return student

def register_industry(db: Session, data) -> IndustryRepresentative:
    existing = db.query(IndustryRepresentative).filter(IndustryRepresentative.email == data.email).first()
    if existing:
        raise ValueError("An account with this email already exists.")

    new_industry = IndustryRepresentative(
        company_name=data.company_name,
        industry_sector=data.industry_sector,
        website_url=data.website_url,
        contact_person=data.contact_person,
        phone_number=data.phone_number,
        email=data.email,
        password=None,
        logo_url=data.logo_url,
        verification_status="Pending",
    )
    db.add(new_industry)
    db.commit()
    db.refresh(new_industry)
    return new_industry


def authenticate_industry(db: Session, email: str, password: str) -> IndustryRepresentative:
    industry = db.query(IndustryRepresentative).filter(IndustryRepresentative.email == email).first()
    if (
        not industry
        or not industry.password
        or not verify_password(password, industry.password)
    ):
        raise ValueError("Invalid email or password.")
    if industry.verification_status != "Approved":
        raise ValueError("Your account is pending admin approval.")
    if not industry.account_active:
        raise ValueError("Please activate your account using the email link.")
    return industry


def approve_industry(db: Session, industry_id: int, admin_id: int) -> IndustryRepresentative:
    industry = (
        db.query(IndustryRepresentative)
        .filter(IndustryRepresentative.industry_id == industry_id)
        .first()
    )
    if not industry:
        raise IndustryAccountNotFoundError("Industry account not found.")

    token, expires = _verification_token()
    industry.verification_status = "Approved"
    industry.approved_by = str(admin_id)
    industry.approved_at = datetime.utcnow()
    industry.account_active = False
    industry.activation_token = token
    industry.activation_token_expires = expires
    db.flush()
    try:
        send_industry_activation_email(industry.email, token)
    except EmailDeliveryError as exc:
        db.rollback()
        raise ValueError(str(exc)) from exc
    db.commit()
    db.refresh(industry)
    return industry


def activate_industry(
    db: Session,
    token: str,
    password: str,
) -> IndustryRepresentative:
    industry = (
        db.query(IndustryRepresentative)
        .filter(IndustryRepresentative.activation_token == token)
        .first()
    )
    if (
        not industry
        or industry.verification_status != "Approved"
        or not industry.activation_token_expires
        or industry.activation_token_expires < datetime.utcnow()
    ):
        raise ValueError("The activation link is invalid or has expired.")

    if len(password.encode("utf-8")) < 8 or len(password.encode("utf-8")) > 72:
        raise ValueError("Password must be between 8 and 72 bytes.")

    industry.password = hash_password(password)
    industry.account_active = True
    industry.activation_token = None
    industry.activation_token_expires = None
    db.commit()
    db.refresh(industry)
    return industry

from app.models.admin import Admin


def authenticate_admin(db: Session, email: str, password: str) -> Admin:
    admin = db.query(Admin).filter(Admin.email == email).first()
    if not admin:
        raise ValueError("Invalid email or password.")

    if admin.password.startswith(("$2a$", "$2b$", "$2y$")):
        password_valid = verify_password(password, admin.password)
    else:
        password_valid = hmac.compare_digest(password, admin.password)

    if not password_valid:
        raise ValueError("Invalid email or password.")

    if not admin.password.startswith(("$2a$", "$2b$", "$2y$")):
        admin.password = hash_password(password)
        db.commit()
        db.refresh(admin)

    return admin