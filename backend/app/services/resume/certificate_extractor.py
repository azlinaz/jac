import io
import os
import re

import pymupdf
import pytesseract
from PIL import Image, ImageOps
from pytesseract import TesseractError, TesseractNotFoundError


MAX_DOCUMENT_BYTES = 8 * 1024 * 1024
MAX_DOCUMENT_PAGES = 10
MAX_IMAGE_PIXELS = 12_000_000
TESSERACT_TIMEOUT_SECONDS = 30

if os.getenv("TESSERACT_CMD"):
    pytesseract.pytesseract.tesseract_cmd = os.environ["TESSERACT_CMD"]


def _ocr_image(image):
    try:
        return pytesseract.image_to_string(
            image,
            lang="eng",
            config="--oem 3 --psm 6",
            timeout=TESSERACT_TIMEOUT_SECONDS,
        )
    except TesseractNotFoundError as error:
        raise RuntimeError(
            "Tesseract OCR is not installed. Install it and make sure it is available on PATH."
        ) from error
    except TesseractError as error:
        raise RuntimeError("The document could not be processed by Tesseract OCR.") from error


def _extract_document_text(file_bytes, content_type):
    if content_type == "application/pdf":
        try:
            document = pymupdf.open(stream=file_bytes, filetype="pdf")
        except pymupdf.FileDataError as error:
            raise ValueError("The uploaded PDF could not be opened.") from error
        if document.page_count > MAX_DOCUMENT_PAGES:
            raise ValueError(f"Upload a document with no more than {MAX_DOCUMENT_PAGES} pages.")

        pages = []
        for page in document:
            page_text = page.get_text("text").strip()
            if len(page_text) < 20:
                pixmap = page.get_pixmap(matrix=pymupdf.Matrix(2, 2), alpha=False)
                image = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
                page_text = _ocr_image(image).strip()
            pages.append(page_text)
        document.close()
        return "\n".join(pages)

    try:
        image = Image.open(io.BytesIO(file_bytes))
        if image.width * image.height > MAX_IMAGE_PIXELS:
            raise ValueError("Image dimensions are too large to process.")
        image.load()
        return _ocr_image(ImageOps.exif_transpose(image).convert("RGB")).strip()
    except (OSError, Image.DecompressionBombError) as error:
        raise ValueError("The uploaded image could not be opened.") from error


def _labelled_value(lines, labels):
    label_pattern = re.compile(
        rf"^\s*(?:{labels})\s*(?:[:#-]\s*)?(.*)$",
        re.IGNORECASE,
    )
    for index, line in enumerate(lines):
        match = label_pattern.match(line)
        if not match:
            continue
        value = match.group(1).lstrip(" \t:;.-").rstrip()
        if value:
            return value
        for next_line in lines[index + 1:]:
            next_line = next_line.strip()
            if next_line:
                return next_line
    return ""


def _normalize_month_date(value):
    if not value:
        return ""
    month_names = {
        "jan": "01", "january": "01",
        "feb": "02", "february": "02",
        "mar": "03", "march": "03",
        "apr": "04", "april": "04",
        "may": "05",
        "jun": "06", "june": "06",
        "jul": "07", "july": "07",
        "aug": "08", "august": "08",
        "sep": "09", "sept": "09", "september": "09",
        "oct": "10", "october": "10",
        "nov": "11", "november": "11",
        "dec": "12", "december": "12",
    }
    value = value.strip()
    numeric = re.search(r"\b(0?[1-9]|1[0-2])\s*[/.-]\s*((?:19|20)\d{2})\b", value)
    if numeric:
        return f"{numeric.group(2)}-{numeric.group(1).zfill(2)}"
    reverse_numeric = re.search(r"\b((?:19|20)\d{2})\s*[/.-]\s*(0?[1-9]|1[0-2])\b", value)
    if reverse_numeric:
        return f"{reverse_numeric.group(1)}-{reverse_numeric.group(2).zfill(2)}"
    month_pattern = "|".join(month_names)
    named_date = re.search(
        rf"\b({month_pattern})\s+\d{{1,2}}(?:st|nd|rd|th)?[,]?\s+((?:19|20)\d{{2}})\b"
        rf"|\b({month_pattern})\s+((?:19|20)\d{{2}})\b"
        rf"|\b\d{{1,2}}(?:st|nd|rd|th)?\s+({month_pattern})[,]?\s+((?:19|20)\d{{2}})\b",
        value,
        re.IGNORECASE,
    )
    if not named_date:
        return ""
    month = next((part for part in (named_date.group(1), named_date.group(3), named_date.group(5)) if part), "")
    year = next((part for part in (named_date.group(2), named_date.group(4), named_date.group(6)) if part), "")
    return f"{year}-{month_names[month.casefold()]}" if month and year else ""


def _first_title_candidate(lines):
    for line in lines[:12]:
        candidate = line.strip(" \t:;.-")
        if not candidate or len(candidate) > 120:
            continue
        if re.search(r"\b(certificate|certification|award|achievement|completion)\b", candidate, re.IGNORECASE):
            return candidate
    return ""


def _extract_certification(lines, text):
    title = _labelled_value(
        lines,
        r"certificate\s+(?:name|title)|certification\s+(?:name|title)|course\s+(?:name|title)|title",
    ) or _first_title_candidate(lines)
    issuer = _labelled_value(
        lines,
        r"issuing\s+organization|issuing\s+authority|issued\s+by|awarded\s+by|provided\s+by|issuer|organization|organiser|organizer",
    )
    date_issued = _labelled_value(
        lines,
        r"date\s+issued|issue\s+date|issued\s+on|date\s+completed|completion\s+date|completed\s+on",
    )
    expiry_date = _labelled_value(
        lines,
        r"expiry\s+date|expiration\s+date|expires\s+on|valid\s+until",
    )
    credential_id = _labelled_value(
        lines,
        r"credential\s+id|certificate\s+id|certification\s+id|credential\s+number|certificate\s+number",
    )
    credential_url = _labelled_value(
        lines,
        r"credential\s+url|verification\s+url|verify\s+at|verification\s+link",
    )
    if not credential_url:
        url_match = re.search(r"https?://[^\s<>]+", text, re.IGNORECASE)
        credential_url = url_match.group(0).rstrip(".,;") if url_match else ""

    return {
        "title": title,
        "issuing_organization": issuer,
        "date_issued": _normalize_month_date(date_issued),
        "expiry_date": _normalize_month_date(expiry_date),
        "credential_id": credential_id,
        "credential_url": credential_url,
    }


def _extract_achievement(lines):
    title = _labelled_value(
        lines,
        r"achievement(?:\s+title)?|award(?:\s+title)?|event(?:\s+name)?|recognition(?:\s+title)?|title",
    ) or _first_title_candidate(lines)
    issuer = _labelled_value(
        lines,
        r"issuing\s+organization|organising\s+body|organizing\s+body|event\s+organizer|organiser|organizer|awarded\s+by|presented\s+by",
    )
    date_received = _labelled_value(
        lines,
        r"date\s+received|date\s+awarded|awarded\s+on|received\s+on|date",
    )
    details = _labelled_value(lines, r"description|achievement\s+details|details|citation")
    return {
        "title": title,
        "issuing_organization": issuer,
        "date_received": _normalize_month_date(date_received),
        "details": details,
    }


def extract_certificate_information(file_bytes, content_type, category):
    if len(file_bytes) > MAX_DOCUMENT_BYTES:
        raise ValueError("Document must be no larger than 8 MB.")
    if category not in ("certification", "achievement"):
        raise ValueError("Choose a supported document category.")
    if content_type not in ("application/pdf", "image/jpeg", "image/png"):
        raise ValueError("Upload a PDF, JPEG, or PNG document.")

    text = _extract_document_text(file_bytes, content_type)
    if not text.strip():
        raise ValueError("No readable text was found. Upload a clearer document.")
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    if category == "certification":
        extracted = _extract_certification(lines, text)
    else:
        extracted = _extract_achievement(lines)
    return extracted
