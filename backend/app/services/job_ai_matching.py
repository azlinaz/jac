import hashlib
import json
import logging
import os
import re
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.services.ai.embedding_service import cosine_similarity, generate_embedding
from app.services.resume.skill_extractor import SKILL_TAXONOMY


load_dotenv()
logger = logging.getLogger(__name__)
CONFIG_PATH = Path(__file__).resolve().parents[1] / "config" / "job_ai.json"
LOG_PATH = Path(__file__).resolve().parents[1] / "logs" / "job_ai.jsonl"
CONFIG = json.loads(CONFIG_PATH.read_text())
client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))


class JobRequirements(BaseModel):
    responsibilities: list[str] = Field(default_factory=list)
    hard_skills: list[str] = Field(default_factory=list)
    tools: list[str] = Field(default_factory=list)
    soft_skills: list[str] = Field(default_factory=list)
    implied_expectations: list[str] = Field(default_factory=list)
    experience_level: str = "unknown"
    summary: str = ""


class RequirementMatch(BaseModel):
    requirement: str
    evidence: str
    strength: Literal["strong", "partial", "missing"]


class Gap(BaseModel):
    gap: str
    quick_action: str


class ResumeSuggestion(BaseModel):
    suggestion: str
    rewritten_bullet: str = ""
    confirm_required: bool = False


class DetailedMatch(BaseModel):
    requirement_matches: list[RequirementMatch] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    gaps: list[Gap] = Field(default_factory=list)
    skills_to_learn: list[str] = Field(default_factory=list)
    resume_suggestions: list[ResumeSuggestion] = Field(default_factory=list)
    fit_summary: str = ""


def text_hash(*parts: str) -> str:
    return hashlib.sha256("\n".join(part or "" for part in parts).encode("utf-8")).hexdigest()


def _log(kind: str, input_data: dict, output_data: dict | None = None, error: str | None = None) -> None:
    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    record = {"kind": kind, "input": input_data, "output": output_data, "error": error}
    with LOG_PATH.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(record, ensure_ascii=False, default=str) + "\n")


def _generate(prompt: str, schema: type[BaseModel], attempts: int = 3) -> dict:
    last_error = None
    for attempt in range(attempts):
        try:
            response = client.models.generate_content(
                model="gemini-flash-latest",
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=schema,
                    temperature=0.2,
                ),
            )
            text = response.text.strip()
            if text.startswith("```"):
                text = text.split("```", 2)[1]
                if text.startswith("json"):
                    text = text[4:]
            parsed = schema.model_validate_json(text)
            return parsed.model_dump()
        except Exception as error:
            last_error = error
            logger.warning("Job AI attempt %s failed: %s", attempt + 1, error)
    raise RuntimeError("AI request failed after retries") from last_error


def extract_requirements(description: str, scope: str) -> dict | None:
    input_data = {"description": description or "", "scope": scope or ""}
    prompt = CONFIG["extraction_prompt"].format(description=description or "", scope=scope or "")
    try:
        result = _generate(prompt, JobRequirements)
        _log("requirements", input_data, result)
        return result
    except Exception as error:
        _log("requirements", input_data, error=str(error))
        logger.exception("Job requirement extraction failed")
        return None


SCOPE_SKILL_ALIASES = [
    ".NET", "ASP.NET", "C", "R", "Bash", "Shell", "Power BI", "Tableau",
    "Flutter", "Dart", "Unity", "Jira", "Confluence", "Salesforce",
    "Microsoft Office", "Excel", "PowerPoint", "SAS", "SAP",
]


def extract_skills_from_scope(scope: str) -> list[str]:
    """Extract recognizable skills from a job scope without depending on AI."""
    text = scope or ""
    if not text:
        return []

    candidates = [skill for skills in SKILL_TAXONOMY.values() for skill in skills]
    candidates.extend(SCOPE_SKILL_ALIASES)

    found = []
    lower_text = text.lower()
    for candidate in candidates:
        pattern = r"(?<![a-z0-9])" + re.escape(candidate.lower()).replace(r"\ ", r"[\s-]+") + r"(?![a-z0-9])"
        if re.search(pattern, lower_text):
            found.append(candidate)

    deduplicated = []
    seen = set()
    for skill in found:
        key = skill.casefold()
        if key not in seen:
            seen.add(key)
            deduplicated.append(skill)
    return deduplicated


def analyze_detailed(requirements: dict, scope: str, profile: dict) -> dict | None:
    input_data = {"requirements": requirements, "scope": scope or "", "profile": profile}
    prompt = CONFIG["analysis_prompt"].format(
        requirements=json.dumps(requirements, ensure_ascii=False),
        scope=scope or "",
        profile=json.dumps(profile, ensure_ascii=False),
    )
    try:
        result = _generate(prompt, DetailedMatch)
        _log("detailed_match", input_data, result)
        return result
    except Exception as error:
        _log("detailed_match", input_data, error=str(error))
        logger.exception("Detailed job match failed")
        return None


def ensure_embedding(text: str, existing: list[float] | None, existing_hash: str | None) -> tuple[list[float] | None, str]:
    source_hash = text_hash(text)
    if existing and existing_hash == source_hash:
        return existing, source_hash
    try:
        return generate_embedding(text), source_hash
    except Exception:
        logger.exception("Embedding generation failed")
        return None, source_hash


def blended_score(embedding_similarity: float, skill_overlap: float) -> int:
    embedding_weight = float(CONFIG.get("embedding_skill_weight", 0.65))
    skill_weight = float(CONFIG.get("old_skill_weight", 0.35))
    return round(max(0.0, min(1.0, embedding_weight * embedding_similarity + skill_weight * skill_overlap)) * 100)


def fallback_detailed_match(required_skills: list[str], student_skills: list[str]) -> dict:
    student_set = {skill.casefold() for skill in student_skills}
    matches = []
    gaps = []
    to_learn = []
    for skill in required_skills:
        if skill.casefold() in student_set:
            matches.append({
                "requirement": skill,
                "evidence": "Skill listed in student profile/resume",
                "strength": "strong",
            })
        else:
            matches.append({
                "requirement": skill,
                "evidence": "No direct evidence found",
                "strength": "missing",
            })
            gaps.append({
                "gap": skill,
                "quick_action": f"Complete a course or project demonstrating {skill}",
            })
            to_learn.append(skill)
    return {
        "requirement_matches": matches,
        "strengths": [],
        "gaps": gaps,
        "skills_to_learn": to_learn,
        "resume_suggestions": [],
        "fit_summary": "AI analysis was unavailable; this fallback uses the existing skill match.",
    }
