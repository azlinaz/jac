import logging
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.internship_poster import InternshipPoster
from app.routers.admin_analytics import require_admin


logger = logging.getLogger(__name__)
router = APIRouter(prefix="/internship-posters", tags=["internship posters"])

POSTER_DIR = Path(__file__).resolve().parents[1] / "uploads" / "internship-posters"
MAX_POSTER_BYTES = 5 * 1024 * 1024
POSTER_TYPES = {
    "image/jpeg": (".jpg", lambda content: content.startswith(b"\xff\xd8\xff")),
    "image/png": (".png", lambda content: content.startswith(b"\x89PNG\r\n\x1a\n")),
    "image/webp": (
        ".webp",
        lambda content: content.startswith(b"RIFF") and content[8:12] == b"WEBP",
    ),
}


def _poster_output(poster: InternshipPoster, request: Request) -> dict:
    return {
        "poster_id": poster.poster_id,
        "image_url": f"{str(request.base_url).rstrip('/')}/uploads/internship-posters/{poster.file_name}",
        "created_at": poster.created_at,
    }


@router.get("")
def list_student_posters(
    request: Request,
    db: Session = Depends(get_db),
):
    posters = (
        db.query(InternshipPoster)
        .order_by(InternshipPoster.created_at.desc(), InternshipPoster.poster_id.desc())
        .all()
    )
    return [_poster_output(poster, request) for poster in posters]


@router.get("/admin")
def list_admin_posters(
    request: Request,
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    return list_student_posters(request, db)


@router.post("/admin")
async def upload_internship_poster(
    request: Request,
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin_id: int = Depends(require_admin),
):
    image_type = POSTER_TYPES.get(image.content_type or "")
    if image_type is None:
        raise HTTPException(status_code=400, detail="Poster must be a PNG, JPEG, or WebP image.")

    image_bytes = await image.read(MAX_POSTER_BYTES + 1)
    if len(image_bytes) > MAX_POSTER_BYTES:
        raise HTTPException(status_code=400, detail="Poster image must be no larger than 5 MB.")

    extension, is_valid_image = image_type
    if not is_valid_image(image_bytes):
        raise HTTPException(status_code=400, detail="The uploaded poster image is invalid.")

    POSTER_DIR.mkdir(parents=True, exist_ok=True)
    file_name = f"{uuid4().hex}{extension}"
    poster_path = POSTER_DIR / file_name
    poster_path.write_bytes(image_bytes)

    poster = InternshipPoster(
        file_name=file_name,
        uploaded_by_admin_id=admin_id,
    )
    db.add(poster)
    try:
        db.commit()
        db.refresh(poster)
    except SQLAlchemyError as error:
        db.rollback()
        poster_path.unlink(missing_ok=True)
        logger.exception("Failed to save internship poster metadata")
        raise HTTPException(status_code=500, detail="Could not save the internship poster.") from error

    return _poster_output(poster, request)


@router.delete("/admin/{poster_id}")
def delete_internship_poster(
    poster_id: int,
    db: Session = Depends(get_db),
    _: int = Depends(require_admin),
):
    poster = db.query(InternshipPoster).filter(InternshipPoster.poster_id == poster_id).first()
    if poster is None:
        raise HTTPException(status_code=404, detail="Internship poster not found.")

    poster_path = POSTER_DIR / poster.file_name
    db.delete(poster)
    try:
        db.commit()
    except SQLAlchemyError as error:
        db.rollback()
        logger.exception("Failed to delete internship poster record %s", poster_id)
        raise HTTPException(status_code=500, detail="Could not delete the internship poster.") from error

    try:
        if poster_path.exists():
            poster_path.unlink()
    except OSError as error:
        logger.exception("Failed to remove internship poster file %s", poster_path)
        raise HTTPException(status_code=500, detail="Poster record was removed, but its image file could not be deleted.") from error

    return {"status": "deleted"}
