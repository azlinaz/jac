const API_BASE_URL = "http://localhost:8000";

async function getErrorMessage(res, fallback) {
  try {
    const errorData = await res.json();
    if (typeof errorData.detail === "string") return errorData.detail;
    if (Array.isArray(errorData.detail)) {
      return errorData.detail.map((item) => item.msg || item.message).filter(Boolean).join(" ");
    }
  } catch {
    // Use the caller-provided fallback when the response is not JSON.
  }
  return fallback;
}

export async function registerIndustry(data) {
  const isMultipart = data instanceof FormData;
  const res = await fetch(`${API_BASE_URL}/auth/industry/${isMultipart ? "register-upload" : "register"}`, {
    method: "POST",
    headers: isMultipart ? undefined : { "Content-Type": "application/json" },
    body: isMultipart ? data : JSON.stringify(data),
  });
  if (!res.ok) {
    throw new Error(await getErrorMessage(res, "Registration failed."));
  }
  return res.json();
}

export async function loginIndustry(email, password) {
  const res = await fetch(`${API_BASE_URL}/auth/industry/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    throw new Error(await getErrorMessage(res, "Login failed."));
  }
  return res.json();
}

export async function createJob(jobData) {
  const res = await fetch(`${API_BASE_URL}/jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(jobData),
  });
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to post job.");
  }
  return res.json();
}

export async function updateJob(jobId, industryId, jobData) {
  const res = await fetch(`${API_BASE_URL}/jobs/${jobId}?industry_id=${industryId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(jobData),
  });
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to update job.");
  }
  return res.json();
}

export async function deleteJob(jobId, industryId) {
  const res = await fetch(`${API_BASE_URL}/jobs/${jobId}?industry_id=${industryId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to delete job.");
  }
  return res.json();
}

export async function getJobsByIndustry(industryId) {
  const res = await fetch(`${API_BASE_URL}/jobs/industry/${industryId}`);
  if (!res.ok) throw new Error("Failed to load jobs.");
  return res.json();
}

export async function getApplicants(industryId) {
  const res = await fetch(`${API_BASE_URL}/jobs/industry/${industryId}/applicants`);
  if (!res.ok) throw new Error("Failed to load applicants.");
  return res.json();
}

export async function updateApplicationStatus(applicationId, status) {
  const res = await fetch(`${API_BASE_URL}/jobs/applications/${applicationId}/status`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ application_status: status }),
  });
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to update status.");
  }
  return res.json();
}

export async function createSimulationTask(taskData) {
  const res = await fetch(`${API_BASE_URL}/simulations/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(taskData),
  });
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to create task.");
  }
  return res.json();
}

export async function getSimulationTasksByIndustry(industryId) {
  const res = await fetch(`${API_BASE_URL}/simulations/tasks/industry/${industryId}`);
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to load simulation tasks.");
  }
  return res.json();
}

export async function updateSimulationTask(taskId, industryId, taskData) {
  const res = await fetch(`${API_BASE_URL}/simulations/tasks/${taskId}?industry_id=${industryId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(taskData),
  });
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to update simulation task.");
  }
  return res.json();
}

export async function deleteSimulationTask(taskId, industryId) {
  const res = await fetch(`${API_BASE_URL}/simulations/tasks/${taskId}?industry_id=${industryId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to delete simulation task.");
  }
  return res.json();
}