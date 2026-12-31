const API_BASE_URL = "http://localhost:8000";

export async function loginAdmin(email, password) {
  const res = await fetch(`${API_BASE_URL}/auth/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const detail = Array.isArray(errorData.detail)
      ? errorData.detail.map((item) => item.msg).join(" ")
      : errorData.detail;
    throw new Error(detail || "Login failed.");
  }
  return res.json();
}

function analyticsQuery(startDate, endDate, industrySector, skillType) {
  const params = new URLSearchParams({ start_date: startDate, end_date: endDate });
  if (industrySector) params.set("industry_sector", industrySector);
  params.set("skill_type", skillType || "all");
  return params.toString();
}

export async function getCareerAnalytics(admin, startDate, endDate, industrySector, skillType) {
  const res = await fetch(`${API_BASE_URL}/admin/analytics?${analyticsQuery(startDate, endDate, industrySector, skillType)}`, {
    headers: { Authorization: `Bearer ${admin.access_token}` },
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to load career analytics.");
  }
  return res.json();
}

export async function downloadCareerAnalytics(admin, startDate, endDate, format, industrySector, skillType) {
  const query = analyticsQuery(startDate, endDate, industrySector, skillType);
  const res = await fetch(`${API_BASE_URL}/admin/analytics/export?${query}&format=${format}`, {
    headers: { Authorization: `Bearer ${admin.access_token}` },
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || `Failed to export ${format.toUpperCase()} report.`);
  }
  return res.blob();
}

export async function getIndustryAccounts(adminId) {
  const res = await fetch(`${API_BASE_URL}/auth/admin/${adminId}/industry-accounts`);
  if (!res.ok) throw new Error("Failed to load industry accounts.");
  return res.json();
}

export async function approveIndustry(industryId, adminId) {
  const res = await fetch(`${API_BASE_URL}/auth/admin/industry-accounts/${industryId}/approve?admin_id=${adminId}`, {
    method: "PUT",
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to approve account.");
  }
  return res.json();
}

export async function rejectIndustry(industryId) {
  const res = await fetch(`${API_BASE_URL}/auth/admin/industry-accounts/${industryId}/reject`, {
    method: "PUT",
  });
  if (!res.ok) throw new Error("Failed to reject account.");
  return res.json();
}

export async function getCourses() {
  const res = await fetch(`${API_BASE_URL}/upskilling`);
  if (!res.ok) throw new Error("Failed to load courses.");
  return res.json();
}

export async function getSkills() {
  const res = await fetch(`${API_BASE_URL}/upskilling/skills`);
  if (!res.ok) throw new Error("Failed to load skills.");
  return res.json();
}

export async function createCourse(data) {
  const res = await fetch(`${API_BASE_URL}/upskilling`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to create course.");
  }
  return res.json();
}

export async function updateCourseUrl(courseId, courseUrl) {
  const res = await fetch(`${API_BASE_URL}/upskilling/${courseId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ course_url: courseUrl }),
  });
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to update course URL.");
  }
  return res.json();
}

export async function deleteCourse(courseId) {
  const res = await fetch(`${API_BASE_URL}/upskilling/${courseId}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete course.");
  return res.json();
}