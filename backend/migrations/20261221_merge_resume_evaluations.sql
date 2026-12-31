-- Merge resume evaluation details into resumes.
-- Back up aicros_db before running once.

SET @db = DATABASE();

SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='resumes' AND COLUMN_NAME='evaluation_status'), 'SELECT 1', 'ALTER TABLE resumes ADD COLUMN evaluation_status VARCHAR(20) NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='resumes' AND COLUMN_NAME='resume_score_breakdown'), 'SELECT 1', 'ALTER TABLE resumes ADD COLUMN resume_score_breakdown JSON NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='resumes' AND COLUMN_NAME='ats_score_breakdown'), 'SELECT 1', 'ALTER TABLE resumes ADD COLUMN ats_score_breakdown JSON NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='resumes' AND COLUMN_NAME='missing_sections'), 'SELECT 1', 'ALTER TABLE resumes ADD COLUMN missing_sections JSON NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='resumes' AND COLUMN_NAME='detected_issues'), 'SELECT 1', 'ALTER TABLE resumes ADD COLUMN detected_issues JSON NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='resumes' AND COLUMN_NAME='improvement_suggestions'), 'SELECT 1', 'ALTER TABLE resumes ADD COLUMN improvement_suggestions TEXT NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@db AND TABLE_NAME='resumes' AND COLUMN_NAME='evaluated_at'), 'SELECT 1', 'ALTER TABLE resumes ADD COLUMN evaluated_at TIMESTAMP NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

UPDATE resumes r
JOIN resume_evaluations e ON e.resume_id = r.resume_id
LEFT JOIN resume_evaluations newer
  ON newer.resume_id = e.resume_id
 AND (
    newer.evaluated_at > e.evaluated_at
    OR (newer.evaluated_at = e.evaluated_at AND newer.evaluation_id > e.evaluation_id)
 )
SET r.resume_quality_score = COALESCE(e.resume_quality_score, r.resume_quality_score),
    r.ats_compatibility_score = COALESCE(e.ats_compatibility_score, r.ats_compatibility_score),
    r.resume_score_breakdown = e.resume_score_breakdown,
    r.ats_score_breakdown = e.ats_score_breakdown,
    r.missing_sections = e.missing_sections,
    r.detected_issues = e.detected_issues,
    r.improvement_suggestions = e.improvement_suggestions,
    r.evaluation_status = e.evaluation_status,
    r.evaluated_at = e.evaluated_at
WHERE newer.evaluation_id IS NULL;

DROP TABLE IF EXISTS resume_evaluations;
