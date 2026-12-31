const API_BASE_URL = "http://localhost:8000";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, options);
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const detail = Array.isArray(errorData.detail)
      ? errorData.detail.map((item) => item.msg).join(" ")
      : errorData.detail;
    throw new Error(detail || "Career planning request failed.");
  }
  return response.json();
}

export function getCareerCatalogue() {
  return request("/career-planning/catalogue");
}

export function getStudentCareerPlan(studentId) {
  return request(`/career-planning/student/${studentId}`);
}

export function getCareerRecommendations(studentId, programme) {
  const query = programme ? `?programme=${encodeURIComponent(programme)}` : "";
  return request(`/career-planning/recommendations/${studentId}${query}`);
}

export function saveStudentCareerPlan(studentId, plan) {
  return request(`/career-planning/student/${studentId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(plan),
  });
}

function adminOptions(admin, method, data) {
  return {
    method,
    headers: {
      Authorization: `Bearer ${admin.access_token}`,
      ...(data ? { "Content-Type": "application/json" } : {}),
    },
    ...(data ? { body: JSON.stringify(data) } : {}),
  };
}

export function createCareerCatalogueItem(admin, type, data) {
  return request(`/career-planning/admin/${type}`, adminOptions(admin, "POST", data));
}

export function updateCareerCatalogueItem(admin, type, id, data) {
  return request(`/career-planning/admin/${type}/${id}`, adminOptions(admin, "PUT", data));
}

export function deleteCareerCatalogueItem(admin, type, id) {
  return request(`/career-planning/admin/${type}/${id}`, adminOptions(admin, "DELETE"));
}
