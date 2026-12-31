const API_BASE_URL = "http://localhost:8000";

export async function uploadResume(studentId, file) {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${API_BASE_URL}/resumes/upload/${studentId}`, {
    method: "POST",
    body: formData, // no Content-Type header — the browser sets the correct multipart boundary automatically
  });

  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Resume upload failed.");
  }

  return res.json();
}

export async function getLatestResume(studentId) {
  const res = await fetch(`${API_BASE_URL}/resumes/latest/${studentId}`);

  if (res.status === 404) {
    return null; // no resume uploaded yet — not an error
  }
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to load resume.");
  }

  return res.json();
}

export async function evaluateResumeAgainstJob(resumeId, jobDescription) {
  const res = await fetch(`${API_BASE_URL}/resumes/${resumeId}/evaluate-job`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ job_description: jobDescription }),
  });

  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Job description evaluation failed.");
  }

  return res.json();
}

export async function analyzeResumeBullets(resumeId) {
  const res = await fetch(`${API_BASE_URL}/resumes/${resumeId}/analyze-bullets`, {
    method: "POST",
  });

  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Bullet analysis failed.");
  }

  return res.json();
}

export async function getATSPreview(resumeId) {
  const res = await fetch(`${API_BASE_URL}/resumes/${resumeId}/ats-preview`);

  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Failed to load ATS preview.");
  }

  return res.json();
}

export function downloadResumeReport(resumeId) {
  window.open(`${API_BASE_URL}/resumes/${resumeId}/report`, "_blank");
}