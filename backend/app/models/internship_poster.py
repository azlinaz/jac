from sqlalchemy import BigInteger, Column, ForeignKey, Integer, String, TIMESTAMP, func

from app.database import Base


class InternshipPoster(Base):
    __tablename__ = "internship_posters"

    poster_id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    file_name = Column(String(80), nullable=False, unique=True)
    uploaded_by_admin_id = Column(
        BigInteger,
        ForeignKey("admin.admin_id"),
        nullable=False,
    )
    created_at = Column(TIMESTAMP, nullable=False, server_default=func.now())
