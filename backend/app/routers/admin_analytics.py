from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from starlette.responses import Response

from app.database import get_db
from app.models.admin import Admin
from app.services.admin_analytics import build_analytics_export, get_career_analytics
from app.services.admin_token import verify_admin_token


router = APIRouter(prefix="/admin/analytics", tags=["admin analytics"])
bearer_scheme = HTTPBearer(auto_error=False)


def require_admin(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> int:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Administrator authentication is required.")
    admin_id = verify_admin_token(credentials.credentials)
    if admin_id is None:
        raise HTTPException(status_code=401, detail="Administrator session is invalid or expired.")
    active_admin_id = (
        db.query(Admin.admin_id)
        .filter(Admin.admin_id == admin_id)
        .scalar()
    )
    if active_admin_id is None:
        raise HTTPException(status_code=401, detail="Administrator account is no longer available.")
    return int(active_admin_id)


def _validated_period(
    start_date: Optional[date],
    end_date: Optional[date],
) -> tuple[date, date]:
    end = end_date or date.today()
    start = start_date or end - timedelta(days=89)
    if start > end:
        raise HTTPException(status_code=422, detail="start_date must be on or before end_date.")
    if (end - start).days > 365:
        raise HTTPException(status_code=422, detail="Analytics date ranges cannot exceed 366 days.")
    return start, end


@router.get("")
def career_analytics(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    industry_sector: Optional[str] = Query(default=None, max_length=100),
    skill_type: str = Query(default="all", pattern="^(all|Technical skill|Soft skill)$"),
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    start, end = _validated_period(start_date, end_date)
    return get_career_analytics(db, start, end, industry_sector, skill_type)


@router.get("/export")
def export_career_analytics(
    format: str = Query(pattern="^(pdf|xlsx)$"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    industry_sector: Optional[str] = Query(default=None, max_length=100),
    skill_type: str = Query(default="all", pattern="^(all|Technical skill|Soft skill)$"),
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    start, end = _validated_period(start_date, end_date)
    analytics = get_career_analytics(db, start, end, industry_sector, skill_type)
    try:
        content, media_type, filename = build_analytics_export(analytics, format)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return Response(
        content=content.getvalue(),
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
