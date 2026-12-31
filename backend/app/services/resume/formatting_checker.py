import os
import re

import pymupdf
from docx import Document


def _text_checks(text: str) -> list[str]:
    issues = []
    words = len(text.split())
    if words > 1000:
        issues.append("The resume may be longer than needed; undergraduate resumes are usually clearest at one page.")
    if len(text.splitlines()) > 70:
        issues.append("The extracted text is lengthy; check for unnecessary blank lines and keep spacing consistent.")
    if re.search(r"\t{2,}|\s{4,}\S", text):
        issues.append("Repeated tabs or wide spacing may indicate columns or layout that some ATS parsers read out of order.")
    if any(len(line) > 140 for line in text.splitlines()):
        issues.append("Some lines are unusually long; use concise bullets and avoid multi-column text flow.")
    if not re.search(r"(?m)^\s*(?:[-*•▪]\s+)", text):
        issues.append("No standard bullet markers were detected; use simple bullets for reliable parsing.")
    headings = re.findall(r"(?im)^\s*(?:[A-Z][A-Z &/]{2,}|Education|Experience|Projects|Skills|Certifications)\s*$", text)
    if len(headings) < 2:
        issues.append("Use clear, standard section headings so applicant tracking systems can identify your content.")
    return issues


def check_formatting(text: str, file_path: str | None = None, file_type: str | None = None) -> dict:
    issues = _text_checks(text)
    observations = []

    if file_path and os.path.isfile(file_path):
        if file_type == "PDF":
            document = pymupdf.open(file_path)
            font_sizes = set()
            left_edges = []
            page_widths = []
            for page in document:
                page_widths.append(page.rect.width)
                for block in page.get_text("dict")["blocks"]:
                    for line in block.get("lines", []):
                        if line.get("spans"):
                            left_edges.append(round(line["bbox"][0], 1))
                            font_sizes.update(round(span["size"], 1) for span in line["spans"] if span.get("text", "").strip())
            document.close()
            if font_sizes:
                if max(font_sizes) - min(font_sizes) > 12:
                    issues.append("The PDF uses a wide range of font sizes; keep body text and headings visually consistent.")
                observations.append(f"{len(font_sizes)} distinct text size(s) detected in the PDF.")
            if page_widths and len(page_widths) > 1 and max(page_widths) - min(page_widths) > 2:
                issues.append("PDF pages have different widths; check page size consistency.")
            if len(set(left_edges)) > 12:
                issues.append("Text begins at many different horizontal positions; check alignment and avoid complex columns.")
        elif file_type == "DOCX":
            document = Document(file_path)
            font_sizes = {
                round(run.font.size.pt, 1)
                for paragraph in document.paragraphs
                for run in paragraph.runs
                if run.font.size is not None
            }
            line_spacings = {
                str(paragraph.paragraph_format.line_spacing)
                for paragraph in document.paragraphs
                if paragraph.text.strip() and paragraph.paragraph_format.line_spacing is not None
            }
            alignments = {
                str(paragraph.alignment)
                for paragraph in document.paragraphs
                if paragraph.text.strip() and paragraph.alignment is not None
            }
            if len(font_sizes) > 4:
                issues.append("The document uses several explicit font sizes; standardize body text and heading sizes.")
            if len(line_spacings) > 2:
                issues.append("Paragraph line spacing is inconsistent; use consistent spacing throughout.")
            if len(alignments) > 2:
                issues.append("Paragraph alignment varies; check that section content follows a consistent layout.")
            if font_sizes:
                observations.append(f"{len(font_sizes)} explicit font size(s) detected in the DOCX.")

    return {
        "issues": list(dict.fromkeys(issues)),
        "observations": observations,
        "ats_parsing": "Text-based checks can flag common parsing risks; always review the extracted-text preview.",
    }
