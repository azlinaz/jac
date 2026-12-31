import re

from sqlalchemy.orm import Session

from app.models.resume import Resume
from app.models.student import Student
from app.services.ai.gemini_service import generate_resume_optimization_suggestions
from app.services.resume.formatting_checker import check_formatting
from app.services.resume.job_match_evaluator import evaluate_resume_for_job
from app.services.resume.resume_parser import score_resume
from app.services.resume.skill_extractor import extract_skills


SECTION_NAMES = {
    "contact": ("contact", "email", "phone", "linkedin"),
    "education": ("education", "university", "college", "bachelor", "degree"),
    "skills": ("skills", "technical skills", "competencies"),
    "projects": ("projects", "project"),
    "experience": ("experience", "internship", "work history", "employment"),
    "certifications": ("certifications", "certificates", "licenses"),
}
HEADING = re.compile(r"(?im)^\s*([A-Z][A-Z &/]{2,}|Education|Experience|Projects|Skills|Certifications)\s*$")
BULLET_LINE = re.compile(r"^\s*(?:[•●▪◦‣*-]|\d{1,2}[.)])\s+(.+?)\s*$")


def get_student_resume_source(db: Session, student_id: int) -> dict:
    student = db.query(Student).filter(Student.student_id == student_id).first()
    if not student:
        raise LookupError("Student not found.")

    resume = (
        db.query(Resume)
        .filter(Resume.student_id == student_id, Resume.is_latest.is_(True))
        .first()
    )
    if not resume:
        raise LookupError("Upload a resume before optimizing.")
    if not resume.extracted_text or not resume.extracted_text.strip():
        raise ValueError("The latest resume has no readable text. Upload a text-based PDF or DOCX.")
    return {
        "source_name": resume.file_name or "Uploaded resume",
        "source_content": resume.extracted_text,
        "source_type": "upload",
        "resume_id": resume.resume_id,
        "file_path": resume.file_path,
        "file_type": resume.file_type,
    }


def _completeness(text: str, experience_level: str) -> dict:
    lowered = text.casefold()
    headings = [match.group(1).strip().casefold() for match in HEADING.finditer(text)]
    missing = [
        section for section, signatures in SECTION_NAMES.items()
        if not any(
            heading == signature or heading.startswith(signature + " ")
            for heading in headings
            for signature in signatures
        )
    ]
    if "education" in missing and any(term in lowered for term in ("bachelor", "master", "diploma", "degree")):
        missing.remove("education")
    if "contact" in missing and re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", text):
        missing.remove("contact")
    if "experience" in missing and experience_level in {"no_experience", "student", "undergraduate", "final_year"} and "projects" not in missing:
        missing.remove("experience")
    if experience_level in {"no_experience", "student", "undergraduate", "final_year"} and "projects" not in missing:
        guidance = "Projects can demonstrate applied skills when you have not held a formal job."
    elif experience_level == "no_experience":
        guidance = "If you have no formal work experience, prioritize academic projects, relevant coursework, and campus activities."
    else:
        guidance = "Use coursework, internships, projects, or work experience that you can substantiate."

    incomplete = []
    if not re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", text):
        incomplete.append("No recognizable email address was found.")
    if not any(token in lowered for token in ("education", "university", "college", "bachelor", "degree")):
        incomplete.append("Add your institution, qualification, or expected graduation information.")
    if len(text.split()) < 150:
        incomplete.append("There may not be enough detail yet; include relevant coursework, projects, and verified contributions.")
    if len(headings) < 3:
        incomplete.append("Use clear section headings to make your education, skills, and experience easy to scan.")

    return {
        "missing_sections": missing,
        "incomplete_information": incomplete,
        "word_count": len(text.split()),
        "guidance": guidance,
    }


def _candidates(text: str) -> list[dict]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    project_context = False
    candidates = []
    for line in lines:
        if re.search(r"\b(projects?|academic work|coursework)\b", line, re.IGNORECASE):
            project_context = True
            continue
        match = BULLET_LINE.match(line)
        if match:
            original = match.group(1).strip()
            if len(original.split()) >= 4:
                candidates.append({"index": len(candidates), "original": original, "kind": "project" if project_context else "bullet"})
            continue
        if len(line.split()) >= 8 and not HEADING.fullmatch(line):
            candidates.append({"index": len(candidates), "original": line, "kind": "project" if project_context else "paragraph"})
    return candidates[:20]


def _skill_analysis(resume_text: str, job_description: str) -> dict:
    resume_skills = extract_skills(resume_text)
    required_skills = extract_skills(job_description) if job_description.strip() else []
    resume_names = {skill["skill_name"].casefold() for skill in resume_skills}
    categories = {
        "Technical Skills": {"found_in_resume": [], "required_by_job": [], "matched": [], "missing": []},
        "Soft Skills": {"found_in_resume": [], "required_by_job": [], "matched": [], "missing": []},
    }

    def category_for(skill: dict) -> str:
        return "Soft Skills" if skill["skill_category"] == "Soft Skills" else "Technical Skills"

    for skill in resume_skills:
        found = categories[category_for(skill)]["found_in_resume"]
        if skill["skill_name"] not in found:
            found.append(skill["skill_name"])

    for skill in required_skills:
        group = categories[category_for(skill)]
        if skill["skill_name"] not in group["required_by_job"]:
            group["required_by_job"].append(skill["skill_name"])

    for group in categories.values():
        group["matched"] = [
            skill for skill in group["required_by_job"]
            if skill.casefold() in resume_names
        ]
        group["missing"] = [
            skill for skill in group["required_by_job"]
            if skill.casefold() not in resume_names
        ]

    return categories


def analyze_resume(
    source: dict,
    experience_level: str,
    job_description: str,
) -> dict:
    text = source["source_content"]
    score = score_resume(text)

    if job_description.strip():
        keyword_result = evaluate_resume_for_job(text, job_description)
        existing = keyword_result["matched_items"]
        missing = keyword_result["missing_items"]
        relevant = list(dict.fromkeys(existing + missing))
    else:
        existing = []
        missing = []
        relevant = []

    formatting = check_formatting(text, source.get("file_path"), source.get("file_type"))
    return {
        **{key: source[key] for key in ("source_name", "source_content", "source_type", "resume_id")},
        "quality_score": score["resume_quality_score"],
        "ats_score": score["ats_compatibility_score"],
        "completeness": _completeness(text, experience_level),
        "formatting": formatting,
        "skill_analysis": _skill_analysis(text, job_description),
        "keywords": {
            "existing_keywords": existing,
            "missing_keywords": missing,
            "relevant_keywords": relevant,
            "match_score": round(len(existing) / len(relevant) * 100) if relevant else None,
            "note": "Only add a missing keyword when you can support it with truthful experience or coursework.",
        },
        "suggestions": [],
        "experience_level": experience_level,
    }


def generate_resume_suggestions(
    source: dict,
    experience_level: str,
    job_description: str,
) -> dict:
    candidates = _candidates(source["source_content"])
    result = generate_resume_optimization_suggestions(
        candidates,
        experience_level,
        job_description,
    )
    suggestions = [
        {
            "suggestion_id": f"suggestion-{item['index']}",
            "category": item["category"],
            "original": candidates[item["index"]]["original"],
            "rewritten": item["rewritten"],
            "reason": item["reason"],
            "action_verb": item["action_verb"],
            "project_components": item["project_components"],
        }
        for item in result["suggestions"]
    ]
    return {"suggestions": suggestions, "warning": result["warning"]}
