-- Run once against the existing AICROS MySQL database.
ALTER TABLE students ADD COLUMN level VARCHAR(20) NULL;
ALTER TABLE students ADD COLUMN year_of_study INTEGER NULL;
ALTER TABLE students ADD COLUMN internship_sem BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE students ADD COLUMN interests JSON NULL;
ALTER TABLE students ADD COLUMN skills JSON NULL;
ALTER TABLE students ADD COLUMN projects JSON NULL;
ALTER TABLE students ADD COLUMN certificates JSON NULL;
ALTER TABLE students ADD COLUMN activities JSON NULL;

CREATE TABLE IF NOT EXISTS career_paths (
  career_path_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL UNIQUE,
  description TEXT NULL,
  typical_roles JSON NOT NULL,
  core_skills JSON NOT NULL,
  tools JSON NOT NULL,
  certifications JSON NOT NULL,
  salary_min DOUBLE NULL,
  salary_max DOUBLE NULL,
  salary_source VARCHAR(255) NULL,
  salary_last_updated DATE NULL,
  source_url VARCHAR(500) NULL
);

CREATE TABLE IF NOT EXISTS programme_career_mappings (
  mapping_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  programme VARCHAR(150) NOT NULL,
  career_path_id BIGINT NOT NULL,
  weight DOUBLE NOT NULL DEFAULT 1,
  FOREIGN KEY (career_path_id) REFERENCES career_paths(career_path_id)
);

CREATE TABLE IF NOT EXISTS student_career_targets (
  student_id BIGINT NOT NULL PRIMARY KEY,
  career_path_id BIGINT NOT NULL,
  FOREIGN KEY (student_id) REFERENCES students(student_id),
  FOREIGN KEY (career_path_id) REFERENCES career_paths(career_path_id)
);

CREATE TABLE IF NOT EXISTS student_career_bookmarks (
  student_id BIGINT NOT NULL,
  career_path_id BIGINT NOT NULL,
  PRIMARY KEY (student_id, career_path_id),
  FOREIGN KEY (student_id) REFERENCES students(student_id),
  FOREIGN KEY (career_path_id) REFERENCES career_paths(career_path_id)
);

CREATE TABLE IF NOT EXISTS external_applications (
  application_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  student_id BIGINT NOT NULL,
  source VARCHAR(30) NOT NULL,
  company_name VARCHAR(200) NOT NULL,
  role_title VARCHAR(200) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'saved',
  application_date DATE NULL,
  interview_date DATE NULL,
  offer_date DATE NULL,
  url TEXT NULL,
  FOREIGN KEY (student_id) REFERENCES students(student_id)
);
