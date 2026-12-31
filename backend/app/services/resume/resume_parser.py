"""Resume text extraction and DSS score delegation."""

import pymupdf as fitz  # PyMuPDF
import docx
from app.services.resume.resume_dss import score_resume_dss


def extract_text(file_bytes: bytes, file_type: str) -> str:
    if file_type == "PDF":
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        text = "\n".join(page.get_text() for page in doc)
        doc.close()
        return text

    if file_type == "DOCX":
        import io
        document = docx.Document(io.BytesIO(file_bytes))
        return "\n".join(p.text for p in document.paragraphs)

    raise ValueError(f"Unsupported file type: {file_type}")


def score_resume(text: str, extracted_skills: list[dict] | None = None) -> dict:
    return score_resume_dss(text, extracted_skills)