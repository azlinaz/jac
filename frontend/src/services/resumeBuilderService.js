const API_BASE_URL = "http://localhost:8000";

async function readError(response, fallback) {
  try {
    const errorData = await response.json();
    return errorData.detail || fallback;
  } catch {
    return fallback;
  }
}

export async function getResumeBuilderDraft(studentId) {
  const response = await fetch(`${API_BASE_URL}/resumes/builder/${studentId}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Failed to load your resume draft."));
  }
  return response.json();
}

export async function saveResumeBuilderDraft(studentId, content) {
  const response = await fetch(`${API_BASE_URL}/resumes/builder/${studentId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(content),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Failed to save your resume draft."));
  }
  return response.json();
}

export async function uploadResumeBuilderDocument(studentId, category, file) {
  const formData = new FormData();
  formData.append("category", category);
  formData.append("file", file);
  const response = await fetch(`${API_BASE_URL}/resumes/builder/${studentId}/documents`, {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    throw new Error(await readError(response, `Failed to process ${file.name}.`));
  }
  return response.json();
}

export async function deleteResumeBuilderDocument(studentId, documentId) {
  const response = await fetch(`${API_BASE_URL}/resumes/builder/${studentId}/documents/${documentId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Failed to remove the uploaded document."));
  }
}

export async function downloadBuiltResume(studentId) {
  const response = await fetch(`${API_BASE_URL}/resumes/builder/${studentId}/pdf`);
  if (!response.ok) {
    throw new Error(await readError(response, "Failed to download your resume."));
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "resume.pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
