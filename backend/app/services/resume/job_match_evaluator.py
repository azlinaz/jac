import re
from collections import Counter

from app.services.resume.skill_extractor import extract_skills


SKILL_ALIASES = {
    "JavaScript": ("JS", "ECMAScript"),
    "TypeScript": ("TS",),
    "HTML": ("hypertext markup language", "HTML5"),
    "CSS": ("cascading style sheets", "CSS3"),
    "PostgreSQL": ("Postgres",),
    "AWS": ("Amazon Web Services",),
    "Google Cloud": ("Google Cloud Platform", "GCP"),
    "Azure": ("Microsoft Azure",),
    "SQL": ("structured query language",),
    "Machine Learning": ("ML",),
    "NLP": ("natural language processing",),
    "REST API": (
        "representational state transfer API",
        "RESTful API",
        "RESTful",
    ),
    "CI/CD": (
        "continuous integration",
        "continuous delivery",
        "continuous deployment",
    ),
    "Node.js": ("NodeJS",),
    "React": ("React.js",),
    "C#": ("C sharp", "C#"),
    "C++": ("C plus plus", "C++"),
}

STOP_WORDS = {
    "about", "across", "after", "also", "and", "are", "as", "at", "be",
    "because", "but", "by", "can", "candidate", "company", "data", "day",
    "develop", "development", "each", "experience", "for", "from", "good",
    "have", "help", "in", "including", "into", "is", "it", "knowledge",
    "looking", "more", "must", "of", "on", "or", "our", "per", "position",
    "provide", "related", "role", "responsibilities", "skills", "strong",
    "such", "team", "that", "the", "their", "these", "this", "to", "under",
    "understanding", "up", "use", "using", "various", "we", "with", "within",
    "work", "year", "years", "you",
}


def _unique_skill_names(text: str) -> list[str]:
    seen = set()
    skills = []

    def add_skill(skill_name: str) -> None:
        normalized = re.sub(r"[^a-z0-9]+", "", skill_name.lower())
        if normalized not in seen:
            seen.add(normalized)
            skills.append(skill_name)

    for skill in extract_skills(text):
        add_skill(skill["skill_name"])

    for skill_name, aliases in SKILL_ALIASES.items():
        for alias in aliases:
            alias_pattern = re.escape(alias).replace(r"\ ", r"\s+")
            if skill_name == "JavaScript" and alias == "JS":
                alias_pattern = r"(?<![\w.])JS"
            if re.search(rf"(?<!\w){alias_pattern}(?!\w)", text, re.IGNORECASE):
                add_skill(skill_name)
                break

    return skills


def _fallback_keywords(job_description: str) -> list[str]:
    words = re.findall(r"\b[a-zA-Z][a-zA-Z0-9+#.-]{2,}\b", job_description.lower())
    counts = Counter(word.strip(".-") for word in words)
    return [
        word for word, _ in counts.most_common(30)
        if len(word) >= 3 and word not in STOP_WORDS
    ]


def evaluate_resume_for_job(resume_text: str, job_description: str) -> dict:
    if not resume_text.strip():
        raise ValueError("The uploaded resume does not contain readable text.")

    required_skills = _unique_skill_names(job_description)
    if required_skills:
        resume_skills = {skill.lower() for skill in _unique_skill_names(resume_text)}
        matched_items = [skill for skill in required_skills if skill.lower() in resume_skills]
        criteria_label = "Required skills"
    else:
        required_skills = _fallback_keywords(job_description)
        normalized_resume = f" {resume_text.lower()} "
        matched_items = [
            keyword for keyword in required_skills
            if re.search(rf"(?<!\w){re.escape(keyword)}(?!\w)", normalized_resume)
        ]
        criteria_label = "Relevant keywords"

    if not required_skills:
        raise ValueError(
            "The job description does not contain enough recognizable skills or keywords to evaluate."
        )

    missing_items = [item for item in required_skills if item not in matched_items]
    score = round(len(matched_items) / len(required_skills) * 100)

    suggestions = []
    if missing_items:
        suggestions.append(
            "If you have relevant experience, add clear examples demonstrating: "
            + ", ".join(missing_items[:8])
            + "."
        )
    if matched_items:
        suggestions.append(
            "Highlight your matching experience near the top of your resume and "
            "use the same terminology as the job description where accurate."
        )
    else:
        suggestions.append(
            "Add specific, truthful examples that demonstrate requirements from "
            "the job description."
        )
    if len(missing_items) > 8:
        suggestions.append(
            f"Review the remaining {len(missing_items) - 8} unmatched requirements "
            "and add evidence where applicable."
        )

    return {
        "match_score": score,
        "criteria_label": criteria_label,
        "matched_items": matched_items,
        "missing_items": missing_items,
        "suggestions": suggestions,
    }
