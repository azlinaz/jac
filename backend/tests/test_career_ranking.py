from app.services.career_ranking import recommend_career_paths


def test_programme_mapping_and_overlap_rank_higher():
    student = {
        "interests": ["security"],
        "skills": [{"name": "networking", "rating": 4}],
    }
    paths = [
        {"career_path_id": 1, "name": "Security Analyst", "core_skills": ["security", "networking"]},
        {"career_path_id": 2, "name": "Designer", "core_skills": ["design"]},
    ]
    mappings = [
        {"career_path_id": 1, "weight": 3},
        {"career_path_id": 2, "weight": 1},
    ]
    ranked = recommend_career_paths(student, paths, mappings)
    assert ranked[0]["career_path_id"] == 1
    assert set(ranked[0]["overlap"]) == {"security", "networking"}
