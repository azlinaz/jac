"""
Skill matching / compatibility calculator.

Compares a student's extracted resume skills against a job's required
skills, using simple case-insensitive matching.
"""


ALIASES = {
    "reactjs": "react",
    "react.js": "react",
    "nodejs": "node",
    "node.js": "node",
    "postgres": "postgresql",
    "amazon web services": "aws",
    "google cloud platform": "google cloud",
    "gcp": "google cloud",
    "ml": "machine learning",
    "js": "javascript",
    "ts": "typescript",
    "ci cd": "ci/cd",
}


def _normalize(skill: str) -> str:
    normalized = " ".join(skill.strip().lower().replace("_", " ").replace("-", " ").split())
    normalized = normalized.replace(".net", "dotnet")
    normalized = normalized.replace("node js", "nodejs")
    normalized = normalized.replace("react js", "reactjs")
    return ALIASES.get(normalized, normalized)


def calculate_compatibility(resume_skills: list[str], job_required_skills: list[str]) -> dict:
    resume_set = {_normalize(s) for s in resume_skills if s and s.strip()}
    job_set = {_normalize(s) for s in job_required_skills if s and s.strip()}

    if not job_set:
        return {"compatibility_score": 0, "matched_skills": [], "missing_skills": []}

    matched = job_set & resume_set
    missing = job_set - resume_set

    compatibility_score = round((len(matched) / len(job_set)) * 100)

    return {
        "compatibility_score": compatibility_score,
        "matched_skills": sorted(matched),
        "missing_skills": sorted(missing),
    }