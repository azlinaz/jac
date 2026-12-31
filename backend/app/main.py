from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from pathlib import Path
import json
from sqlalchemy import inspect, text
import logging

from app.database import engine, Base
from app.routers import auth, resumes, jobs, simulations, portfolios, upskilling, agent, admin_analytics, career_planning, internship_posters, explore
from app.models import (
    student, industry, admin,
    resume, resume_builder, resume_skill,
    resume_version,
    job, job_required_skill, job_application,
    simulation_task, simulation_attempt, student_task_submission,
    career_portfolio, upskilling_course, career_planning as career_planning_models,
    internship_poster, explore as explore_models, application_tracker, job_match_analysis
) 

app = FastAPI(title="AICROS API")

logger = logging.getLogger(__name__)

UPLOAD_DIR = Path(__file__).resolve().parent / "uploads"
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled exception for %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )

Base.metadata.create_all(bind=engine)

# Existing databases are not altered by SQLAlchemy create_all.
# Keep this additive so deployments get the new career-interest field automatically.
inspector = inspect(engine)
if "student_career_plans" in inspector.get_table_names():
    plan_columns = {column["name"] for column in inspector.get_columns("student_career_plans")}
    if "interests" not in plan_columns:
        with engine.begin() as connection:
            connection.execute(text(
                "ALTER TABLE student_career_plans ADD COLUMN interests TEXT NULL"
            ))

if "students" in inspector.get_table_names():
    student_columns = {column["name"] for column in inspector.get_columns("students")}
    student_alters = {
        "level": "VARCHAR(20) NULL",
        "year_of_study": "INTEGER NULL",
        "internship_sem": "BOOLEAN NOT NULL DEFAULT FALSE",
        "interests": "JSON NULL",
        "skills": "JSON NULL",
        "projects": "JSON NULL",
        "certificates": "JSON NULL",
        "activities": "JSON NULL",
    }
    with engine.begin() as connection:
        for column, definition in student_alters.items():
            if column not in student_columns:
                connection.execute(text(f"ALTER TABLE students ADD COLUMN {column} {definition}"))

if "jobs" in inspector.get_table_names():
    job_columns = {column["name"] for column in inspector.get_columns("jobs")}
    job_alters = {
        "job_scope": "TEXT NULL",
        "job_requirements": "JSON NULL",
        "ai_suggested_skills": "JSON NULL",
        "requirements_text_hash": "VARCHAR(64) NULL",
        "embedding": "JSON NULL",
        "embedding_text_hash": "VARCHAR(64) NULL",
    }
    with engine.begin() as connection:
        for column, definition in job_alters.items():
            if column not in job_columns:
                connection.execute(text(f"ALTER TABLE jobs ADD COLUMN {column} {definition}"))

if "resumes" in inspector.get_table_names():
    resume_columns = {column["name"] for column in inspector.get_columns("resumes")}
    resume_alters = {
        "evaluation_status": "VARCHAR(20) NULL",
        "resume_score_breakdown": "JSON NULL",
        "ats_score_breakdown": "JSON NULL",
        "missing_sections": "JSON NULL",
        "detected_issues": "JSON NULL",
        "improvement_suggestions": "TEXT NULL",
        "evaluated_at": "TIMESTAMP NULL",
        "embedding": "JSON NULL",
        "embedding_text_hash": "VARCHAR(64) NULL",
    }
    with engine.begin() as connection:
        for column, definition in resume_alters.items():
            if column not in resume_columns:
                connection.execute(text(f"ALTER TABLE resumes ADD COLUMN {column} {definition}"))

# Seed only placeholder CareerPath records; administrators can replace TODO_VERIFY data.
if "career_paths" in inspect(engine).get_table_names():
    from app.database import SessionLocal
    from app.models.explore import CareerPath
    seed_path = Path(__file__).resolve().parent / "seed" / "career_paths.json"
    db = SessionLocal()
    try:
        if db.query(CareerPath).count() == 0 and seed_path.exists():
            for row in json.loads(seed_path.read_text()):
                db.add(CareerPath(**row))
            db.commit()
    finally:
        db.close()

app.include_router(auth.router)
app.include_router(resumes.router)
app.include_router(jobs.router)
app.include_router(simulations.router)
app.include_router(portfolios.router)
app.include_router(upskilling.router)
app.include_router(agent.router)
app.include_router(admin_analytics.router)
app.include_router(career_planning.router)
app.include_router(internship_posters.router)
app.include_router(explore.router)


@app.get("/")
def root():
    return {"status": "AICROS API is running"}