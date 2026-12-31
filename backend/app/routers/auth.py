from datetime import datetime
from html import escape
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import HTMLResponse
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.auth import (
    AdminLoginRequest,
    LoginRequest,
    StudentRegisterRequest,
    StudentOut,
)
from app.services.auth_service import (
    activate_industry,
    IndustryAccountNotFoundError,
    approve_industry as approve_industry_account,
    authenticate_student,
    get_student_for_verification,
    register_student,
    verify_student_email,
)
from app.schemas.auth import IndustryRegisterRequest, IndustryOut
from app.services.auth_service import register_industry, authenticate_industry
from app.schemas.auth import AdminOut
from app.services.auth_service import authenticate_admin
from app.services.admin_token import issue_admin_token
from app.models.industry import IndustryRepresentative


router = APIRouter(prefix="/auth", tags=["auth"])
INDUSTRY_LOGO_DIR = Path(__file__).resolve().parents[1] / "uploads" / "industry-logos"
INDUSTRY_LOGO_MAX_BYTES = 5 * 1024 * 1024
INDUSTRY_LOGO_TYPES = {
    "image/jpeg": (".jpg", b"\xff\xd8\xff"),
    "image/png": (".png", b"\x89PNG\r\n\x1a\n"),
}


async def _save_industry_logo(request: Request, logo: UploadFile) -> str:
    if logo.content_type not in INDUSTRY_LOGO_TYPES:
        raise HTTPException(status_code=400, detail="Company logo must be a PNG or JPEG image.")

    file_bytes = await logo.read(INDUSTRY_LOGO_MAX_BYTES + 1)
    if len(file_bytes) > INDUSTRY_LOGO_MAX_BYTES:
        raise HTTPException(status_code=400, detail="Company logo must be no larger than 5 MB.")

    extension, signature = INDUSTRY_LOGO_TYPES[logo.content_type]
    if not file_bytes.startswith(signature):
        raise HTTPException(status_code=400, detail="The uploaded company logo is invalid.")

    INDUSTRY_LOGO_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{extension}"
    logo_path = INDUSTRY_LOGO_DIR / filename
    logo_path.write_bytes(file_bytes)

    return f"{str(request.base_url).rstrip('/')}/uploads/industry-logos/{filename}"


def _student_password_html(token: str) -> str:
    safe_token = escape(token, quote=True)
    return f"""
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Activate AI-CROS Student Account</title>
        <style>
          * {{ box-sizing: border-box; }}
          body {{
            min-height: 100vh;
            margin: 0;
            padding: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #f4f6f5;
            color: #26363e;
            font-family: "Trebuchet MS", "Segoe UI", sans-serif;
          }}
          .card {{
            width: 100%;
            max-width: 520px;
            padding: 36px 32px;
            background: #ffffff;
            border: 1px solid #d5dfdb;
            border-radius: 12px;
            box-shadow: 0 10px 24px rgba(6, 78, 59, 0.12);
          }}
          .brand {{
            margin-bottom: 26px;
            text-align: center;
            color: #26363e;
            font-size: 22px;
            font-weight: 850;
          }}
          h1 {{
            margin: 0 0 6px;
            color: #26363e;
            font-size: 24px;
          }}
          .subheading {{
            margin: 0 0 24px;
            color: #5a6870;
            font-size: 13.5px;
            line-height: 1.55;
          }}
          label {{
            display: block;
            margin-bottom: 6px;
            color: #34444d;
            font-size: 12.5px;
            font-weight: 750;
          }}
          input {{
            width: 100%;
            height: 44px;
            margin-bottom: 15px;
            padding: 0 12px;
            border: 1px solid #d5dfdb;
            border-radius: 8px;
            background: #ffffff;
            color: #26363e;
            font-size: 13.5px;
          }}
          input:focus {{
            outline: none;
            border-color: #246b61;
            box-shadow: 0 0 0 3px rgba(36, 107, 97, 0.12);
          }}
          button {{
            width: 100%;
            min-height: 46px;
            margin-top: 8px;
            border: none;
            border-radius: 8px;
            background: #246b61;
            color: #ffffff;
            font-size: 14px;
            font-weight: 750;
            cursor: pointer;
          }}
          button:hover {{ background: #1d5a52; }}
          .hint {{
            margin: 14px 0 0;
            color: #587773;
            font-size: 12px;
            line-height: 1.45;
          }}
          @media (max-width: 520px) {{
            body {{ padding: 12px; }}
            .card {{ padding: 28px 20px; }}
          }}
        </style>
      </head>
      <body>
        <main class="card">
          <div class="brand">AI-CROS</div>
          <h1>Set your student password</h1>
          <p class="subheading">Your UMPSA email has been verified. Create a password to activate your student account.</p>
          <form method="post" action="/auth/set-password">
            <input type="hidden" name="token" value="{safe_token}">
            <label for="password">Password *</label>
            <input id="password" type="password" name="password" minlength="8" maxlength="72" required autocomplete="new-password">
            <label for="confirm_password">Confirm password *</label>
            <input id="confirm_password" type="password" name="confirm_password" minlength="8" maxlength="72" required autocomplete="new-password">
            <button type="submit">Activate Student Account</button>
          </form>
          <p class="hint">Use at least 8 characters. Your password will be securely encrypted.</p>
        </main>
      </body>
    </html>
    """


def _industry_activation_html(token: str) -> str:
    safe_token = escape(token, quote=True)
    return f"""
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Activate AI-CROS Industry Account</title>
        <style>
          * {{ box-sizing: border-box; }}
          body {{
            min-height: 100vh;
            margin: 0;
            padding: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #f4f6f5;
            color: #26363e;
            font-family: "Trebuchet MS", "Segoe UI", sans-serif;
          }}
          .card {{
            width: 100%;
            max-width: 620px;
            padding: 34px 32px;
            background: #ffffff;
            border: 1px solid #d5dfdb;
            border-radius: 14px;
            box-shadow: 0 10px 24px rgba(33, 79, 75, 0.08);
          }}
          .brand {{
            margin-bottom: 24px;
            text-align: center;
          }}
          .brand-name {{
            color: #26363e;
            font-size: 22px;
            font-weight: 850;
          }}
          .brand-description {{
            margin-top: 4px;
            color: #64748b;
            font-size: 12px;
          }}
          h1 {{
            margin: 0 0 6px;
            color: #26363e;
            font-size: 24px;
          }}
          .subheading {{
            margin: 0 0 22px;
            color: #5a6870;
            font-size: 13.5px;
            line-height: 1.55;
          }}
          label {{
            display: block;
            margin-bottom: 6px;
            color: #34444d;
            font-size: 12.5px;
            font-weight: 750;
          }}
          input {{
            width: 100%;
            height: 42px;
            margin-bottom: 14px;
            padding: 0 12px;
            border: 1px solid #c9d6d1;
            border-radius: 8px;
            background: #ffffff;
            color: #26363e;
            font-size: 13.5px;
          }}
          input:focus {{
            outline: none;
            border-color: #246b61;
            box-shadow: 0 0 0 3px rgba(36, 107, 97, 0.12);
          }}
          button {{
            width: 100%;
            min-height: 46px;
            margin-top: 8px;
            border: none;
            border-radius: 8px;
            background: #246b61;
            color: #ffffff;
            font-size: 14px;
            font-weight: 750;
            cursor: pointer;
          }}
          button:hover {{ background: #1d5a52; }}
          .hint {{
            margin: 14px 0 0;
            color: #587773;
            font-size: 12px;
            line-height: 1.45;
          }}
          @media (max-width: 520px) {{
            body {{ padding: 12px; }}
            .card {{ padding: 28px 20px; }}
          }}
        </style>
      </head>
      <body>
        <main class="card">
          <div class="brand">
            <div class="brand-name">AI-CROS Industry</div>
            <div class="brand-description">AI-Powered Career Readiness and Resume Optimization System</div>
          </div>
          <h1>Set your industry password</h1>
          <p class="subheading">Your company account has been approved. Create a password to activate it and sign in to AI-CROS.</p>
          <form method="post" action="/auth/industry/set-password">
            <input type="hidden" name="token" value="{safe_token}">
            <label for="password">Password *</label>
            <input id="password" type="password" name="password" minlength="8" maxlength="72" required autocomplete="new-password">
            <label for="confirm_password">Confirm password *</label>
            <input id="confirm_password" type="password" name="confirm_password" minlength="8" maxlength="72" required autocomplete="new-password">
            <button type="submit">Activate Account</button>
          </form>
          <p class="hint">Use at least 8 characters. Your password will be securely encrypted.</p>
        </main>
      </body>
    </html>
    """


@router.post("/register", response_model=StudentOut)
def register(data: StudentRegisterRequest, db: Session = Depends(get_db)):
    try:
        student = register_student(db, data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return student


@router.post("/login", response_model=StudentOut)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    try:
        student = authenticate_student(db, data.email, data.password)
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))
    return student


@router.get("/verify", response_class=HTMLResponse)
def verify_student(token: str, db: Session = Depends(get_db)):
    try:
        get_student_for_verification(db, token)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return HTMLResponse(_student_password_html(token))


@router.post("/set-password", response_class=HTMLResponse)
def set_student_password(
    token: str = Form(...),
    password: str = Form(...),
    confirm_password: str = Form(...),
    db: Session = Depends(get_db),
):
    if password != confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")
    try:
        verify_student_email(db, token, password)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return HTMLResponse(
        "<h1>Student account activated</h1>"
        "<p>Your password has been set and your account is active.</p>"
        "<p>You can now log in to AI-CROS.</p>"
    )


@router.post("/industry/register", response_model=IndustryOut)
def industry_register(data: IndustryRegisterRequest, db: Session = Depends(get_db)):
    try:
        industry = register_industry(db, data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return industry


@router.post("/industry/register-upload", response_model=IndustryOut)
async def industry_register_upload(
    request: Request,
    company_name: str = Form(...),
    industry_sector: str = Form(None),
    website_url: str = Form(None),
    contact_person: str = Form(None),
    phone_number: str = Form(None),
    email: str = Form(...),
    logo: UploadFile = File(None),
    db: Session = Depends(get_db),
):
    try:
        data = IndustryRegisterRequest(
            company_name=company_name,
            industry_sector=industry_sector,
            website_url=website_url,
            contact_person=contact_person,
            phone_number=phone_number,
            email=email,
        )
    except ValidationError as error:
        raise HTTPException(status_code=422, detail=error.errors()) from error

    logo_url = None
    if logo is not None:
        logo_url = await _save_industry_logo(request, logo)
        data.logo_url = logo_url

    try:
        industry = register_industry(db, data)
    except ValueError as error:
        if logo_url:
            logo_path = INDUSTRY_LOGO_DIR / logo_url.rsplit("/", 1)[-1]
            logo_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception:
        if logo_url:
            logo_path = INDUSTRY_LOGO_DIR / logo_url.rsplit("/", 1)[-1]
            logo_path.unlink(missing_ok=True)
        raise
    return industry


@router.post("/industry/login", response_model=IndustryOut)
def industry_login(data: LoginRequest, db: Session = Depends(get_db)):
    try:
        industry = authenticate_industry(db, data.email, data.password)
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))
    return industry


@router.post("/admin/login", response_model=AdminOut)
def admin_login(data: AdminLoginRequest, db: Session = Depends(get_db)):
    try:
        admin = authenticate_admin(db, data.email, data.password)
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))
    return {
        "admin_id": admin.admin_id,
        "username": admin.username,
        "email": admin.email,
        "access_token": issue_admin_token(admin.admin_id),
    }


@router.get("/admin/{admin_id}/industry-accounts", response_model=list[IndustryOut])
def get_industry_accounts(admin_id: int, db: Session = Depends(get_db)):
    return db.query(IndustryRepresentative).all()


@router.put("/admin/industry-accounts/{industry_id}/approve", response_model=IndustryOut)
def approve_industry(industry_id: int, admin_id: int, db: Session = Depends(get_db)):
    try:
        return approve_industry_account(db, industry_id, admin_id)
    except IndustryAccountNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/industry/activate", response_class=HTMLResponse)
def activate_industry_account(token: str, db: Session = Depends(get_db)):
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
        raise HTTPException(status_code=400, detail="The activation link is invalid or has expired.")

    return HTMLResponse(_industry_activation_html(token))


@router.post("/industry/set-password", response_class=HTMLResponse)
def set_industry_password(
    token: str = Form(...),
    password: str = Form(...),
    confirm_password: str = Form(...),
    db: Session = Depends(get_db),
):
    if password != confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")
    try:
        activate_industry(db, token, password)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return HTMLResponse(
        "<h1>Industry account activated</h1>"
        "<p>Your password has been set and your account is active.</p>"
        "<p>You can now log in to AI-CROS.</p>"
    )


@router.put("/admin/industry-accounts/{industry_id}/reject", response_model=IndustryOut)
def reject_industry(industry_id: int, db: Session = Depends(get_db)):
    industry = db.query(IndustryRepresentative).filter(IndustryRepresentative.industry_id == industry_id).first()
    if not industry:
        raise HTTPException(status_code=404, detail="Industry account not found.")

    industry.verification_status = "Rejected"
    db.commit()
    db.refresh(industry)
    return industry

@router.get("/industry/approved-partners")
def get_approved_partners(db: Session = Depends(get_db)):
    # Import your SQLAlchemy model for industry representatives
    from app.models.industry import IndustryRepresentative  # Adjust import path if your model name differs
    
    try:
        # Query partners where verification_status is Approved
        partners = db.query(IndustryRepresentative).filter(
            IndustryRepresentative.verification_status == "Approved"
        ).all()
        
        # Map database columns to the format expected by the frontend
        result = []
        for p in partners:
            result.append({
                "industry_id": p.industry_id,
                "company_id": p.industry_id,
                "name": p.company_name,
                "company_name": p.company_name,
                "role": getattr(p, "industry_sector", None) or "Technology & Enterprise",
                "industry_sector": getattr(p, "industry_sector", None) or "Technology & Enterprise",
                "logo": getattr(p, "logo_url", None), # Will be null/empty if not provided, triggering the frontend initial letter fallback
                "logo_url": getattr(p, "logo_url", None),
                "website_url": getattr(p, "website_url", None),
            })
            
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch approved partners: {str(e)}")