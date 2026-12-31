import json

from app.database import SessionLocal
from app.models.job import Job
from app.models.resume import Resume
from app.services.job_ai_matching import ensure_embedding, text_hash


def run():
    db = SessionLocal()
    try:
        for job in db.query(Job).all():
            scope = job.job_scope or job.responsibilities or ""
            source = "\n".join([
                job.job_description or "",
                scope,
                json.dumps(job.job_requirements or {}, ensure_ascii=False),
            ])
            embedding, source_hash = ensure_embedding(source, job.embedding, job.embedding_text_hash)
            job.embedding = embedding
            job.embedding_text_hash = source_hash

        for resume in db.query(Resume).all():
            source = resume.extracted_text or ""
            embedding, source_hash = ensure_embedding(source, resume.embedding, resume.embedding_text_hash)
            resume.embedding = embedding
            resume.embedding_text_hash = source_hash
        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    run()
