import base64
import binascii
from io import BytesIO
import re
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import HRFlowable, Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.schemas.resume_builder import (
    ResumeBuilderAchievement,
    ResumeBuilderCertification,
    ResumeBuilderContent,
    ResumeBuilderEducation,
    ResumeBuilderExperience,
    ResumeBuilderProject,
)


def _paragraph_text(value):
    return escape(str(value)).replace("\n", "<br/>")


def _format_resume_date(value):
    date = str(value or "").strip()
    year_first = re.fullmatch(r"((?:19|20)\d{2})-(0?[1-9]|1[0-2])(?:-\d{1,2})?", date)
    if year_first:
        return f"{int(year_first.group(2)):02d}/{year_first.group(1)}"
    month_first = re.fullmatch(r"(0?[1-9]|1[0-2])/((?:19|20)\d{2})", date)
    if month_first:
        return f"{int(month_first.group(1)):02d}/{month_first.group(2)}"
    named_date = re.fullmatch(r"([A-Za-z]+)\s+((?:19|20)\d{2})", date)
    if named_date:
        month_numbers = {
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
        month = month_numbers.get(named_date.group(1).lower())
        if month:
            return f"{month}/{named_date.group(2)}"
    return date


def generate_built_resume(content):
    template = getattr(content, "template", "classic")
    color_theme = getattr(content, "color_theme", "blue")
    template_styles = {
        "classic": {
            "alignment": 1,
            "font_size": 22,
            "body_size": 9.5,
            "margin": 20,
            "top_margin": 18,
        },
        "modern": {
            "alignment": 0,
            "font_size": 22,
            "body_size": 9.5,
            "margin": 18,
            "top_margin": 16,
        },
        "compact": {
            "alignment": 0,
            "font_size": 19,
            "body_size": 9,
            "margin": 16,
            "top_margin": 14,
        },
    }
    if template not in template_styles:
        raise ValueError("Choose a supported resume template.")
    color_palettes = {
        "blue": {
            "primary_color": "#1f5f8b",
            "name_color": "#173a60",
            "contact_color": "#526b81",
            "heading_color": "#1f5f8b",
            "body_color": "#000000",
            "detail_color": "#34495e",
            "rule_color": "#9db2d0",
        },
        "green": {
            "primary_color": "#39744f",
            "name_color": "#24583a",
            "contact_color": "#557765",
            "heading_color": "#1d6848",
            "body_color": "#315343",
            "detail_color": "#557765",
            "rule_color": "#9dc3ad",
        },
        "rose": {
            "primary_color": "#a75372",
            "name_color": "#74384d",
            "contact_color": "#806976",
            "heading_color": "#87445c",
            "body_color": "#503d46",
            "detail_color": "#806976",
            "rule_color": "#dec3cd",
        },
        "purple": {
            "primary_color": "#5035a4",
            "name_color": "#372477",
            "contact_color": "#70678d",
            "heading_color": "#49359a",
            "body_color": "#41395c",
            "detail_color": "#70678d",
            "rule_color": "#c8c0e2",
        },
    }
    if color_theme not in color_palettes:
        raise ValueError("Choose a supported resume color palette.")
    style = template_styles[template]
    palette = color_palettes[color_theme]
    name_color = "#ffffff" if template == "modern" else palette["name_color"]
    contact_color = "#dce8f5" if template == "modern" else palette["contact_color"]
    left_margin = right_margin = style["margin"] * mm
    top_margin = bottom_margin = style["top_margin"] * mm
    buffer = BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=right_margin,
        leftMargin=left_margin,
        topMargin=top_margin,
        bottomMargin=bottom_margin,
    )
    base_styles = getSampleStyleSheet()
    name_style = ParagraphStyle(
        "ResumeName",
        parent=base_styles["Title"],
        textColor=colors.HexColor(name_color),
        fontSize=style["font_size"],
        leading=style["font_size"] + 4,
        alignment=style["alignment"],
        spaceAfter=8,
    )
    contact_style = ParagraphStyle(
        "ResumeContact",
        parent=base_styles["BodyText"],
        textColor=colors.HexColor(contact_color),
        fontSize=9,
        leading=13,
        alignment=style["alignment"],
        spaceAfter=0 if template == "modern" else 12,
    )
    heading_style = ParagraphStyle(
        "ResumeSection",
        parent=base_styles["Heading2"],
        textColor=colors.HexColor(palette["heading_color"]),
        fontSize=9.5 if template == "compact" else 11,
        leading=12 if template == "compact" else 14,
        leftIndent=7 if template == "modern" else 0,
        spaceBefore=7 if template == "compact" else 10,
        spaceAfter=3 if template == "compact" else 5,
    )
    body_style = ParagraphStyle(
        "ResumeBody",
        parent=base_styles["BodyText"],
        textColor=colors.HexColor(palette["body_color"]),
        fontSize=style["body_size"],
        leading=style["body_size"] + 3.5,
        spaceAfter=3,
    )
    detail_style = ParagraphStyle(
        "ResumeDetails",
        parent=body_style,
        leftIndent=10,
        textColor=colors.HexColor(palette["detail_color"]),
        spaceAfter=4 if template == "compact" else 6,
    )

    full_name = Paragraph(_paragraph_text(content.full_name or "Resume"), name_style)
    contact = [
        content.email,
        content.phone,
        content.location,
        content.linkedin_url,
        content.github_url,
        content.portfolio_url,
    ]
    contact_line = " | ".join(escape(value) for value in contact if value)
    photo_data = getattr(content, "photo", "")
    photo_image = None
    if photo_data:
        prefix, separator, encoded_image = photo_data.partition(",")
        image_signatures = {
            "data:image/jpeg;base64": b"\xff\xd8\xff",
            "data:image/png;base64": b"\x89PNG\r\n\x1a\n",
        }
        signature = image_signatures.get(prefix)
        if not signature or not separator:
            raise ValueError("Resume photo must be a PNG or JPEG image.")
        try:
            image_bytes = base64.b64decode(encoded_image, validate=True)
        except (binascii.Error, ValueError) as error:
            raise ValueError("Resume photo data is invalid.") from error
        if len(image_bytes) > 512 * 1024 or not image_bytes.startswith(signature):
            raise ValueError("Resume photo must be a PNG or JPEG image no larger than 512 KB.")
        try:
            image_reader = ImageReader(BytesIO(image_bytes))
            image_width, image_height = image_reader.getSize()
        except (OSError, ValueError) as error:
            raise ValueError("Resume photo could not be decoded.") from error
        if image_width * image_height > 12_000_000:
            raise ValueError("Resume photo dimensions are too large.")
        photo_image = Image(BytesIO(image_bytes), width=26 * mm, height=32 * mm, kind="proportional")
        photo_image.hAlign = "RIGHT"

    def create_photo_header(background_color=None):
        header_rows = [[full_name, photo_image]]
        if contact_line:
            header_rows.append([Paragraph(contact_line, contact_style), ""])
        header_width = A4[0] - left_margin - right_margin
        header = Table(
            header_rows,
            colWidths=[header_width - 30 * mm, 30 * mm],
        )
        header_commands = [
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, 0), 12 if background_color else 0),
            ("BOTTOMPADDING", (0, 0), (-1, 0), 4 if background_color and contact_line else 12 if background_color else 0),
        ]
        if contact_line:
            header_commands.extend([
                ("SPAN", (0, 1), (1, 1)),
                ("TOPPADDING", (0, 1), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 1), (-1, -1), 12 if background_color else 10),
            ])
        if background_color:
            header_commands.append(("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(background_color)))
        header.setStyle(TableStyle(header_commands))
        return header

    if template == "modern":
        if photo_image:
            header = create_photo_header(palette["primary_color"])
        else:
            header_rows = [[full_name]]
            if contact_line:
                header_rows.append([Paragraph(contact_line, contact_style)])
            header = Table(header_rows, colWidths=[A4[0] - left_margin - right_margin])
            header_commands = [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(palette["primary_color"])),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, 0), 12),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 4 if contact_line else 12),
            ]
            if contact_line:
                header_commands.extend([
                    ("TOPPADDING", (0, 1), (-1, -1), 0),
                    ("BOTTOMPADDING", (0, 1), (-1, -1), 12),
                ])
            header.setStyle(TableStyle(header_commands))
        elements = [header, Spacer(1, 3)]
    else:
        if photo_image:
            elements = [create_photo_header()]
        else:
            elements = [full_name]
            if contact_line:
                elements.append(Paragraph(contact_line, contact_style))

    def append_section_heading(heading):
        elements.append(Paragraph(heading, heading_style))
        if template == "classic":
            elements.append(HRFlowable(
                width="100%",
                thickness=0.5,
                color=colors.HexColor(palette["rule_color"]),
                spaceBefore=0,
                spaceAfter=4,
            ))
        elif template == "modern":
            elements.append(HRFlowable(
                width="100%",
                thickness=0.6,
                color=colors.HexColor(palette["rule_color"]),
                spaceBefore=0,
                spaceAfter=4,
            ))
        elif template == "compact":
            elements.append(HRFlowable(
                width="100%",
                thickness=0.35,
                color=colors.HexColor(palette["rule_color"]),
                spaceBefore=0,
                spaceAfter=3,
            ))

    if content.summary.strip():
        append_section_heading("PROFESSIONAL SUMMARY")
        elements.append(Paragraph(_paragraph_text(content.summary), body_style))

    for heading, items, title_fields, organization_field in (
        ("EXPERIENCE", content.experience, ("position",), "company"),
        ("EDUCATION", content.education, ("degree", "field"), "institution"),
        ("PROJECTS", content.projects, ("name",), "link"),
    ):
        visible_items = [
            item for item in items
            if any(
                isinstance(value, str) and value.strip()
                for key, value in item.dict().items()
                if key not in ("experience_type", "document_name")
            )
        ]
        if not visible_items:
            continue
        append_section_heading(heading)
        for item in visible_items:
            title = " — ".join(
                getattr(item, field).strip()
                for field in title_fields
                if getattr(item, field).strip()
            )
            organization = getattr(item, organization_field).strip()
            start_date = _format_resume_date(getattr(item, "start_date", ""))
            is_current = (
                getattr(item, "currently_working", False)
                or getattr(item, "currently_studying", False)
            )
            end_date = "Present" if is_current else _format_resume_date(getattr(item, "end_date", ""))
            metadata_parts = [organization]
            if getattr(item, "experience_type", "work") == "internship":
                metadata_parts.append("Internship")
            date_range = " – ".join(part for part in (start_date, end_date) if part)
            if date_range:
                metadata_parts.append(date_range)
            metadata = " | ".join(part for part in metadata_parts if part)
            if title:
                elements.append(Paragraph(f"<b>{_paragraph_text(title)}</b>", body_style))
            if metadata:
                elements.append(Paragraph(_paragraph_text(metadata), body_style))
            details = getattr(item, "details", "").strip()
            if details:
                for detail_line in details.splitlines():
                    detail_line = detail_line.strip()
                    if not detail_line:
                        continue
                    bullet = re.match(r"^(?:[-*•▪]|\d+[.)])\s*(.+)$", detail_line)
                    if bullet:
                        elements.append(Paragraph(
                            _paragraph_text(bullet.group(1)),
                            detail_style,
                            bulletText="•",
                        ))
                    else:
                        elements.append(Paragraph(_paragraph_text(detail_line), detail_style))
            elements.append(Spacer(1, 3))

    for heading, values in (("SKILLS", content.skills), ("HACKATHONS", content.hackathons)):
        clean_values = [value.strip() for value in values if value.strip()]
        if clean_values:
            append_section_heading(heading)
            elements.append(Paragraph(_paragraph_text(" • ".join(clean_values)), body_style))

    visible_certifications = [
        item for item in content.certifications
        if any(
            isinstance(value, str) and value.strip()
            for key, value in item.dict().items()
            if key not in ("document_id", "document_name")
        )
    ]
    if visible_certifications:
        append_section_heading("CERTIFICATIONS")
        for item in visible_certifications:
            if item.title.strip():
                elements.append(Paragraph(f"<b>{_paragraph_text(item.title)}</b>", body_style))
            if item.issuing_organization.strip():
                elements.append(Paragraph(_paragraph_text(item.issuing_organization), body_style))
            issued = _format_resume_date(item.date_issued)
            expiry = _format_resume_date(item.expiry_date)
            dates = " | ".join(
                part for part in (
                    f"Issued: {issued}" if issued else "",
                    f"Expires: {expiry}" if expiry else "",
                ) if part
            )
            if dates:
                elements.append(Paragraph(_paragraph_text(dates), body_style))
            if item.credential_id.strip():
                elements.append(Paragraph(
                    _paragraph_text(f"Credential ID: {item.credential_id}"),
                    detail_style,
                ))
            if item.credential_url.strip():
                elements.append(Paragraph(_paragraph_text(item.credential_url), detail_style))
            elements.append(Spacer(1, 3))

    visible_achievements = [
        item for item in content.achievements
        if any(
            isinstance(value, str) and value.strip()
            for key, value in item.dict().items()
            if key not in ("document_id", "document_name")
        )
    ]
    if visible_achievements:
        append_section_heading("ACHIEVEMENTS")
        for item in visible_achievements:
            if item.title.strip():
                elements.append(Paragraph(f"<b>{_paragraph_text(item.title)}</b>", body_style))
            metadata = [
                item.issuing_organization.strip(),
                _format_resume_date(item.date_received),
            ]
            metadata = " | ".join(part for part in metadata if part)
            if metadata:
                elements.append(Paragraph(_paragraph_text(metadata), body_style))
            if item.details.strip():
                elements.append(Paragraph(_paragraph_text(item.details), detail_style))
            elements.append(Spacer(1, 3))

    document.build(elements)
    buffer.seek(0)
    return buffer


def _optimized_section_name(value: str) -> str:
    normalized = re.sub(r"[^a-z]+", " ", value.casefold()).strip()
    aliases = {
        "summary": "summary",
        "professional summary": "summary",
        "profile": "summary",
        "objective": "summary",
        "career objective": "summary",
        "education": "education",
        "academic background": "education",
        "experience": "experience",
        "work experience": "experience",
        "employment": "experience",
        "work experience": "experience",
        "leadership experience": "experience",
        "leadership": "experience",
        "projects": "projects",
        "project experience": "projects",
        "skills": "skills",
        "technical skills": "skills",
        "competencies": "skills",
        "certifications": "certifications",
        "certificates": "certifications",
        "achievements": "achievements",
        "achievements and accomplishments": "achievements",
        "accomplishments": "achievements",
        "hackathons": "hackathons",
    }
    return aliases.get(normalized, "")


def extract_optimized_resume_name(content: str) -> str:
    ignored_headings = {
        "resume",
        "curriculum vitae",
        "cv",
        "professional profile",
        "objective",
        "summary",
    }
    for line in content.splitlines()[:12]:
        candidate = re.sub(r"\s+", " ", line.strip())
        candidate = re.sub(
            r"^(?:full\s+name|name)\s*:\s*",
            "",
            candidate,
            flags=re.IGNORECASE,
        )
        candidate = re.sub(r"\s+(?:[-|])\s+.*$", "", candidate).strip()
        lowered = candidate.casefold()
        if (
            not candidate
            or lowered in ignored_headings
            or re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", candidate)
            or re.search(r"https?://|www\.", candidate, re.IGNORECASE)
            or re.search(r"\d", candidate)
            or len(candidate.split()) < 2
            or len(candidate.split()) > 6
            or not re.fullmatch(r"[A-Za-z][A-Za-z' .-]*", candidate)
        ):
            continue
        return candidate
    return "Resume"


def _optimized_text_chunks(value: str, limit: int = 4500) -> list[str]:
    value = value.strip()
    if not value:
        return []
    chunks = []
    while value:
        if len(value) <= limit:
            chunks.append(value)
            break
        split_at = value.rfind("\n", 0, limit)
        if split_at < limit // 2:
            split_at = value.rfind(" ", 0, limit)
        if split_at < limit // 2:
            split_at = limit
        chunks.append(value[:split_at].strip())
        value = value[split_at:].strip()
    return chunks


def _optimized_detail_text(value: str, bulletize: bool = True) -> str:
    lines = [line.strip() for line in value.splitlines() if line.strip()]
    entries = []
    for line in lines:
        clean_line = re.sub(r"^(?:[-*•▪]|\d+[.)])\s*", "", line).strip()
        if not clean_line:
            continue
        sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", clean_line)
        entries.extend(sentence.strip() for sentence in sentences if sentence.strip())
    return "\n".join(
        f"• {entry}" if bulletize else entry
        for entry in entries
    )


def _optimized_entry_lines(value: str) -> list[tuple[str, str]]:
    entries = []
    header = ""
    details = []
    for line in value.splitlines():
        line = line.strip()
        if not line:
            continue
        if re.match(r"^(?:[-*•▪]|\d+[.)])\s+", line):
            details.append(line)
        else:
            if header or details:
                entries.append((header, "\n".join(details)))
            header = line
            details = []
    if header or details:
        entries.append((header, "\n".join(details)))
    return entries


def _optimized_header_fields(header: str, item_type):
    date_match = re.search(
        r"(?i)(("
        r"(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|"
        r"Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|"
        r"Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?"
        r"|\d{1,2}/\d{4}|\d{4}"
        r")\s*(?:-|–|—)\s*(?:Present|("
        r"(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|"
        r"Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|"
        r"Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?"
        r"|\d{1,2}/\d{4}|\d{4}"
        r")))",
        header,
    )
    date_range = date_match.group(1).strip() if date_match else ""
    clean_header = header[:date_match.start()].strip(" |–—-") if date_match else header
    parts = [
        part.strip()
        for part in re.split(r"\s*[|]\s*", clean_header)
        if part.strip()
    ]

    if item_type is ResumeBuilderExperience:
        return {
            "position": parts[0][:200] if parts else "",
            "company": parts[1][:200] if len(parts) > 1 else "",
            "location": parts[2][:200] if len(parts) > 2 else "",
            "start_date": date_range.split("-", 1)[0].strip()[:50] if date_range else "",
            "end_date": date_range.split("-", 1)[1].strip()[:50] if date_range else "",
        }
    if item_type is ResumeBuilderEducation:
        return {
            "degree": parts[0][:200] if parts else "",
            "institution": parts[1][:200] if len(parts) > 1 else "",
            "location": parts[2][:200] if len(parts) > 2 else "",
            "start_date": date_range.split("-", 1)[0].strip()[:50] if date_range else "",
            "end_date": date_range.split("-", 1)[1].strip()[:50] if date_range else "",
        }
    if item_type is ResumeBuilderProject:
        return {
            "name": parts[0][:200] if parts else "",
            "link": next(
                (
                    part
                    for part in parts[1:]
                    if re.match(r"https?://", part, re.IGNORECASE)
                ),
                "",
            )[:500],
        }
    return {}


def _optimized_resume_content(content: str) -> ResumeBuilderContent:
    lines = [line.strip() for line in content.splitlines()]
    non_empty = [line for line in lines if line]
    if not non_empty:
        raise ValueError("Resume content cannot be empty.")

    full_name = extract_optimized_resume_name(content)
    sections = {}
    current_section = "contact"
    for line in non_empty[1:]:
        section = _optimized_section_name(line)
        if section:
            current_section = section
            sections.setdefault(section, [])
        else:
            sections.setdefault(current_section, []).append(line)

    contact_lines = sections.get("contact", [])
    email = ""
    phone = ""
    linkedin_url = ""
    github_url = ""
    portfolio_url = ""
    location_parts = []
    for line in contact_lines:
        email_match = re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", line)
        phone_match = re.search(r"(?:\+?\d[\d\s\-]{7,}\d)", line)
        url_matches = re.findall(r"https?://[^\s|]+", line)
        if email_match:
            email = email_match.group(0)
        if phone_match:
            phone = phone_match.group(0)
        for url in url_matches:
            url_lower = url.lower()
            if "linkedin.com" in url_lower:
                linkedin_url = url
            elif "github.com" in url_lower:
                github_url = url
            else:
                portfolio_url = url
        if not email_match and not phone_match and not url_matches:
            location_parts.append(line)

    def section_text(section: str) -> str:
        return "\n".join(sections.get(section, [])).strip()

    def detail_items(section: str, item_type):
        items = []
        for header, detail_lines in _optimized_entry_lines(section_text(section)):
            fields = _optimized_header_fields(header, item_type)
            details = _optimized_detail_text(
                detail_lines,
                bulletize=item_type is not ResumeBuilderEducation,
            )
            if fields or details:
                detail_chunks = _optimized_text_chunks(details, 5000) or [""]
                for detail_chunk in detail_chunks:
                    items.append(item_type(**fields, details=detail_chunk))
        return items

    skills = []
    for line in sections.get("skills", []):
        cleaned = re.sub(r"^(?:[-*•▪]|\d+[.)])\s*", "", line)
        skills.extend(
            skill.strip()
            for skill in re.split(r"\s*[,;|•]\s*", cleaned)
            if skill.strip()
        )

    return ResumeBuilderContent(
        full_name=full_name[:200],
        email=email[:200],
        phone=phone[:50],
        location=" | ".join(location_parts)[:200],
        linkedin_url=linkedin_url[:500],
        github_url=github_url[:500],
        portfolio_url=portfolio_url[:500],
        summary=section_text("summary")[:5000],
        template="classic",
        color_theme="blue",
        experience=detail_items("experience", ResumeBuilderExperience),
        education=detail_items("education", ResumeBuilderEducation),
        projects=detail_items("projects", ResumeBuilderProject),
        skills=skills,
        certifications=[
            ResumeBuilderCertification(title=line.strip()[:250])
            for line in sections.get("certifications", [])
            if line.strip()
        ],
        hackathons=[
            line.strip()
            for line in sections.get("hackathons", [])
            if line.strip()
        ],
        achievements=[
            ResumeBuilderAchievement(title=line.strip()[:250])
            for line in sections.get("achievements", [])
            if line.strip()
        ],
    )


def generate_optimized_resume_pdf(content: str):
    lines = [line.strip() for line in content.splitlines()]
    non_empty = [line for line in lines if line]
    if not non_empty:
        raise ValueError("Resume content cannot be empty.")

    full_name = extract_optimized_resume_name(content)
    name_line_index = next(
        (
            index
            for index, line in enumerate(lines)
            if line == full_name
        ),
        None,
    )

    buffer = BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=20 * mm,
        leftMargin=20 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )
    base_styles = getSampleStyleSheet()
    name_style = ParagraphStyle(
        "OriginalResumeName",
        parent=base_styles["Title"],
        textColor=colors.HexColor("#173a60"),
        fontSize=22,
        leading=26,
        alignment=1,
        spaceAfter=8,
    )
    contact_style = ParagraphStyle(
        "OriginalResumeContact",
        parent=base_styles["BodyText"],
        textColor=colors.HexColor("#526b81"),
        fontSize=9,
        leading=13,
        alignment=1,
        spaceAfter=12,
    )
    heading_style = ParagraphStyle(
        "OriginalResumeSection",
        parent=base_styles["Heading2"],
        textColor=colors.HexColor("#1f5f8b"),
        fontSize=11,
        leading=14,
        spaceBefore=10,
        spaceAfter=5,
    )
    body_style = ParagraphStyle(
        "OriginalResumeBody",
        parent=base_styles["BodyText"],
        textColor=colors.HexColor("#000000"),
        fontSize=9.5,
        leading=13,
        spaceAfter=4,
    )
    bullet_style = ParagraphStyle(
        "OriginalResumeBullet",
        parent=body_style,
        leftIndent=12,
        firstLineIndent=-8,
        spaceAfter=2,
    )

    elements = [Paragraph(_paragraph_text(full_name), name_style)]
    for index, line in enumerate(lines):
        if not line:
            continue
        if index == name_line_index:
            continue

        section_name = _optimized_section_name(line)
        if section_name:
            elements.append(Paragraph(_paragraph_text(line), heading_style))
            elements.append(HRFlowable(
                width="100%",
                thickness=0.5,
                color=colors.HexColor("#9db2d0"),
                spaceBefore=0,
                spaceAfter=4,
            ))
            continue

        is_contact = bool(
            re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", line)
            or re.search(r"(?:\+?\d[\d\s\-]{7,}\d)", line)
            or re.search(r"https?://|www\.", line, re.IGNORECASE)
        )
        if is_contact:
            elements.append(Paragraph(_paragraph_text(line), contact_style))
            continue

        bullet = re.match(r"^(?:[-*•▪]|\d+[.)])\s*(.+)$", line)
        if bullet:
            elements.append(Paragraph(
                _paragraph_text(bullet.group(1)),
                bullet_style,
                bulletText="•",
            ))
        else:
            elements.append(Paragraph(_paragraph_text(line), body_style))

    document.build(elements)
    buffer.seek(0)
    return buffer
