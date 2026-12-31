def _normalise(value):
    return {str(item).strip().casefold() for item in (value or []) if str(item).strip()}


def recommend_career_paths(student, career_paths, mappings, limit=5):
    interests = _normalise(student.get("interests"))
    student_skills = _normalise(
        item.get("name") if isinstance(item, dict) else item
        for item in (student.get("skills") or [])
    )
    evidence = interests | student_skills
    mapping_weights = {}
    for mapping in mappings:
        mapping_weights[int(mapping["career_path_id"])] = float(mapping.get("weight", 1))

    ranked = []
    for path in career_paths:
        path_skills = _normalise(path.get("core_skills"))
        overlap = evidence & path_skills
        score = mapping_weights.get(int(path["career_path_id"]), 0) * 2
        score += len(overlap)
        ranked.append({
            **path,
            "score": round(score, 3),
            "overlap": sorted(overlap),
        })
    ranked.sort(key=lambda item: (-item["score"], item["name"].casefold()))
    return ranked[:limit]
