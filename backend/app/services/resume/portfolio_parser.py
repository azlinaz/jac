import re


SECTION_ALIASES = {
    "summary": ("summary", "profile", "objective", "professional summary", "career objective"),
    "education": ("education", "academic background", "academic qualifications"),
    "experience": ("experience", "work experience", "employment", "work history", "internships"),
    "projects": ("projects", "academic projects", "personal projects", "selected projects"),
    "skills": ("skills", "technical skills", "core competencies", "competencies"),
    "certifications": ("certifications", "certificates", "licenses", "licences"),
    "hackathons": ("hackathons", "competitions", "competitions and hackathons"),
    "achievements": ("achievements", "awards", "honors", "honours", "awards and achievements"),
}
HEADING_LOOKUP = {
    re.sub(r"[^a-z]", "", alias.casefold()): section
    for section, aliases in SECTION_ALIASES.items()
    for alias in aliases
}
HEADING_LINE = re.compile(r"^\s*(?:\d+(?:\.\d+)*[.)]?\s+)?([A-Za-z][A-Za-z &/()'-]{1,60}?)(?:\s*[:|]\s*.*)?\s*$")
EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
PHONE = re.compile(r"(?<!\w)(?:\+\d{1,3}[\s().-]*)?(?:\d[\s().-]*){8,14}\d(?!\w)")
URL = re.compile(r"(?:https?://|www\.)[^\s<>]+", re.IGNORECASE)
BULLET = re.compile(r"^\s*(?:[•●▪◦‣*-]|\d{1,2}[.)])\s*")


def _detect_section_heading(line: str) -> str | None:
    candidate = line.strip()
    if not candidate or len(candidate) > 80:
        return None
    match = HEADING_LINE.fullmatch(candidate)
    if not match:
        return None
    heading = re.sub(r"[^a-z]", "", match.group(1).casefold())
    return HEADING_LOOKUP.get(heading)


def _clean_lines(lines: list[str]) -> str:
    cleaned = []
    for line in lines:
        value = BULLET.sub("", line).strip()
        if value:
            cleaned.append(value)
    return "\n".join(cleaned).strip()


def parse_resume_for_portfolio(text: str, student, resume) -> dict:
    lines = [line.strip() for line in text.splitlines()]
    sections: dict[str, list[str]] = {}
    current_section = None
    preamble = []

    for line in lines:
        section = _detect_section_heading(line)
        if section:
            current_section = section
            sections.setdefault(section, [])
        elif current_section:
            sections[current_section].append(line)
        elif line:
            preamble.append(line)

    first_line = next(
        (
            line for line in preamble
            if EMAIL.search(line) is None and PHONE.search(line) is None and URL.search(line) is None
        ),
        "",
    )
    emails = EMAIL.findall(text)
    phones = PHONE.findall(text)
    urls = URL.findall(text)
    linkedin = next((url.rstrip(".,;") for url in urls if "linkedin.com" in url.casefold()), None)
    github = next((url.rstrip(".,;") for url in urls if "github.com" in url.casefold()), None)

    def content(section: str) -> str:
        return _clean_lines(sections.get(section, []))

    def lines_for(section: str) -> list[str]:
        return [line for line in content(section).splitlines() if line.strip()]

    def record_list(section: str, title: str) -> list[dict]:
        value = content(section)
        return [{"name": title, "details": value}] if value else []

    return {
        "full_name": first_line or student.fullname,
        "email": emails[0] if emails else student.email,
        "phone": phones[0].strip() if phones else student.phone_number,
        "location": "",
        "linkedin_url": linkedin or student.linkedin_url,
        "github_url": github or student.github_url,
        "portfolio_url": next(
            (url.rstrip(".,;") for url in urls if "github.com" not in url.casefold() and "linkedin.com" not in url.casefold()),
            "",
        ),
        "summary": content("summary"),
        "education": record_list("education", "Education"),
        "experience": record_list("experience", "Experience"),
        "projects": record_list("projects", "Projects"),
        "skills": lines_for("skills"),
        "certifications": lines_for("certifications"),
        "hackathons": lines_for("hackathons"),
        "achievements": lines_for("achievements"),
        "resume_quality_score": resume.resume_quality_score,
        "ats_compatibility_score": resume.ats_compatibility_score,
        "resume_source_name": resume.file_name or "Uploaded resume",
        "resume_text": text,
    }
