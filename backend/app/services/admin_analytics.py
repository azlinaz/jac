import json
from datetime import date, datetime, time, timedelta
from io import BytesIO

from sqlalchemy import and_, desc, func, select, union_all
from sqlalchemy.orm import Session

from app.models.career_portfolio import CareerPortfolio
from app.models.industry import IndustryRepresentative
from app.models.job import Job
from app.models.job_application import JobApplication
from app.models.job_required_skill import JobRequiredSkill
from app.models.resume import Resume
from app.models.resume_skill import ResumeSkill
from app.models.simulation_attempt import StudentSimulationAttempt
from app.models.simulation_task import SimulationTask
from app.models.student import Student
from app.models.student_task_submission import StudentTaskSubmission


SOFT_SKILLS = {
    "adaptability", "active listening", "communication", "conflict resolution",
    "creativity", "critical thinking", "customer service", "emotional intelligence",
    "leadership", "mentoring", "negotiation", "problem solving", "problem-solving",
    "project management", "teamwork", "time management", "writing",
}


def _date_range(start_date: date, end_date: date) -> tuple[datetime, datetime]:
    return (
        datetime.combine(start_date, time.min),
        datetime.combine(end_date + timedelta(days=1), time.min),
    )


def _fill_daily_series(start_date: date, end_date: date, values: dict[str, int | float]) -> list[dict]:
    series = []
    current = start_date
    while current <= end_date:
        day = current.isoformat()
        series.append({"date": day, "value": values.get(day, 0)})
        current += timedelta(days=1)
    return series


def _daily_counts(db: Session, model, date_column, start: datetime, end: datetime) -> dict[str, int]:
    rows = (
        db.query(func.date(date_column), func.count())
        .select_from(model)
        .filter(date_column >= start, date_column < end)
        .group_by(func.date(date_column))
        .all()
    )
    return {str(day): int(count) for day, count in rows if day is not None}


def _json_strings(value) -> list[str]:
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except json.JSONDecodeError:
            return [value]
    if isinstance(value, list):
        return [item.strip() for item in value if isinstance(item, str) and item.strip()]
    return []


def _weakness_categories(missing_sections, detected_issues) -> set[str]:
    categories = set()
    for issue in _json_strings(missing_sections) + _json_strings(detected_issues):
        text = issue.lower()
        if any(word in text for word in ("keyword", "job description", "job-specific")):
            categories.add("Missing keywords")
        if any(word in text for word in ("format", "spacing", "font", "alignment", "parsing", "ats")):
            categories.add("Formatting / ATS issues")
        if any(word in text for word in ("experience", "work history", "short", "more detail")):
            categories.add("Insufficient experience / content")
        if "skill" in text:
            categories.add("Missing technical skills")
        if "section" in text or text in {"contact", "education", "experience", "skills"}:
            categories.add("Missing resume sections")
    return categories


def _skill_type(skill_name: str) -> str:
    normalized = skill_name.strip().lower()
    return "Soft skill" if normalized in SOFT_SKILLS else "Technical skill"


def _portfolio_readiness(
    db: Session,
    start: datetime,
    end: datetime,
) -> tuple[list[dict], list[dict], float | None, int]:
    rows = (
        db.query(
            CareerPortfolio.student_id,
            CareerPortfolio.career_readiness_score,
            CareerPortfolio.created_at,
        )
        .filter(
            CareerPortfolio.created_at >= start,
            CareerPortfolio.created_at < end,
            CareerPortfolio.career_readiness_score.isnot(None),
        )
        .order_by(CareerPortfolio.created_at, CareerPortfolio.portfolio_id)
        .all()
    )
    latest_by_student = {}
    daily_scores: dict[str, dict[int, int]] = {}
    for student_id, score, created_at in rows:
        if score is None:
            continue
        latest_by_student[student_id] = int(score)
        if created_at:
            daily_scores.setdefault(created_at.date().isoformat(), {})[student_id] = int(score)

    distribution = {"Highly Ready": 0, "Moderately Ready": 0, "Needs Improvement": 0}
    for score in latest_by_student.values():
        if score >= 80:
            distribution["Highly Ready"] += 1
        elif score >= 60:
            distribution["Moderately Ready"] += 1
        else:
            distribution["Needs Improvement"] += 1

    trend = [
        {"date": day, "value": round(sum(scores.values()) / len(scores), 1)}
        for day, scores in sorted(daily_scores.items())
    ]
    average = (
        round(sum(latest_by_student.values()) / len(latest_by_student), 1)
        if latest_by_student
        else None
    )
    return (
        [{"name": name, "value": count} for name, count in distribution.items()],
        trend,
        average,
        len(latest_by_student),
    )


def get_career_analytics(
    db: Session,
    start_date: date,
    end_date: date,
    industry_sector: str | None = None,
    skill_type: str = "all",
) -> dict:
    start, end = _date_range(start_date, end_date)

    total_students = int(db.query(func.count(Student.student_id)).scalar() or 0)
    total_industry_users = int(db.query(func.count(IndustryRepresentative.industry_id)).scalar() or 0)
    evaluation_query = db.query(Resume).filter(
        Resume.evaluation_status == "Completed",
        Resume.evaluated_at >= start,
        Resume.evaluated_at < end,
    )
    evaluations = evaluation_query.with_entities(
        Resume.ats_compatibility_score,
        Resume.resume_quality_score,
        Resume.missing_sections,
        Resume.detected_issues,
    ).all()
    ats_scores = [int(row.ats_compatibility_score) for row in evaluations if row.ats_compatibility_score is not None]
    quality_scores = [int(row.resume_quality_score) for row in evaluations if row.resume_quality_score is not None]
    quality_bins = [
        ("0-39", 0, 39),
        ("40-59", 40, 59),
        ("60-79", 60, 79),
        ("80-100", 80, 100),
    ]
    resume_score_distribution = [
        {"name": label, "value": sum(1 for score in quality_scores if low <= score <= high)}
        for label, low, high in quality_bins
    ]
    weakness_counts: dict[str, int] = {}
    for row in evaluations:
        for category in _weakness_categories(row.missing_sections, row.detected_issues):
            weakness_counts[category] = weakness_counts.get(category, 0) + 1
    resume_weaknesses = [
        {"name": name, "value": count}
        for name, count in sorted(weakness_counts.items(), key=lambda item: (-item[1], item[0]))
    ]

    registration_counts = _daily_counts(db, Student, Student.created_at, start, end)

    activity_rows = union_all(
        select(Student.student_id.label("student_id"), Resume.evaluated_at.label("activity_at"))
        .select_from(Resume)
        .join(Student, Student.student_id == Resume.student_id)
        .where(
            Resume.evaluation_status == "Completed",
            Resume.evaluated_at >= start,
            Resume.evaluated_at < end,
        ),
        select(StudentSimulationAttempt.student_id, StudentSimulationAttempt.completed_at)
        .where(
            StudentSimulationAttempt.attempt_status == "Completed",
            StudentSimulationAttempt.completed_at >= start,
            StudentSimulationAttempt.completed_at < end,
        ),
        select(JobApplication.student_id, JobApplication.applied_at)
        .where(
            JobApplication.application_type == "internal",
            JobApplication.applied_at >= start,
            JobApplication.applied_at < end,
        ),
        select(Resume.student_id, Resume.uploaded_at)
        .where(Resume.uploaded_at >= start, Resume.uploaded_at < end),
    ).subquery()
    active_students = int(
        db.query(func.count(func.distinct(activity_rows.c.student_id))).scalar() or 0
    )
    activity_by_day_rows = (
        db.query(
            func.date(activity_rows.c.activity_at),
            func.count(func.distinct(activity_rows.c.student_id)),
        )
        .group_by(func.date(activity_rows.c.activity_at))
        .all()
    )
    activity_counts = {
        str(day): int(count) for day, count in activity_by_day_rows if day is not None
    }

    completed_attempt_scores = (
        db.query(StudentSimulationAttempt.simulation_score)
        .filter(
            StudentSimulationAttempt.attempt_status == "Completed",
            StudentSimulationAttempt.completed_at >= start,
            StudentSimulationAttempt.completed_at < end,
        )
        .all()
    )
    simulation_scores = [
        int(score)
        for (score,) in completed_attempt_scores
        if score is not None
    ]
    simulation_pass_fail = [
        {"name": "Pass (60+)", "value": sum(score >= 60 for score in simulation_scores)},
        {"name": "Below 60", "value": sum(score < 60 for score in simulation_scores)},
    ]
    task_performance_rows = (
        db.query(
            SimulationTask.task_level,
            func.count(StudentTaskSubmission.submission_id),
            func.avg(StudentTaskSubmission.task_score),
        )
        .join(StudentTaskSubmission, StudentTaskSubmission.task_id == SimulationTask.task_id)
        .join(
            StudentSimulationAttempt,
            StudentSimulationAttempt.attempt_id == StudentTaskSubmission.attempt_id,
        )
        .filter(
            StudentSimulationAttempt.attempt_status == "Completed",
            StudentSimulationAttempt.completed_at >= start,
            StudentSimulationAttempt.completed_at < end,
            StudentTaskSubmission.task_score.isnot(None),
        )
        .group_by(SimulationTask.task_level)
        .all()
    )
    simulation_by_category = [
        {
            "name": level or "Unspecified",
            "attempts": int(count),
            "average_score": round(float(average), 1) if average is not None else None,
        }
        for level, count, average in task_performance_rows
    ]

    readiness_distribution, readiness_trend, readiness_average, readiness_students = _portfolio_readiness(
        db, start, end
    )
    readiness_daily = {item["date"]: item["value"] for item in readiness_trend}

    applications = JobApplication
    latest_resumes = and_(
        Resume.student_id == applications.student_id,
        Resume.is_latest.is_(True),
        Resume.extraction_status == "Completed",
    )
    skill_match = func.lower(func.trim(ResumeSkill.skill_name)) == func.lower(
        func.trim(JobRequiredSkill.skill_name)
    )
    skill_gap_rows = (
        db.query(
            func.lower(func.trim(JobRequiredSkill.skill_name)).label("normalized_skill"),
            func.max(JobRequiredSkill.skill_name).label("skill_name"),
            func.count(func.distinct(JobApplication.student_id)).label("students_affected"),
        )
        .select_from(JobApplication)
        .join(Job, Job.job_id == JobApplication.job_id)
        .join(JobRequiredSkill, JobRequiredSkill.job_id == Job.job_id)
        .outerjoin(
            IndustryRepresentative,
            IndustryRepresentative.industry_id == Job.industry_id,
        )
        .join(Resume, latest_resumes)
        .outerjoin(ResumeSkill, and_(ResumeSkill.resume_id == Resume.resume_id, skill_match))
        .filter(
            JobApplication.application_type == "internal",
            JobApplication.applied_at >= start,
            JobApplication.applied_at < end,
            ResumeSkill.resume_skill_id.is_(None),
            JobRequiredSkill.skill_name.isnot(None),
            func.trim(JobRequiredSkill.skill_name) != "",
            *(
                [IndustryRepresentative.industry_sector == industry_sector]
                if industry_sector
                else []
            ),
        )
        .group_by(func.lower(func.trim(JobRequiredSkill.skill_name)))
        .order_by(desc("students_affected"))
        .all()
    )
    skill_gaps = [
        {
            "name": skill_name,
            "students_affected": int(affected),
            "type": _skill_type(skill_name),
        }
        for _, skill_name, affected in skill_gap_rows
        if skill_type == "all" or _skill_type(skill_name) == skill_type
    ]
    skill_gaps.sort(key=lambda item: (-item["students_affected"], item["name"].lower()))
    skill_gaps = skill_gaps[:10]
    skill_demand_rows = (
        db.query(
            func.lower(func.trim(JobRequiredSkill.skill_name)).label("normalized_skill"),
            func.max(JobRequiredSkill.skill_name).label("skill_name"),
            func.count(func.distinct(JobRequiredSkill.job_id)).label("job_count"),
        )
        .select_from(JobRequiredSkill)
        .join(Job, Job.job_id == JobRequiredSkill.job_id)
        .outerjoin(
            IndustryRepresentative,
            IndustryRepresentative.industry_id == Job.industry_id,
        )
        .filter(
            Job.posted_at >= start,
            Job.posted_at < end,
            JobRequiredSkill.skill_name.isnot(None),
            func.trim(JobRequiredSkill.skill_name) != "",
            *(
                [IndustryRepresentative.industry_sector == industry_sector]
                if industry_sector
                else []
            ),
        )
        .group_by(func.lower(func.trim(JobRequiredSkill.skill_name)))
        .order_by(desc("job_count"))
        .all()
    )
    skill_demand = [
        {"name": name, "jobs": int(count), "type": _skill_type(name)}
        for _, name, count in skill_demand_rows
        if skill_type == "all" or _skill_type(name) == skill_type
    ]
    skill_demand.sort(key=lambda item: (-item["jobs"], item["name"].lower()))
    skill_demand = skill_demand[:10]
    sector_rows = (
        db.query(
            func.coalesce(IndustryRepresentative.industry_sector, "Unspecified"),
            func.count(func.distinct(Job.job_id)),
        )
        .select_from(Job)
        .outerjoin(
            IndustryRepresentative,
            IndustryRepresentative.industry_id == Job.industry_id,
        )
        .filter(Job.posted_at >= start, Job.posted_at < end)
        .filter(
            *(
                [IndustryRepresentative.industry_sector == industry_sector]
                if industry_sector
                else []
            )
        )
        .group_by(func.coalesce(IndustryRepresentative.industry_sector, "Unspecified"))
        .order_by(desc(func.count(func.distinct(Job.job_id))))
        .limit(10)
        .all()
    )
    opportunities_by_category = [
        {"name": sector, "jobs": int(count)} for sector, count in sector_rows
    ]

    registration_trend = _fill_daily_series(start_date, end_date, registration_counts)
    activity_trend = _fill_daily_series(start_date, end_date, activity_counts)
    simulation_completion_rows = (
        db.query(
            func.date(StudentSimulationAttempt.completed_at),
            func.count(StudentSimulationAttempt.attempt_id),
        )
        .filter(
            StudentSimulationAttempt.attempt_status == "Completed",
            StudentSimulationAttempt.completed_at >= start,
            StudentSimulationAttempt.completed_at < end,
        )
        .group_by(func.date(StudentSimulationAttempt.completed_at))
        .all()
    )
    simulation_completion_counts = {
        str(day): int(count) for day, count in simulation_completion_rows if day is not None
    }
    simulation_trend = _fill_daily_series(start_date, end_date, simulation_completion_counts)
    readiness_trend_full = [
        {"date": day, "value": readiness_daily.get(day)}
        for day in (item["date"] for item in registration_trend)
    ]

    insights = []
    if skill_gaps:
        gap = skill_gaps[0]
        insights.append(
            f"{gap['name']} is the most common missing required skill among applicants in this period "
            f"({gap['students_affected']} students affected)."
        )
    if resume_weaknesses:
        weakness = resume_weaknesses[0]
        insights.append(
            f"{weakness['name']} is the most frequently recorded resume concern "
            f"({weakness['value']} evaluations)."
        )
    if readiness_distribution:
        dominant = max(readiness_distribution, key=lambda item: item["value"])
        if dominant["value"] > 0:
            insights.append(
                f"{dominant['name']} is the largest readiness group in the selected period "
                f"({dominant['value']} students with portfolio scores)."
            )
    demand_names = {item["name"].strip().lower() for item in skill_demand}
    shared_gaps = [item["name"] for item in skill_gaps if item["name"].strip().lower() in demand_names]
    if shared_gaps:
        insights.append(
            f"{shared_gaps[0]} appears in both applicant skill gaps and current job requirements, "
            "making it a practical development priority."
        )
    if simulation_scores:
        pass_rate = round(100 * sum(score >= 60 for score in simulation_scores) / len(simulation_scores))
        insights.append(
            f"{pass_rate}% of completed simulation attempts scored at least 60 in this period."
        )

    return {
        "period": {"start_date": start_date.isoformat(), "end_date": end_date.isoformat()},
        "filters": {
            "industry_sector": industry_sector,
            "skill_type": skill_type,
            "available_industry_sectors": [
                sector
                for (sector,) in (
                    db.query(IndustryRepresentative.industry_sector)
                    .filter(
                        IndustryRepresentative.industry_sector.isnot(None),
                        func.trim(IndustryRepresentative.industry_sector) != "",
                    )
                    .distinct()
                    .order_by(IndustryRepresentative.industry_sector)
                    .all()
                )
            ],
        },
        "summary": {
            "total_registered_students": total_students,
            "active_students": active_students,
            "total_resumes_evaluated": len(evaluations),
            "completed_simulations": len(completed_attempt_scores),
            "total_industry_users": total_industry_users,
            "average_ats_score": round(sum(ats_scores) / len(ats_scores), 1) if ats_scores else None,
            "average_resume_quality_score": round(sum(quality_scores) / len(quality_scores), 1) if quality_scores else None,
            "average_career_readiness": readiness_average,
            "average_simulation_score": round(sum(simulation_scores) / len(simulation_scores), 1) if simulation_scores else None,
            "readiness_students": readiness_students,
        },
        "trends": {
            "registrations": registration_trend,
            "activity": activity_trend,
            "readiness": readiness_trend_full,
            "simulation_completions": simulation_trend,
        },
        "readiness": {
            "distribution": readiness_distribution,
            "trend": readiness_trend_full,
            "thresholds": {"highly_ready": 80, "moderately_ready": 60},
            "formula": "Existing portfolio readiness: 15% resume quality + 10% ATS compatibility + 25% skill match + 50% simulation score.",
        },
        "resumes": {
            "score_distribution": resume_score_distribution,
            "weaknesses": resume_weaknesses,
            "scores_use": "Resume quality scores from completed resume evaluations.",
        },
        "skills": {
            "gaps": skill_gaps,
            "industry_demand": skill_demand,
            "jobs_by_industry_sector": opportunities_by_category,
            "classification_note": "Soft skills use a small explicit common-skill list; other requirement names are grouped as technical skills because job skill records have no category field.",
            "gap_source": "Applicants in the selected period with a successfully extracted latest resume, compared with structured requirements for the job they applied to.",
        },
        "simulations": {
            "pass_fail": simulation_pass_fail,
            "performance_by_task_level": simulation_by_category,
            "pass_threshold": 60,
            "participation_trend": simulation_trend,
            "participation_note": "Counts completed attempts because attempt start timestamps are not stored.",
        },
        "insights": insights,
        "data_limitations": [
            "There is no student last-login or active-status field. Active students count distinct students with a resume upload/evaluation, job application, or completed simulation in the selected period.",
            "Career readiness is available only for saved career portfolio records; students without a portfolio score are not included in readiness averages or distribution.",
            "Structured qualification records, job categories, and simulation start timestamps are not stored. Industry demand uses structured required skills; opportunity categories use industry sector; simulation performance uses task level.",
        ],
    }


def build_analytics_export(analytics: dict, export_format: str) -> tuple[BytesIO, str, str]:
    if export_format == "xlsx":
        return _build_xlsx(analytics)
    if export_format == "pdf":
        return _build_pdf(analytics)
    raise ValueError("Unsupported export format.")


def _build_xlsx(analytics: dict) -> tuple[BytesIO, str, str]:
    from openpyxl import Workbook
    from openpyxl.chart import BarChart, DoughnutChart, Reference
    from openpyxl.styles import Font, PatternFill

    workbook = Workbook()
    overview = workbook.active
    overview.title = "Overview"
    overview.append(["AI-CROS Career Analytics"])
    overview.append(["Period", f"{analytics['period']['start_date']} to {analytics['period']['end_date']}"])
    overview.append(["Industry sector filter", analytics["filters"]["industry_sector"] or "All sectors"])
    overview.append(["Skill type filter", analytics["filters"]["skill_type"]])
    overview.append([])
    overview.append(["Metric", "Value"])
    for label, value in analytics["summary"].items():
        overview.append([label.replace("_", " ").title(), value if value is not None else "Not available"])
    overview.append([])
    overview.append(["Key findings"])
    for insight in analytics["insights"]:
        overview.append([insight])

    def add_table_sheet(title: str, headers: list[str], rows: list[list]) -> None:
        sheet = workbook.create_sheet(title)
        sheet.append(headers)
        for row in rows:
            sheet.append(row)
        if sheet.max_row > 1:
            sheet.freeze_panes = "A2"
            sheet.auto_filter.ref = sheet.dimensions
        for cell in sheet[1]:
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="7652A4")
        for column_cells in sheet.columns:
            sheet.column_dimensions[column_cells[0].column_letter].width = min(
                max(max(len(str(cell.value or "")) for cell in column_cells) + 2, 14), 52
            )

    add_table_sheet(
        "Readiness",
        ["Readiness group", "Students"],
        [[item["name"], item["value"]] for item in analytics["readiness"]["distribution"]],
    )
    add_table_sheet(
        "Resume scores",
        ["Resume quality score", "Evaluations"],
        [[item["name"], item["value"]] for item in analytics["resumes"]["score_distribution"]],
    )
    add_table_sheet(
        "Resume weaknesses",
        ["Recorded weakness", "Evaluations"],
        [[item["name"], item["value"]] for item in analytics["resumes"]["weaknesses"]],
    )
    add_table_sheet(
        "Skill gaps",
        ["Skill", "Students affected", "Type"],
        [[item["name"], item["students_affected"], item["type"]] for item in analytics["skills"]["gaps"]],
    )
    add_table_sheet(
        "Industry demand",
        ["Skill", "Jobs", "Type"],
        [[item["name"], item["jobs"], item["type"]] for item in analytics["skills"]["industry_demand"]],
    )
    add_table_sheet(
        "Job opportunities",
        ["Industry sector", "Job postings"],
        [[item["name"], item["jobs"]] for item in analytics["skills"]["jobs_by_industry_sector"]],
    )
    add_table_sheet(
        "Simulations",
        ["Outcome", "Attempts"],
        [[item["name"], item["value"]] for item in analytics["simulations"]["pass_fail"]],
    )
    add_table_sheet(
        "Task performance",
        ["Task level", "Submitted answers", "Average answer score"],
        [
            [item["name"], item["attempts"], item["average_score"]]
            for item in analytics["simulations"]["performance_by_task_level"]
        ],
    )
    trends = analytics["trends"]
    dates = [item["date"] for item in trends["registrations"]]
    add_table_sheet(
        "Daily trends",
        ["Date", "Registrations", "Active students", "Readiness average", "Simulation completions"],
        [
            [
                day,
                trends["registrations"][index]["value"],
                trends["activity"][index]["value"],
                trends["readiness"][index]["value"],
                trends["simulation_completions"][index]["value"],
            ]
            for index, day in enumerate(dates)
        ],
    )
    add_table_sheet("Data notes", ["Limitations"], [[item] for item in analytics["data_limitations"]])

    readiness_chart = DoughnutChart()
    readiness_chart.title = "Career readiness distribution"
    readiness_chart.add_data(Reference(workbook["Readiness"], min_col=2, min_row=1, max_row=4), titles_from_data=True)
    readiness_chart.set_categories(Reference(workbook["Readiness"], min_col=1, min_row=2, max_row=4))
    overview.add_chart(readiness_chart, "D4")

    skills_sheet = workbook["Skill gaps"]
    if skills_sheet.max_row > 1:
        skills_chart = BarChart()
        skills_chart.type = "bar"
        skills_chart.title = "Top student skill gaps"
        skills_chart.add_data(Reference(skills_sheet, min_col=2, min_row=1, max_row=skills_sheet.max_row), titles_from_data=True)
        skills_chart.set_categories(Reference(skills_sheet, min_col=1, min_row=2, max_row=skills_sheet.max_row))
        overview.add_chart(skills_chart, "D20")

    for sheet in workbook.worksheets:
        for cell in sheet[1]:
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="7652A4")

    output = BytesIO()
    workbook.save(output)
    output.seek(0)
    return output, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "career-analytics.xlsx"


def _build_pdf(analytics: dict) -> tuple[BytesIO, str, str]:
    from reportlab.graphics.charts.barcharts import HorizontalBarChart
    from reportlab.graphics.charts.piecharts import Pie
    from reportlab.graphics.shapes import Drawing
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.platypus import (
        PageBreak,
        Paragraph,
        SimpleDocTemplate,
        Spacer,
        Table,
        TableStyle,
    )

    output = BytesIO()
    document = SimpleDocTemplate(
        output,
        pagesize=A4,
        rightMargin=16 * mm,
        leftMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
    )
    styles = getSampleStyleSheet()
    elements = [
        Paragraph("AI-CROS Career Analytics", styles["Title"]),
        Paragraph(
            f"Reporting period: {analytics['period']['start_date']} to {analytics['period']['end_date']}",
            styles["Normal"],
        ),
        Paragraph(
            "Industry sector: "
            f"{analytics['filters']['industry_sector'] or 'All sectors'}; "
            f"skill type: {analytics['filters']['skill_type']}.",
            styles["Normal"],
        ),
        Spacer(1, 8 * mm),
        Paragraph("Overview", styles["Heading2"]),
    ]
    summary_rows = [["Metric", "Value"]]
    for label, value in analytics["summary"].items():
        summary_rows.append([label.replace("_", " ").title(), str(value) if value is not None else "Not available"])
    summary_table = Table(summary_rows, colWidths=[100 * mm, 60 * mm], repeatRows=1)
    summary_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#7652A4")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#D5CCDF")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F5F2F8")]),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.extend([summary_table, Spacer(1, 7 * mm), Paragraph("Career readiness", styles["Heading2"])])

    readiness = analytics["readiness"]["distribution"]
    if sum(item["value"] for item in readiness):
        drawing = Drawing(150 * mm, 62 * mm)
        pie = Pie()
        pie.x, pie.y = 25 * mm, 5 * mm
        pie.width, pie.height = 45 * mm, 45 * mm
        pie.data = [item["value"] for item in readiness]
        pie.labels = [f"{item['name']}: {item['value']}" for item in readiness]
        pie.slices.strokeWidth = 0.5
        pie.slices[0].fillColor = colors.HexColor("#7652A4")
        pie.slices[1].fillColor = colors.HexColor("#A58CC4")
        pie.slices[2].fillColor = colors.HexColor("#D5CCDF")
        drawing.add(pie)
        elements.append(drawing)
    else:
        elements.append(Paragraph("No saved readiness scores are available for this period.", styles["Normal"]))

    gaps = analytics["skills"]["gaps"]
    elements.extend([Spacer(1, 3 * mm), Paragraph("Top student skill gaps", styles["Heading2"])])
    if gaps:
        drawing = Drawing(165 * mm, max(35 * mm, len(gaps) * 9 * mm))
        chart = HorizontalBarChart()
        chart.x, chart.y = 52 * mm, 5 * mm
        chart.width, chart.height = 105 * mm, max(25 * mm, len(gaps) * 8 * mm)
        chart.data = [[item["students_affected"] for item in gaps]]
        chart.categoryAxis.categoryNames = [item["name"] for item in gaps]
        chart.categoryAxis.labels.fontSize = 7
        chart.categoryAxis.labels.boxAnchor = "e"
        chart.valueAxis.valueMin = 0
        chart.valueAxis.valueMax = max(item["students_affected"] for item in gaps) or 1
        chart.bars[0].fillColor = colors.HexColor("#7652A4")
        drawing.add(chart)
        elements.append(drawing)
    else:
        elements.append(Paragraph("No comparable applicant skill-gap records are available for this period.", styles["Normal"]))

    elements.append(PageBreak())
    elements.append(Paragraph("Key findings", styles["Heading2"]))
    if analytics["insights"]:
        elements.extend(Paragraph(f"- {insight}", styles["Normal"]) for insight in analytics["insights"])
    else:
        elements.append(Paragraph("No rule-based findings can be produced from the available records for this period.", styles["Normal"]))
    elements.extend([Spacer(1, 5 * mm), Paragraph("Industry skills demand", styles["Heading2"])])
    demand_rows = [["Skill", "Jobs", "Type"]] + [
        [item["name"], str(item["jobs"]), item["type"]]
        for item in analytics["skills"]["industry_demand"]
    ]
    demand_table = Table(demand_rows, colWidths=[75 * mm, 25 * mm, 55 * mm], repeatRows=1)
    demand_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#7652A4")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#D5CCDF")),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(demand_table)
    elements.extend([Spacer(1, 5 * mm), Paragraph("Resume quality distribution", styles["Heading2"])])
    score_rows = [["Resume quality score", "Evaluations"]] + [
        [item["name"], str(item["value"])]
        for item in analytics["resumes"]["score_distribution"]
    ]
    score_table = Table(score_rows, colWidths=[95 * mm, 60 * mm], repeatRows=1)
    score_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#7652A4")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#D5CCDF")),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(score_table)
    if analytics["resumes"]["weaknesses"]:
        elements.extend([Spacer(1, 5 * mm), Paragraph("Recorded resume weaknesses", styles["Heading2"])])
        weakness_rows = [["Weakness", "Evaluations"]] + [
            [item["name"], str(item["value"])]
            for item in analytics["resumes"]["weaknesses"]
        ]
        weakness_table = Table(weakness_rows, colWidths=[95 * mm, 60 * mm], repeatRows=1)
        weakness_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#7652A4")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#D5CCDF")),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                ]
            )
        )
        elements.append(weakness_table)
    elements.extend([Spacer(1, 5 * mm), Paragraph("Job opportunities by industry sector", styles["Heading2"])])
    opportunity_rows = [["Industry sector", "Job postings"]] + [
        [item["name"], str(item["jobs"])]
        for item in analytics["skills"]["jobs_by_industry_sector"]
    ]
    opportunity_table = Table(opportunity_rows, colWidths=[95 * mm, 60 * mm], repeatRows=1)
    opportunity_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#7652A4")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#D5CCDF")),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(opportunity_table)
    elements.extend([Spacer(1, 5 * mm), Paragraph("Simulation outcomes and task performance", styles["Heading2"])])
    simulation_rows = [["Outcome", "Attempts"]] + [
        [item["name"], str(item["value"])]
        for item in analytics["simulations"]["pass_fail"]
    ]
    for item in analytics["simulations"]["performance_by_task_level"]:
        simulation_rows.append(
            [f"{item['name']} task answers (average score)", f"{item['attempts']} ({item['average_score']})"]
        )
    simulation_table = Table(simulation_rows, colWidths=[95 * mm, 60 * mm], repeatRows=1)
    simulation_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#7652A4")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#D5CCDF")),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(simulation_table)
    elements.extend([Spacer(1, 5 * mm), Paragraph("Data interpretation notes", styles["Heading2"])])
    elements.extend(Paragraph(f"- {note}", styles["Normal"]) for note in analytics["data_limitations"])
    elements.append(Paragraph(analytics["readiness"]["formula"], styles["Normal"]))
    document.build(elements)
    output.seek(0)
    return output, "application/pdf", "career-analytics.pdf"
