const API = "http://localhost:8000";

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, options);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Request failed");
  }
  return response.json();
}

export const getExploreConfig = () => request("/explore/config");
export const getExploreProfile = (id) => request(`/explore/profile/${id}`);
export const saveExploreProfile = (id, profile) => request(`/explore/profile/${id}`, {
  method: "PUT", headers: {"Content-Type": "application/json"}, body: JSON.stringify(profile),
});
export const getCareerRecommendations = (id) => request(`/explore/recommendations/${id}`);
export const getCareerPath = (id, studentId) => request(`/explore/paths/${id}?student_id=${studentId}`);
export const setCareerTarget = (studentId, pathId) => request(`/explore/targets/${studentId}/${pathId}`, { method: "PUT" });
export const bookmarkCareerPath = (studentId, pathId) => request(`/explore/bookmarks/${studentId}/${pathId}`, { method: "POST" });
export const removeCareerBookmark = (studentId, pathId) => request(`/explore/bookmarks/${studentId}/${pathId}`, { method: "DELETE" });
export const getApplicationTracker = (id) => request(`/explore/applications/${id}`);
export const addExternalApplication = (id, data) => request(`/explore/applications/${id}`, {
  method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(data),
});
export const updateApplicationStatus = (applicationId, status) => {
  const [kind, id] = applicationId.split("-");
  if (kind === "external") {
    return request(`/explore/applications/external/${id}`, {
      method: "PUT", headers: {"Content-Type": "application/json"}, body: JSON.stringify({ status }),
    });
  }
  return request(`/jobs/applications/${id}/status`, {
    method: "PUT", headers: {"Content-Type": "application/json"}, body: JSON.stringify({ application_status: status }),
  });
};
