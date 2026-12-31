const API_BASE_URL = "http://localhost:8000";

async function request(path, options = {}, timeoutMessage = "Resume analysis timed out. Please try again.") {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options);
  } catch (error) {
    if (error.name === "AbortError" || error.name === "TimeoutError") {
      throw new Error(timeoutMessage, { cause: error });
    }
    throw new Error("Cannot reach the resume service. Check that the backend is running and try again.", { cause: error });
  }
  if (!response.ok) {
    let message = "Resume optimization request failed.";
    try {
      const error = await response.json();
      message = error.detail || message;
    } catch {
      // Keep the actionable generic message when the server response is not JSON.
    }
    throw new Error(message);
  }
  return response.json();
}

export function getResumeOptimizationSource(studentId) {
  return request(`/resumes/optimization/source/${studentId}`);
}

export function analyzeResumeOptimization({ studentId, jobDescription, experienceLevel, sourceVersionId }) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 100000);
  return request("/resumes/optimization/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: controller.signal,
    body: JSON.stringify({
      student_id: studentId,
      job_description: jobDescription,
      experience_level: experienceLevel,
      source_version_id: sourceVersionId || null,
    }),
  }).finally(() => window.clearTimeout(timeoutId));
}

export function generateResumeOptimizationSuggestions({ studentId, jobDescription, experienceLevel, sourceVersionId }) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 100000);
  return request("/resumes/optimization/suggestions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: controller.signal,
    body: JSON.stringify({
      student_id: studentId,
      job_description: jobDescription,
      experience_level: experienceLevel,
      source_version_id: sourceVersionId || null,
    }),
  }, "AI rewrite suggestions timed out. Resume insights are still available.")
    .finally(() => window.clearTimeout(timeoutId));
}

export async function downloadOptimizedResumePdf({ name, content }) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/resumes/optimization/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, content }),
    });
  } catch (error) {
    throw new Error("Cannot reach the resume service. Check that the backend is running and try again.", { cause: error });
  }
  if (!response.ok) {
    let message = "Could not generate the optimized resume PDF.";
    try {
      const error = await response.json();
      message = error.detail || message;
    } catch {
      // Keep the actionable generic message when the server response is not JSON.
    }
    throw new Error(message);
  }
  return response.blob();
}

export function listResumeVersions(studentId) {
  return request(`/resumes/optimization/versions/${studentId}`);
}

export function createResumeVersion(studentId, version) {
  return request(`/resumes/optimization/versions/${studentId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(version),
  });
}

export function updateResumeVersion(studentId, versionId, version) {
  return request(`/resumes/optimization/versions/${studentId}/${versionId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(version),
  });
}

export function deleteResumeVersion(studentId, versionId) {
  return request(`/resumes/optimization/versions/${studentId}/${versionId}`, {
    method: "DELETE",
  });
}

export function compareResumeVersion(studentId, versionId) {
  return request(`/resumes/optimization/versions/${studentId}/${versionId}/compare`);
}
