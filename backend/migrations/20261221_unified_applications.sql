-- Combine internal and external applications into one applications table.
-- Run once after backing up the AICROS database.

SET @db = DATABASE();

CREATE TABLE IF NOT EXISTS applications (
    application_id BIGINT NOT NULL AUTO_INCREMENT,
    legacy_application_id BIGINT NULL,
    student_id BIGINT NOT NULL,
    application_type VARCHAR(20) NOT NULL,
    source VARCHAR(30) NOT NULL,
    resume_id BIGINT NULL,
    job_id BIGINT NULL,
    portfolio_id BIGINT NULL,
    company_name VARCHAR(200) NULL,
    role_title VARCHAR(200) NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'saved',
    application_date DATE NULL,
    interview_date DATE NULL,
    offer_date DATE NULL,
    url TEXT NULL,
    applied_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (application_id),
    UNIQUE KEY uq_application_legacy (application_type, legacy_application_id),
    KEY idx_applications_student (student_id),
    KEY idx_applications_job (job_id),
    CONSTRAINT fk_applications_student FOREIGN KEY (student_id) REFERENCES students(student_id),
    CONSTRAINT fk_applications_resume FOREIGN KEY (resume_id) REFERENCES resumes(resume_id),
    CONSTRAINT fk_applications_job FOREIGN KEY (job_id) REFERENCES jobs(job_id)
) ENGINE=InnoDB;

-- Existing installations may already have the unified table without legacy_application_id.
ALTER TABLE applications
    ADD COLUMN IF NOT EXISTS legacy_application_id BIGINT NULL AFTER application_id;
ALTER TABLE applications
    ADD UNIQUE INDEX IF NOT EXISTS uq_application_legacy (application_type, legacy_application_id);

INSERT INTO applications (
    legacy_application_id, student_id, application_type, source, resume_id, job_id,
    portfolio_id, company_name, role_title, status, application_date, applied_at
)
SELECT
    ja.application_id, ja.student_id, 'internal', 'AI-CROS', ja.resume_id, ja.job_id,
    ja.portfolio_id, NULL, NULL,
    CASE
        WHEN LOWER(ja.application_status) IN ('pending', 'applied') THEN 'applied'
        ELSE LOWER(ja.application_status)
    END,
    DATE(ja.applied_at), ja.applied_at
FROM job_applications ja
WHERE NOT EXISTS (
    SELECT 1 FROM applications a
    WHERE a.application_type = 'internal'
      AND a.legacy_application_id = ja.application_id
);

INSERT INTO applications (
    legacy_application_id, student_id, application_type, source, resume_id, job_id,
    portfolio_id, company_name, role_title, status, application_date,
    interview_date, offer_date, url, applied_at
)
SELECT
    ea.application_id, ea.student_id, 'external', ea.source, NULL, NULL,
    NULL, ea.company_name, ea.role_title, ea.status, ea.application_date,
    ea.interview_date, ea.offer_date, ea.url,
    CASE WHEN ea.application_date IS NULL THEN NULL ELSE TIMESTAMP(ea.application_date) END
FROM external_applications ea
WHERE NOT EXISTS (
    SELECT 1 FROM applications a
    WHERE a.application_type = 'external'
      AND a.legacy_application_id = ea.application_id
);

DROP TABLE IF EXISTS external_applications;
DROP TABLE IF EXISTS job_applications;
