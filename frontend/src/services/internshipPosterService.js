const API_BASE_URL = "http://localhost:8000";

async function parseResponse(response, fallbackMessage) {
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const detail = Array.isArray(errorData.detail)
      ? errorData.detail.map((item) => item.msg).join(" ")
      : errorData.detail;
    throw new Error(detail || fallbackMessage);
  }
  return response.json();
}

export async function getStudentInternshipPosters() {
  const response = await fetch(`${API_BASE_URL}/internship-posters`);
  return parseResponse(response, "Failed to load internship posters.");
}

export async function getAdminInternshipPosters(admin) {
  const response = await fetch(`${API_BASE_URL}/internship-posters/admin`, {
    headers: { Authorization: `Bearer ${admin.access_token}` },
  });
  return parseResponse(response, "Failed to load internship posters.");
}

export async function uploadInternshipPoster(admin, file) {
  const body = new FormData();
  body.append("image", file);
  const response = await fetch(`${API_BASE_URL}/internship-posters/admin`, {
    method: "POST",
    headers: { Authorization: `Bearer ${admin.access_token}` },
    body,
  });
  return parseResponse(response, "Failed to upload internship poster.");
}

export async function deleteInternshipPoster(admin, posterId) {
  const response = await fetch(`${API_BASE_URL}/internship-posters/admin/${posterId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${admin.access_token}` },
  });
  return parseResponse(response, "Failed to delete internship poster.");
}
