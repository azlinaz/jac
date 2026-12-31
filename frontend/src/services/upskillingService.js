const API_BASE_URL = "http://localhost:8000";

export async function getCourseRecommendations(skill, topK = 2) {
  const params = new URLSearchParams({ query: skill, top_k: String(topK) });
  const res = await fetch(`${API_BASE_URL}/upskilling/semantic-search?${params}`);

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || `Failed to load courses for ${skill}.`);
  }

  const data = await res.json();
  return Array.isArray(data.results) ? data.results : [];
}
