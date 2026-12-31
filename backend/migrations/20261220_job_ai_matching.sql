-- AI job matching additive migration (MySQL-compatible)
SET @db = DATABASE();

SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='jobs' AND COLUMN_NAME='job_scope'), 'SELECT 1', 'ALTER TABLE jobs ADD COLUMN job_scope TEXT NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='jobs' AND COLUMN_NAME='job_requirements'), 'SELECT 1', 'ALTER TABLE jobs ADD COLUMN job_requirements JSON NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='jobs' AND COLUMN_NAME='ai_suggested_skills'), 'SELECT 1', 'ALTER TABLE jobs ADD COLUMN ai_suggested_skills JSON NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='jobs' AND COLUMN_NAME='requirements_text_hash'), 'SELECT 1', 'ALTER TABLE jobs ADD COLUMN requirements_text_hash VARCHAR(64) NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='jobs' AND COLUMN_NAME='embedding'), 'SELECT 1', 'ALTER TABLE jobs ADD COLUMN embedding JSON NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='jobs' AND COLUMN_NAME='embedding_text_hash'), 'SELECT 1', 'ALTER TABLE jobs ADD COLUMN embedding_text_hash VARCHAR(64) NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='resumes' AND COLUMN_NAME='embedding'), 'SELECT 1', 'ALTER TABLE resumes ADD COLUMN embedding JSON NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='resumes' AND COLUMN_NAME='embedding_text_hash'), 'SELECT 1', 'ALTER TABLE resumes ADD COLUMN embedding_text_hash VARCHAR(64) NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS job_match_analyses (
    analysis_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id BIGINT NOT NULL,
    job_id BIGINT NOT NULL,
    resume_id BIGINT NULL,
    resume_version_hash VARCHAR(64) NOT NULL,
    analysis JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
