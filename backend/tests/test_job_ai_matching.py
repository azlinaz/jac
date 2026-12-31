from app.services.job_ai_matching import (
    DetailedMatch,
    JobRequirements,
    extract_skills_from_scope,
    fallback_detailed_match,
)
from app.services.career_opportunities.skill_matcher import calculate_compatibility


def test_job_requirements_schema_validation():
    result = JobRequirements.model_validate({
        "responsibilities": ["Debug production issues"],
        "hard_skills": ["Python"],
        "tools": ["Git"],
        "soft_skills": ["Communication"],
        "implied_expectations": ["Logging", "Version control"],
        "experience_level": "junior",
        "summary": "Backend role.",
    })
    assert result.hard_skills == ["Python"]


def test_detailed_match_schema_validation():
    result = DetailedMatch.model_validate({
        "requirement_matches": [{
            "requirement": "Backend development",
            "evidence": "Built REST APIs",
            "strength": "strong",
        }],
        "strengths": ["API development"],
        "gaps": [{"gap": "Docker", "quick_action": "Complete a Docker project"}],
        "skills_to_learn": ["Docker"],
        "resume_suggestions": [],
        "fit_summary": "Strong fit with a few gaps.",
    })
    assert result.requirement_matches[0].strength == "strong"


def test_detailed_fallback_uses_old_skill_matching():
    result = fallback_detailed_match(["Python", "Docker"], ["Python"])
    assert result["requirement_matches"][0]["strength"] == "strong"
    assert result["requirement_matches"][1]["strength"] == "missing"
    assert result["skills_to_learn"] == ["Docker"]


def test_scope_skills_are_extracted_deterministically():
    skills = extract_skills_from_scope(
        "Develop REST APIs using Python, SQL, Docker and Git."
    )
    assert "Python" in skills
    assert "SQL" in skills
    assert "Docker" in skills
    assert "Git" in skills


def test_skill_matching_normalizes_common_aliases():
    result = calculate_compatibility(
        ["React.js", "NodeJS", "PostgreSQL"],
        ["React", "Node.js", "Postgres"],
    )
    assert result["compatibility_score"] == 100
    assert result["missing_skills"] == []
