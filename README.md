# AI-CROS career analytics

The admin dashboard includes date-filtered career analytics from the existing MySQL records. It uses saved resume evaluations and skills, job requirements and applications, industry sectors, career portfolio readiness scores, and completed simulation attempts. The API does not create analytics tables or return student-level personal information.

## Readiness and metric definitions

Career readiness uses the score already stored on career portfolios. The existing readiness formula is **15% resume quality + 10% ATS compatibility + 25% job skill match + 50% simulation score**. For the dashboard distribution, scores of 80-100 are Highly Ready, 60-79 are Moderately Ready, and below 60 are Needs Improvement. Readiness includes only students with a saved portfolio score in the selected date range; daily trends use the latest score per student per day.

Active students are distinct students with a resume upload or completed evaluation, job application, or completed simulation during the selected period. The schema has no last-login or active-status field, so this is a recorded-activity measure, not a login measure. ATS, resume-quality, and completed-simulation KPIs use the selected period; registered-student and industry-user cards show current account totals.

Skill gaps compare each applicant's latest successfully parsed resume skills with structured requirements for the job they applied to. Industry demand counts structured job skill requirements on postings published in the selected period. Because job skill records have no technical/soft category field, skill types use a documented common soft-skill list and classify other requirement names as technical. Industry opportunity categories use the stored company industry sector. Qualifications, explicit simulation categories, and simulation start timestamps are not stored; simulation performance is grouped by task level and participation trends use completed attempts.

## Admin access and exports

The analytics API is available at `GET /admin/analytics` and its PDF/Excel export at `GET /admin/analytics/export`. Both require the bearer token returned by admin login. Tokens expire after eight hours. Set `AICROS_ADMIN_TOKEN_SECRET` to a private random value of at least 32 bytes in the backend environment for stable signing across restarts and multiple workers. For example, generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"` and store it outside source control. If unset, a random per-process key is used and existing tokens become invalid after a restart.

The analytics endpoints use existing tables and do not require a separate migration. The backend requirements include `openpyxl` for workbook exports and `reportlab` for PDF exports.

## FK career planning

Students can save their programme, year and semester, expected internship date, one target career opportunity, and multiple target companies from the Career Plan page. Recommendations are derived from course mappings for the selected programme; students can save one recommended opportunity as their target. The supported programmes are Software Engineering, Computer Systems & Networking, Cyber Security, and Multimedia Software, each with Honours. The page shows the usual internship timing as guidance; students should enter the date for their own cohort.

Administrators can add, edit, and remove FK curriculum courses, career opportunities, and target companies from **FK Career Catalogue**. Linking courses to a career opportunity makes it eligible for programme-based student recommendations, with related courses shown for context. This catalogue is separate from the existing online upskilling-course list. The corresponding records are stored in `fk_courses`, `career_roles`, `target_companies`, and student career-plan tables, which are created by SQLAlchemy at backend startup.

The public catalogue and student plan endpoints are under `/career-planning/catalogue` and `/career-planning/student/{student_id}`. Catalogue write endpoints use the same admin bearer token as analytics and are under `/career-planning/admin/`.

The **Internship posters** section in FK Career Catalogue accepts PNG, JPEG, or WebP posters up to 5 MB. Admin uploads are stored under `backend/app/uploads/internship-posters/` and displayed on student dashboards. Poster management endpoints are under `/internship-posters/admin` and require the admin bearer token.

## Resume Builder certificate OCR

Certificate and achievement documents are processed locally by Tesseract OCR; uploaded scans are not sent to an external AI service. Install the backend Python dependencies with `pip install -r backend/requirements.txt`, then install the Tesseract executable:

- Windows: install Tesseract OCR (for example, the UB Mannheim Windows build) and ensure `tesseract.exe` is on `PATH`.
- macOS: install with `brew install tesseract`.
- Debian/Ubuntu: install with `sudo apt install tesseract-ocr`.

If Tesseract is not on `PATH`, set `TESSERACT_CMD` to its executable path before starting the backend. The backend creates the `resume_builder_documents` table at startup and keeps uploaded certificate files under `backend/app/uploads/resume-builder/`.

## Resume evaluation decision support

Resume evaluation details are stored directly in `resumes`; the former
`resume_evaluations` table is merged by
`backend/migrations/20261221_merge_resume_evaluations.sql`.

Resume uploads use NLP to extract skills and evidence-backed feedback from the
actual resume text. Resume quality and ATS scores are calculated separately by
the deterministic DSS criteria in `backend/app/services/resume/resume_dss.py`.
AI-generated claims are discarded unless their evidence quote appears verbatim
in the uploaded resume.

## Demo database data

Application data is stored in the unified `applications` table. Internal AI-CROS
applications use `application_type='internal'`; externally tracked applications
use `application_type='external'`. Deployments with the former
`job_applications` and `external_applications` tables should run
`backend/migrations/20261221_unified_applications.sql` once.

Run `python backend/seed_demo_data.py` from the repository root to add linked demonstration records across every database table. The script preserves existing non-demo accounts and resets only records with the `demo.*` account emails.

Demo login password: `Demo123!`

- Student accounts: `demo.aina@umpsa.edu.my`, `demo.daniel@umpsa.edu.my`, `demo.nurin@umpsa.edu.my`, `demo.amirul@umpsa.edu.my`, and `demo.sara@umpsa.edu.my`
- Industry accounts: `demo.petronas@aicros.local`, `demo.techmahindra@aicros.local`, and `demo.airasia@aicros.local`
- Admin account: `demo.admin@aicros.local`