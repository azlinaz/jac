import re


DSS_WEIGHTS = {
    "resume_quality": {
        "contact_information": 15,
        "section_coverage": 25,
        "experience_evidence": 20,
        "skills_evidence": 10,
        "achievement_metrics": 10,
        "bullet_structure": 10,
        "reasonable_length": 10,
    },
    "ats_compatibility": {
        "text_extractable": 30,
        "standard_sections_detected": 30,
        "contact_info_findable": 20,
        "reasonable_structure": 20,
    },
}

SECTION_PATTERNS = {
    "contact": r"\b(?:email|phone|mobile|linkedin)\b",
    "education": r"\b(?:education|academic|university|college|degree|diploma)\b",
    "experience": r"\b(?:experience|employment|internship|work history|projects?)\b",
    "skills": r"\b(?:skills?|competencies|technical proficiency)\b",
}


def detect_missing_sections(text: str) -> list[str]:
    lower_text = text.lower()
    missing = []
    for section, pattern in SECTION_PATTERNS.items():
        if not re.search(pattern, lower_text, re.IGNORECASE):
            missing.append(section)
    return missing


def score_resume_dss(text: str, extracted_skills: list[dict] | None = None) -> dict:
    lower_text = text.lower()
    word_count = len(re.findall(r"\b[\w'-]+\b", text))
    missing_sections = detect_missing_sections(text)
    has_email = bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", text))
    has_phone = bool(re.search(r"(?:\+?\d[\d\s\-]{7,}\d)", text))
    bullet_lines = re.findall(r"^\s*(?:[-*•▪]|[0-9]+[.)])\s+\S+", text, re.MULTILINE)
    has_experience = bool(
        re.search(
            r"\b(?:experience|employment|internship|work history)\b",
            lower_text,
        )
    )
    has_metrics = bool(
        re.search(
            r"(?:\b\d+(?:[.,]\d+)?%|\b(?:rm|usd|myr)\s?\d|\b\d+\s*(?:users?|clients?|projects?|sales?|orders?))",
            lower_text,
        )
    )

    quality_breakdown = {
        "contact_information": (
            DSS_WEIGHTS["resume_quality"]["contact_information"]
            if has_email and has_phone
            else 8
            if has_email or has_phone
            else 0
        ),
        "section_coverage": round(
            DSS_WEIGHTS["resume_quality"]["section_coverage"]
            * (len(SECTION_PATTERNS) - len(missing_sections))
            / len(SECTION_PATTERNS)
        ),
        "experience_evidence": (
            DSS_WEIGHTS["resume_quality"]["experience_evidence"]
            if has_experience and bullet_lines
            else 10
            if has_experience or bullet_lines
            else 0
        ),
        "skills_evidence": (
            DSS_WEIGHTS["resume_quality"]["skills_evidence"]
            if extracted_skills
            else 0
        ),
        "achievement_metrics": (
            DSS_WEIGHTS["resume_quality"]["achievement_metrics"]
            if has_metrics
            else 0
        ),
        "bullet_structure": (
            DSS_WEIGHTS["resume_quality"]["bullet_structure"]
            if len(bullet_lines) >= 3
            else 5
            if bullet_lines
            else 0
        ),
        "reasonable_length": (
            DSS_WEIGHTS["resume_quality"]["reasonable_length"]
            if 150 <= word_count <= 1200
            else 5
            if 80 <= word_count <= 1500
            else 0
        ),
    }

    ats_breakdown = {
        "text_extractable": (
            DSS_WEIGHTS["ats_compatibility"]["text_extractable"]
            if word_count > 30
            else 0
        ),
        "standard_sections_detected": round(
            DSS_WEIGHTS["ats_compatibility"]["standard_sections_detected"]
            * (len(SECTION_PATTERNS) - len(missing_sections))
            / len(SECTION_PATTERNS)
        ),
        "contact_info_findable": (
            DSS_WEIGHTS["ats_compatibility"]["contact_info_findable"]
            if has_email
            else 0
        ),
        "reasonable_structure": (
            DSS_WEIGHTS["ats_compatibility"]["reasonable_structure"]
            if bullet_lines and len(missing_sections) <= 1
            else 10
            if bullet_lines or len(missing_sections) <= 1
            else 0
        ),
    }

    return {
        "resume_quality_score": min(sum(quality_breakdown.values()), 100),
        "ats_compatibility_score": min(sum(ats_breakdown.values()), 100),
        "resume_score_breakdown": quality_breakdown,
        "ats_score_breakdown": ats_breakdown,
        "missing_sections": missing_sections,
    }
