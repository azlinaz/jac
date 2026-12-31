import { useEffect, useRef, useState } from "react";
import {
  uploadResume,
  getLatestResume,
  downloadResumeReport,
  evaluateResumeAgainstJob,
  analyzeResumeBullets,
  getATSPreview,
} from "../../services/resumeService";
import "./ResumeEvaluation.css";

const RESUME_ANALYSIS_ESTIMATE_SECONDS = 30;

function Icon({ name, size = 16 }) {
  const props = {
    className: "resume-eval-icon",
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    focusable: false,
  };

  if (name === "document") return <svg {...props}><path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v6h6M9 13h6M9 17h6" /></svg>;
  if (name === "upload") return <svg {...props}><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" /></svg>;
  if (name === "download") return <svg {...props}><path d="M12 4v12M7 11l5 5 5-5M4 20h16" /></svg>;
  if (name === "warning") return <svg {...props}><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v5M12 17h.01" /></svg>;
  if (name === "check") return <svg {...props}><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></svg>;
  if (name === "analysis") return <svg {...props}><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" /></svg>;
  if (name === "skills") return <svg {...props}><path d="m12 3 2.2 5.2L20 10l-5.8 1.8L12 17l-2.2-5.2L4 10l5.8-1.8L12 3ZM19 15l1.2 2.8L23 19l-2.8 1.2L19 23l-1.2-2.8L15 19l2.8-1.2L19 15Z" /></svg>;
  if (name === "target") return <svg {...props}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></svg>;
  if (name === "arrow") return <svg {...props}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
  if (name === "info") return <svg {...props}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>;
  if (name === "back") return <svg {...props}><path d="M19 12H5M11 18l-6-6 6-6" /></svg>;
  if (name === "play") return <svg {...props} fill="currentColor" stroke="none"><path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l11.3-7.2a1 1 0 0 0 0-1.72L8.5 3.94A1 1 0 0 0 7 4.8Z" /></svg>;
  return null;
}

function groupSkillsByCategory(skills) {
  const grouped = {};
  for (const skill of skills) {
    const category = skill.skill_category || "Other";
    if (!grouped[category]) grouped[category] = [];
    grouped[category].push(skill);
  }
  return grouped;
}

function ResumeEvaluation({ student, onNavigate }) {
  const fileInputRef = useRef(null);
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [analysisSecondsLeft, setAnalysisSecondsLeft] = useState(RESUME_ANALYSIS_ESTIMATE_SECONDS);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [jobEvaluation, setJobEvaluation] = useState(null);
  const [evaluatingJob, setEvaluatingJob] = useState(false);
  const [jobEvaluationError, setJobEvaluationError] = useState("");
  const [bulletAnalysis, setBulletAnalysis] = useState(null);
  const [analyzingBullets, setAnalyzingBullets] = useState(false);
  const [bulletAnalysisError, setBulletAnalysisError] = useState("");
  const [atsPreview, setAtsPreview] = useState("");
  const [loadingAtsPreview, setLoadingAtsPreview] = useState(false);
  const [atsPreviewError, setAtsPreviewError] = useState("");

  useEffect(() => {
    getLatestResume(student.student_id)
      .then(setResume)
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));
  }, [student.student_id]);

  useEffect(() => {
    if (!uploading) return undefined;

    const startedAt = Date.now();
    const updateCountdown = () => {
      const elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
      setAnalysisSecondsLeft(Math.max(0, RESUME_ANALYSIS_ESTIMATE_SECONDS - elapsedSeconds));
    };
    const timerId = window.setInterval(updateCountdown, 1000);

    return () => window.clearInterval(timerId);
  }, [uploading]);

  const handleFile = async (file) => {
    if (!file || uploading) return;
    setError("");
    setJobEvaluation(null);
    setJobEvaluationError("");
    setBulletAnalysis(null);
    setBulletAnalysisError("");
    setAtsPreview("");
    setAtsPreviewError("");
    setAnalysisSecondsLeft(RESUME_ANALYSIS_ESTIMATE_SECONDS);
    setUploading(true);
    try {
      const result = await uploadResume(student.student_id, file);
      setResume(result);
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    handleFile(event.dataTransfer.files[0]);
  };

  const handleJobEvaluation = async (event) => {
    event.preventDefault();
    setJobEvaluationError("");
    setJobEvaluation(null);
    setEvaluatingJob(true);
    try {
      const result = await evaluateResumeAgainstJob(resume.resume_id, jobDescription);
      setJobEvaluation(result);
    } catch (evaluationError) {
      setJobEvaluationError(evaluationError.message);
    } finally {
      setEvaluatingJob(false);
    }
  };

  const handleBulletAnalysis = async () => {
    setBulletAnalysisError("");
    setBulletAnalysis(null);
    setAnalyzingBullets(true);
    try {
      const result = await analyzeResumeBullets(resume.resume_id);
      setBulletAnalysis(result);
    } catch (analysisError) {
      setBulletAnalysisError(analysisError.message);
    } finally {
      setAnalyzingBullets(false);
    }
  };

  const handleATSPreviewToggle = async (event) => {
    if (!event.currentTarget.open || atsPreview || loadingAtsPreview) return;
    setAtsPreviewError("");
    setLoadingAtsPreview(true);
    try {
      const result = await getATSPreview(resume.resume_id);
      setAtsPreview(result.extracted_text);
    } catch (previewError) {
      setAtsPreviewError(previewError.message);
    } finally {
      setLoadingAtsPreview(false);
    }
  };

  if (loading) {
    return (
      <main className="resume-eval">
        <div className="resume-eval__inner">
          <p className="resume-eval__helper" role="status">Loading your resume...</p>
        </div>
      </main>
    );
  }

  const groupedSkills = resume?.skills ? groupSkillsByCategory(resume.skills) : {};
  const qualityScore = resume?.resume_quality_score;
  const atsScore = resume?.ats_compatibility_score;
  const missingSections = resume?.evaluation?.missing_sections || [];
  const detectedIssues = resume?.evaluation?.detected_issues || [];
  const presentScore = (score) => Math.max(0, Math.min(100, Number(score) || 0));
  const openFilePicker = () => fileInputRef.current?.click();

  return (
    <main className="resume-eval">
      <div className="resume-eval__inner">
        <header className="resume-eval__hero">
          <div className="resume-eval__hero-icon">
            <Icon name="document" size={30} />
          </div>
          <div className="resume-eval__hero-copy">
            <button type="button" onClick={() => onNavigate?.("dashboard")} className="resume-eval__back">
              <Icon name="back" size={12} /> Back to Dashboard
            </button>
            <h1 className="resume-eval__title">Resume Evaluation</h1>
            <p className="resume-eval__subtitle">Upload your resume and get AI-powered insights to improve your profile.</p>
            {resume && !uploading && (
              <>
                <div className="resume-eval__actions">
                  <button type="button" className="resume-eval__button resume-eval__button--primary" onClick={openFilePicker}>
                    <Icon name="upload" size={13} /> Upload a Different Resume
                  </button>
                  <button type="button" className="resume-eval__button" onClick={() => downloadResumeReport(resume.resume_id)}>
                    <Icon name="download" size={13} /> Download PDF Report
                  </button>
                </div>
                <div className="resume-eval__file-status">
                  <span>File: {resume.file_name}</span>
                  <span aria-hidden="true">·</span>
                  <span>Status: {resume.extraction_status}</span>
                  {resume.extraction_status === "Completed" && <span className="resume-eval__status-dot" aria-label="Complete" />}
                </div>
              </>
            )}
            {(!resume || uploading) && (
              <div className="resume-eval__actions">
                <button type="button" className="resume-eval__button resume-eval__button--primary" onClick={openFilePicker} disabled={uploading}>
                  <Icon name="upload" size={13} /> {uploading ? "Analyzing resume..." : "Upload Resume"}
                </button>
                <span className="resume-eval__helper">PDF or DOCX</span>
              </div>
            )}
          </div>
          <div className="resume-eval__illustration" aria-hidden="true">
            <div className="resume-eval__paper-art"><span /><span /><span /><span /><span /></div>
            <span className="resume-eval__hero-check"><Icon name="check" size={17} /></span>
          </div>
        </header>

        {error && <p className="resume-eval__alert" role="alert">{error}</p>}

        <input
          ref={fileInputRef}
          id="resume-upload"
          className="resume-eval__input"
          type="file"
          accept=".pdf,.docx"
          disabled={uploading}
          onChange={(event) => {
            handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />

        {(!resume || uploading) ? (
          <label
            className={`resume-eval__upload${dragging ? " resume-eval__upload--active" : ""}`}
            htmlFor="resume-upload"
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <Icon name="document" size={28} />
            <strong>{uploading ? "Analyzing your resume..." : "Drag & drop your resume here, or click to browse"}</strong>
            {uploading ? (
              <span className="resume-eval__countdown" aria-live="off">
                {analysisSecondsLeft > 0
                  ? `Estimated time remaining: 0:${String(analysisSecondsLeft).padStart(2, "0")}`
                  : "Still analyzing — this is taking longer than estimated."}
              </span>
            ) : <span>Supports PDF and DOCX</span>}
          </label>
        ) : (
          <>
            <details className="resume-eval__details" onToggle={handleATSPreviewToggle}>
              <summary>ATS Parse Preview</summary>
              {loadingAtsPreview && <p className="resume-eval__helper" role="status">Loading extracted resume text...</p>}
              {atsPreviewError && <p className="resume-eval__alert" role="alert">{atsPreviewError}</p>}
              {atsPreview && (
                <>
                  <p className="resume-eval__helper">
                    {atsPreview.trim().split(/\s+/).filter(Boolean).length} words extracted
                  </p>
                  <pre className="resume-eval__parse">{atsPreview}</pre>
                </>
              )}
            </details>

            <section className="resume-eval__content" role="region" aria-label="Resume analysis">
              <div className="resume-eval__scores">
                <div className="resume-eval__score-card">
                  <div
                    className="resume-eval__score-ring"
                    style={{ "--score-value": `${presentScore(qualityScore)}%` }}
                    aria-label={`Resume quality ${qualityScore ?? "not available"} out of 100`}
                  >
                    <span className="resume-eval__score-center">{qualityScore ?? "—"}<small>/100</small></span>
                  </div>
                  <div className="resume-eval__score-copy">
                    <h3>Resume Quality</h3>
                    <p>{Number(qualityScore) >= 80 ? "Strong resume structure." : "Good. There are areas for improvement."}</p>
                  </div>
                  <span className="resume-eval__score-mark"><Icon name="analysis" size={20} /></span>
                </div>
                <div className="resume-eval__score-card resume-eval__score-card--ats">
                  <div
                    className="resume-eval__score-ring"
                    style={{ "--score-value": `${presentScore(atsScore)}%` }}
                    aria-label={`ATS compatibility ${atsScore ?? "not available"} out of 100`}
                  >
                    <span className="resume-eval__score-center">{atsScore ?? "—"}<small>/100</small></span>
                  </div>
                  <div className="resume-eval__score-copy">
                    <h3>ATS Compatibility</h3>
                    <p>{Number(atsScore) >= 80 ? "Well optimized for ATS systems." : "Review the suggestions below to improve ATS alignment."}</p>
                  </div>
                  <span className="resume-eval__score-mark resume-eval__score-mark--success"><Icon name="check" size={20} /></span>
                </div>
              </div>

              {resume.evaluation && (
                <>
                  <div className="resume-eval__issues">
                    <section className="resume-eval__issue-group">
                      <span className="resume-eval__issue-decoration" aria-hidden="true"><Icon name="document" size={25} /></span>
                      <h2 className="resume-eval__section-title"><Icon name="warning" size={14} /> Missing Sections</h2>
                      {missingSections.length > 0 ? (
                        <ul className="resume-eval__issue-list">
                          {missingSections.map((section) => (
                            <li key={section}>{section.charAt(0).toUpperCase() + section.slice(1)}</li>
                          ))}
                        </ul>
                      ) : <p className="resume-eval__helper">No missing sections detected.</p>}
                    </section>
                    <section className="resume-eval__issue-group">
                      <span className="resume-eval__issue-decoration resume-eval__issue-decoration--alert" aria-hidden="true"><Icon name="info" size={16} /></span>
                      <h2 className="resume-eval__section-title"><Icon name="analysis" size={14} /> Detected Issues</h2>
                      {detectedIssues.length > 0 ? (
                        <ul className="resume-eval__issue-list">
                          {detectedIssues.map((issue, index) => <li key={`${index}-${issue}`}>{issue}</li>)}
                        </ul>
                      ) : <p className="resume-eval__helper">No significant issues detected.</p>}
                    </section>
                  </div>
                  <div className="resume-eval__suggestion">
                    <span className="resume-eval__suggestion-icon"><Icon name="check" size={15} /></span>
                    <div><strong>Improvement Suggestions</strong><br />{resume.evaluation.improvement_suggestions || "No evidence-backed improvement suggestion was generated."}</div>
                  </div>
                </>
              )}

              <div className="resume-eval__analysis-bar">
                <div className="resume-eval__analysis-copy">
                  <span className="resume-eval__analysis-icon"><Icon name="analysis" size={19} /></span>
                  <div>
                    <strong>AI-Powered Analysis</strong>
                    <p>Get detailed feedback on your resume's structure, content and keyword relevance.</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="resume-eval__button"
                  onClick={handleBulletAnalysis}
                  disabled={analyzingBullets || resume.extraction_status !== "Completed"}
                >
                  <Icon name="analysis" size={13} />
                  {analyzingBullets ? "Analyzing..." : bulletAnalysis ? "Analyze Again" : "Analyze My Resume"}
                </button>
              </div>
              {bulletAnalysisError && <p className="resume-eval__alert" role="alert">{bulletAnalysisError}</p>}
              {bulletAnalysis?.bullets?.length > 0 && (
                <div className="resume-eval__bullet-results" aria-live="polite">
                  <h2 className="resume-eval__section-title">Bullet Analysis</h2>
                  {bulletAnalysis.bullets.map((bullet, index) => (
                    <article className="resume-eval__bullet" key={`${index}-${bullet.original_bullet}`}>
                      <p><strong>Original:</strong> {bullet.original_bullet}</p>
                      <p><strong>Could improve:</strong> {bullet.issue}</p>
                      <p><strong>Suggested rewrite:</strong> {bullet.rewritten_bullet}</p>
                    </article>
                  ))}
                </div>
              )}

              <section className="resume-eval__skill-panel">
                <h2 className="resume-eval__section-title">
                  <Icon name="skills" size={14} /> Extracted Skills ({resume.skills?.length || 0})
                </h2>
                {(!resume.skills || resume.skills.length === 0) ? (
                  <p className="resume-eval__no-skills">No recognised skills were found in this resume yet.</p>
                ) : (
                  Object.entries(groupedSkills).map(([category, skills]) => (
                    <div key={category}>
                      {Object.keys(groupedSkills).length > 1 && <p className="resume-eval__helper">{category}</p>}
                      <div className="resume-eval__skills">
                        {skills.map((skill) => <span className="resume-eval__skill" key={skill.skill_name}>{skill.skill_name}</span>)}
                      </div>
                    </div>
                  ))
                )}
              </section>

              <section className="resume-eval__job-panel">
                <h2 className="resume-eval__section-title resume-eval__job-heading">
                  <Icon name="target" size={14} /> Evaluate Against a Job Description
                </h2>
                <p className="resume-eval__helper">Paste a job description to see how its requirements align with your resume.</p>
                <form onSubmit={handleJobEvaluation}>
                  <label className="resume-eval__helper" htmlFor="job-description">
                    Job description (20–20,000 characters)
                  </label>
                  <textarea
                    id="job-description"
                    className="resume-eval__job-description"
                    required
                    disabled={evaluatingJob}
                    minLength={20}
                    maxLength={20000}
                    value={jobDescription}
                    onChange={(event) => {
                      setJobDescription(event.target.value);
                      setJobEvaluation(null);
                      setJobEvaluationError("");
                    }}
                    placeholder="Paste the responsibilities, qualifications, and skills from the job posting..."
                  />
                  <button type="submit" className="resume-eval__button resume-eval__button--primary" disabled={evaluatingJob}>
                    <Icon name="play" size={13} /> {evaluatingJob ? "Evaluating..." : "Evaluate Resume"}
                  </button>
                </form>

                {jobEvaluationError && <p className="resume-eval__alert" role="alert">{jobEvaluationError}</p>}
                {jobEvaluation && (
                  <div className="resume-eval__job-result" aria-live="polite">
                    <p className="resume-eval__match-score">{jobEvaluation.match_score}%</p>
                    <p className="resume-eval__helper">{jobEvaluation.criteria_label} match</p>
                    <h3 className="resume-eval__section-title">Present in Your Resume ({jobEvaluation.matched_items.length})</h3>
                    <div className="resume-eval__tags">
                      {jobEvaluation.matched_items.length > 0
                        ? jobEvaluation.matched_items.map((item) => <span className="resume-eval__tag" key={item}>{item}</span>)
                        : <p className="resume-eval__helper">No matching requirements were found.</p>}
                    </div>
                    <h3 className="resume-eval__section-title">Not Found ({jobEvaluation.missing_items.length})</h3>
                    <div className="resume-eval__tags">
                      {jobEvaluation.missing_items.length > 0
                        ? jobEvaluation.missing_items.map((item) => <span className="resume-eval__tag resume-eval__tag--missing" key={item}>{item}</span>)
                        : <p className="resume-eval__helper">All detected requirements were found in your resume.</p>}
                    </div>
                    <h3 className="resume-eval__section-title">Suggestions</h3>
                    {jobEvaluation.suggestions.map((suggestion, index) => (
                      <p className="resume-eval__helper" key={`${index}-${suggestion}`}>{suggestion}</p>
                    ))}
                  </div>
                )}
              </section>
            </section>

            <aside className="resume-eval__advisor">
              <div>
                <strong><Icon name="info" size={13} /> Not sure what this means for you?</strong>
                <p>Ask your AI Career Advisor to explain your results and suggest next steps.</p>
              </div>
              <button type="button" className="resume-eval__advisor-button" onClick={() => onNavigate?.("advisor")}>
                Talk to AI Advisor <Icon name="arrow" size={13} />
              </button>
            </aside>
          </>
        )}
      </div>
    </main>
  );
}

export default ResumeEvaluation;
