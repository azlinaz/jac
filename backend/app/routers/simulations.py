from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.simulation_task import SimulationTask
from app.models.simulation_attempt import StudentSimulationAttempt
from app.models.student_task_submission import StudentTaskSubmission
from app.models.job import Job
from app.models.industry import IndustryRepresentative
from app.schemas.simulation import (
    StartAttemptRequest, StartAttemptOut,
    SubmitAnswerRequest, SubmitAnswerOut,
    FinishAttemptOut, SimulationTaskOut, SimulationTaskCreate,
    SimulationTaskManagementOut, SimulationTaskUpdate,
)
from app.services.ai.gemini_service import grade_open_ended_with_ai
from app.services.simulation.simulation_evaluator import grade_objective, grade_open_ended

router = APIRouter(prefix="/simulations", tags=["simulations"])


@router.get("/tasks", response_model=list[SimulationTaskOut])
def list_published_tasks(db: Session = Depends(get_db)):
    tasks = (
        db.query(SimulationTask, Job, IndustryRepresentative)
        .outerjoin(Job, Job.job_id == SimulationTask.job_id)
        .outerjoin(IndustryRepresentative, IndustryRepresentative.industry_id == Job.industry_id)
        .filter(SimulationTask.task_status == "Published")
        .all()
    )
    return [
        {
            "task_id": task.task_id,
            "job_id": task.job_id,
            "job_title": job.job_title if job else "Career simulation",
            "company_name": industry.company_name if industry else None,
            "task_title": task.task_title,
            "task_scenario": task.task_scenario,
            "instructions": task.instructions,
            "question_type": task.question_type,
            "time_limit_minutes": task.time_limit_minutes,
            "task_level": task.task_level,
        }
        for task, job, industry in tasks
    ]


@router.post("/start", response_model=StartAttemptOut)
def start_attempt(data: StartAttemptRequest, db: Session = Depends(get_db)):
    tasks = db.query(SimulationTask).filter(
        SimulationTask.job_id == data.job_id,
        SimulationTask.task_status == "Published",
    ).all()
    if not tasks:
        raise HTTPException(status_code=404, detail="No simulation tasks found for this job.")

    previous_attempts = db.query(StudentSimulationAttempt).filter(
        StudentSimulationAttempt.student_id == data.student_id,
        StudentSimulationAttempt.job_id == data.job_id,
    ).count()

    attempt = StudentSimulationAttempt(
        student_id=data.student_id,
        job_id=data.job_id,
        attempt_number=previous_attempts + 1,
        attempt_status="Inprogress",
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    return {"attempt_id": attempt.attempt_id, "job_id": data.job_id, "tasks": tasks}


@router.post("/submit", response_model=SubmitAnswerOut)
def submit_answer(data: SubmitAnswerRequest, db: Session = Depends(get_db)):
    task = db.query(SimulationTask).filter(SimulationTask.task_id == data.task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")

    if task.question_type == "Objective":
        result = grade_objective(data.text_answer, task.correct_answer)
    else:
        try:
            result = grade_open_ended_with_ai(task.instructions, task.evaluation_guide or "", data.text_answer)
        except Exception as e:
            print(f"[GEMINI ERROR - simulation]: {e}")
            result = grade_open_ended(data.text_answer, task.evaluation_guide or "")  # fallback

    submission = StudentTaskSubmission(
        attempt_id=data.attempt_id,
        task_id=data.task_id,
        text_answer=data.text_answer,
        task_score=result["task_score"],
        ai_feedback=result["ai_feedback"],
    )
    db.add(submission)
    db.commit()

    return result


@router.post("/finish/{attempt_id}", response_model=FinishAttemptOut)
def finish_attempt(attempt_id: int, db: Session = Depends(get_db)):
    attempt = db.query(StudentSimulationAttempt).filter(StudentSimulationAttempt.attempt_id == attempt_id).first()
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found.")

    submissions = db.query(StudentTaskSubmission).filter(StudentTaskSubmission.attempt_id == attempt_id).all()
    if not submissions:
        raise HTTPException(status_code=400, detail="No answers submitted for this attempt yet.")

    overall_score = round(sum(s.task_score for s in submissions) / len(submissions))

    attempt.simulation_score = overall_score
    attempt.attempt_status = "Completed"
    db.commit()

    return {
        "attempt_id": attempt_id,
        "simulation_score": overall_score,
        "submissions": [{"task_score": s.task_score, "ai_feedback": s.ai_feedback} for s in submissions],
    }

@router.post("/tasks", response_model=SimulationTaskOut)
def create_task(data: SimulationTaskCreate, db: Session = Depends(get_db)):
    job = db.query(Job).filter(
        Job.job_id == data.job_id,
        Job.industry_id == data.industry_id,
    ).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found for this industry.")

    task = SimulationTask(
        industry_id=data.industry_id,
        job_id=data.job_id,
        task_title=data.task_title,
        task_scenario=data.task_scenario,
        instructions=data.instructions,
        question_type=data.question_type,
        correct_answer=data.correct_answer,
        evaluation_guide=data.evaluation_guide,
        task_level=data.task_level,
        time_limit_minutes=data.time_limit_minutes,
        task_status="Published",
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.get("/tasks/industry/{industry_id}", response_model=list[SimulationTaskManagementOut])
def list_industry_tasks(industry_id: int, db: Session = Depends(get_db)):
    tasks = (
        db.query(SimulationTask, Job, IndustryRepresentative)
        .join(Job, Job.job_id == SimulationTask.job_id)
        .outerjoin(IndustryRepresentative, IndustryRepresentative.industry_id == Job.industry_id)
        .filter(
            SimulationTask.industry_id == industry_id,
            Job.industry_id == industry_id,
        )
        .order_by(SimulationTask.task_id.desc())
        .all()
    )
    return [
        {
            "task_id": task.task_id,
            "industry_id": task.industry_id,
            "job_id": task.job_id,
            "job_title": job.job_title,
            "company_name": industry.company_name if industry else None,
            "task_title": task.task_title,
            "task_scenario": task.task_scenario,
            "instructions": task.instructions,
            "question_type": task.question_type,
            "correct_answer": task.correct_answer,
            "evaluation_guide": task.evaluation_guide,
            "time_limit_minutes": task.time_limit_minutes,
            "task_level": task.task_level,
            "task_status": task.task_status,
        }
        for task, job, industry in tasks
    ]


@router.put("/tasks/{task_id}", response_model=SimulationTaskManagementOut)
def update_task(
    task_id: int,
    industry_id: int,
    data: SimulationTaskUpdate,
    db: Session = Depends(get_db),
):
    task = db.query(SimulationTask).filter(
        SimulationTask.task_id == task_id,
        SimulationTask.industry_id == industry_id,
    ).first()
    if not task:
        raise HTTPException(status_code=404, detail="Simulation task not found for this industry.")

    job = db.query(Job).filter(
        Job.job_id == data.job_id,
        Job.industry_id == industry_id,
    ).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found for this industry.")

    task.job_id = data.job_id
    task.task_title = data.task_title
    task.task_scenario = data.task_scenario
    task.instructions = data.instructions
    task.question_type = data.question_type
    task.correct_answer = data.correct_answer if data.question_type == "Objective" else None
    task.evaluation_guide = data.evaluation_guide if data.question_type == "Open-Ended" else None
    task.task_level = data.task_level
    task.time_limit_minutes = data.time_limit_minutes
    db.commit()
    db.refresh(task)

    return {
        "task_id": task.task_id,
        "industry_id": task.industry_id,
        "job_id": task.job_id,
        "job_title": job.job_title,
        "task_title": task.task_title,
        "task_scenario": task.task_scenario,
        "instructions": task.instructions,
        "question_type": task.question_type,
        "correct_answer": task.correct_answer,
        "evaluation_guide": task.evaluation_guide,
        "time_limit_minutes": task.time_limit_minutes,
        "task_level": task.task_level,
        "task_status": task.task_status,
    }


@router.delete("/tasks/{task_id}", response_model=SimulationTaskManagementOut)
def delete_task(task_id: int, industry_id: int, db: Session = Depends(get_db)):
    task = db.query(SimulationTask).filter(
        SimulationTask.task_id == task_id,
        SimulationTask.industry_id == industry_id,
    ).first()
    if not task:
        raise HTTPException(status_code=404, detail="Simulation task not found for this industry.")

    job = db.query(Job).filter(
        Job.job_id == task.job_id,
        Job.industry_id == industry_id,
    ).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found for this industry.")

    task.task_status = "Closed"
    db.commit()
    db.refresh(task)

    return {
        "task_id": task.task_id,
        "industry_id": task.industry_id,
        "job_id": task.job_id,
        "job_title": job.job_title,
        "task_title": task.task_title,
        "task_scenario": task.task_scenario,
        "instructions": task.instructions,
        "question_type": task.question_type,
        "correct_answer": task.correct_answer,
        "evaluation_guide": task.evaluation_guide,
        "time_limit_minutes": task.time_limit_minutes,
        "task_level": task.task_level,
        "task_status": task.task_status,
    }