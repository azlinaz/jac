import { useCallback, useEffect, useState } from "react";
import {
  analyzeResumeOptimization,
  compareResumeVersion,
  createResumeVersion,
  deleteResumeVersion,
  downloadOptimizedResumePdf,
  generateResumeOptimizationSuggestions,
  getResumeOptimizationSource,
  listResumeVersions,
  updateResumeVersion,
} from "../../services/resumeOptimizationService";
import "./ResumeOptimization.css";

const buttonStyle = {
  minHeight: 40,
  padding: "9px 15px",
  border: "1px solid var(--student-border)",
  borderRadius: 8,
  background: "var(--student-surface)",
  color: "var(--student-ink)",
  font: "inherit",
  fontSize: 14,
  fontWeight: 700,
  cursor: "pointer",
};

function ResumeWorkspaceIcon({ name }) {
  const paths = {
    builder: <><rect x="4" y="6" width="16" height="14" rx="2" /><path d="M8 6V4h8v2M4 11h16M9 10v3h6v-3" /></>,
    evaluation: <><path d="M4 20h17M6 17v-6h3v6M11 17V7h3v10M16 17V3h3v14" /></>,
    optimization: <><path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15ZM5 2l.7 2.3L8 5l-2.3.7L5 8l-.7-2.3L2 5l2.3-.7L5 2Z" /></>,
    insights: <><path d="M9 18h6M10 22h4M8.2 14.5A7 7 0 1 1 15.8 14.5c-.9.7-1.3 1.6-1.3 2.5h-5c0-.9-.4-1.8-1.3-2.5Z" /><path d="M12 1v2M3.5 4.5 5 6M20.5 4.5 19 6" /></>,
  };

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function ResumeOptimizationIllustration() {
  return (
    <div className="resume-optimization__hero-art" aria-hidden="true">
      <div className="resume-optimization__hero-document">
        <span className="resume-optimization__hero-avatar" />
        <span className="resume-optimization__hero-line resume-optimization__hero-line--short" />
        <span className="resume-optimization__hero-line" />
        <span className="resume-optimization__hero-line resume-optimization__hero-line--wide" />
        <span className="resume-optimization__hero-line" />
      </div>
      <svg className="resume-optimization__hero-wand" viewBox="0 0 52 52" fill="none">
        <path d="m14 38 22-22 6 6-22 22-6-6Z" fill="currentColor" />
        <path d="m8 10 .8 2.7L11.5 14l-2.7.8L8 17.5l-.8-2.7L4.5 14l2.7-1.3L8 10ZM40 5l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3ZM42 30l.7 2.3L45 33l-2.3.7L42 36l-.7-2.3L39 33l2.3-.7L42 30Z" fill="currentColor" />
      </svg>
    </div>
  );
}

function SavedVersionsIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M7 15a4 4 0 0 1 4-4h10l4 4h12a4 4 0 0 1 4 4v17a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4V15Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M7 20h34M29 30l1.6 3.2L34 34l-2.5 2.3.6 3.4-3.1-1.6-3.1 1.6.6-3.4L24 34l3.4-.8L29 30Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function applyAcceptedSuggestions(source, suggestions) {
  return suggestions.reduce((content, suggestion) => {
    if (suggestion.decision !== "accepted" || !suggestion.original.trim()) return content;
    return content.replace(suggestion.original, suggestion.draft);
  }, source);
}

function getResumeDownloadName(content, fallback) {
  const ignored = new Set(["resume", "curriculum vitae", "cv", "professional profile", "objective", "summary"]);
  const name = content.split(/\r?\n/)
    .slice(0, 12)
    .map((line) => line.trim().replace(/\s+/g, " "))
    .find((line) => {
      const words = line.split(/\s+/);
      return line
        && !ignored.has(line.toLowerCase())
        && !/[\w.+-]+@[\w-]+\.[\w.-]+/.test(line)
        && !/https?:\/\/|www\./i.test(line)
        && !/\d/.test(line)
        && words.length >= 2
        && words.length <= 6
        && /^[A-Za-z][A-Za-z' .-]*$/.test(line);
    }) || fallback;
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || fallback;
}

function readSessionReview(studentId) {
  try {
    const savedState = sessionStorage.getItem(`aicros-resume-optimization-${studentId}`);
    return { data: savedState ? JSON.parse(savedState) : {}, error: "" };
  } catch (error) {
    return { data: {}, error: `Could not restore this session's resume review: ${error.message}` };
  }
}

function ResumeOptimization({ student, onNavigate, initialSection = "optimization" }) {
  const [sessionReview] = useState(() => readSessionReview(student.student_id));
  const restoredState = sessionReview.data;
  const isBuilderBasedReview = restoredState.analysis?.source_type === "builder";
  const isOutdatedReview = Boolean(restoredState.analysis && !restoredState.analysis.skill_analysis);
  const isUnlinkedUploadReview = restoredState.analysis?.source_type === "upload"
    && !restoredState.analysis?.resume_id;
  const discardRestoredReview = isBuilderBasedReview || isOutdatedReview || isUnlinkedUploadReview;
  const [activeSection, setActiveSection] = useState(initialSection);
  const [source, setSource] = useState(null);
  const [versions, setVersions] = useState([]);
  const [analysis, setAnalysis] = useState(discardRestoredReview ? null : restoredState.analysis || null);
  const [suggestions, setSuggestions] = useState(discardRestoredReview ? [] : restoredState.suggestions || []);
  const [contentDraft, setContentDraft] = useState(discardRestoredReview ? "" : restoredState.contentDraft || "");
  const [jobDescription, setJobDescription] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("undergraduate");
  const [sourceVersionId, setSourceVersionId] = useState(discardRestoredReview ? "" : restoredState.sourceVersionId || "");
  const [versionName, setVersionName] = useState(restoredState.versionName || "");
  const [targetRole, setTargetRole] = useState(restoredState.targetRole || "");
  const [editingVersionId, setEditingVersionId] = useState(restoredState.editingVersionId || null);
  const [comparison, setComparison] = useState(null);
  const [loadingSource, setLoadingSource] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzingSuggestions, setAnalyzingSuggestions] = useState(false);
  const [savingVersion, setSavingVersion] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error, setError] = useState(sessionReview.error);
  const [versionError, setVersionError] = useState("");
  const [message, setMessage] = useState(
    isOutdatedReview ? "Run the analysis again to include technical and soft-skill results." : "",
  );

  const refreshVersions = useCallback(async () => {
    const savedVersions = await listResumeVersions(student.student_id);
    setVersions(savedVersions);
  }, [student.student_id]);

  useEffect(() => {
    getResumeOptimizationSource(student.student_id)
      .then(setSource)
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoadingSource(false));
    listResumeVersions(student.student_id)
      .then(setVersions)
      .catch((requestError) => setVersionError(requestError.message));
  }, [student.student_id]);

  const persistReview = (overrides = {}) => {
    try {
      sessionStorage.setItem(`aicros-resume-optimization-${student.student_id}`, JSON.stringify({
        analysis,
        suggestions,
        contentDraft,
        sourceVersionId,
        versionName,
        targetRole,
        editingVersionId,
        ...overrides,
      }));
    } catch (storageError) {
      setVersionError(`Could not save your in-progress review in this browser session: ${storageError.message}`);
    }
  };

  const analyze = async (event) => {
    event.preventDefault();
    setAnalyzing(true);
    setAnalyzingSuggestions(false);
    setError("");
    setMessage("");
    setComparison(null);
    try {
      const request = {
        studentId: student.student_id,
        jobDescription,
        experienceLevel,
        sourceVersionId,
      };
      const result = await analyzeResumeOptimization(request);
      const nextVersionName = sourceVersionId ? "Tailored resume" : "Optimized resume";
      const initialAnalysis = { ...result, suggestions: [] };
      setContentDraft(result.source_content);
      setAnalysis(initialAnalysis);
      setSuggestions([]);
      setEditingVersionId(null);
      setVersionName(nextVersionName);
      setTargetRole("");
      const reviewState = {
        analysis: initialAnalysis,
        contentDraft: result.source_content,
        suggestions: [],
        editingVersionId: null,
        versionName: nextVersionName,
        targetRole: "",
      };
      persistReview(reviewState);
      setMessage("Resume insights are ready. Generating rewrite suggestions…");
      setAnalyzing(false);
      setAnalyzingSuggestions(true);

      try {
        const suggestionResult = await generateResumeOptimizationSuggestions(request);
        const nextSuggestions = suggestionResult.suggestions.map((suggestion) => ({
          ...suggestion,
          decision: "pending",
          draft: suggestion.rewritten,
        }));
        const completedAnalysis = {
          ...initialAnalysis,
          suggestions: suggestionResult.suggestions,
          suggestion_error: null,
          suggestion_warning: suggestionResult.warning || null,
        };
        setAnalysis(completedAnalysis);
        setSuggestions(nextSuggestions);
        persistReview({ ...reviewState, analysis: completedAnalysis, suggestions: nextSuggestions });
        setMessage(suggestionResult.warning
          ? "Analysis is ready. Review the valid suggestions and see the warning below."
          : "Analysis is ready. Review each suggestion and choose what to apply.");
      } catch (suggestionRequestError) {
        const partialAnalysis = {
          ...initialAnalysis,
          suggestion_error: suggestionRequestError.message,
        };
        setAnalysis(partialAnalysis);
        persistReview({ ...reviewState, analysis: partialAnalysis });
        setMessage("Resume insights are ready, but rewrite suggestions could not be generated.");
      } finally {
        setAnalyzingSuggestions(false);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const updateSuggestion = (suggestionId, updates) => {
    const next = suggestions.map((item) => item.suggestion_id === suggestionId ? { ...item, ...updates } : item);
    const nextContent = analysis ? applyAcceptedSuggestions(analysis.source_content, next) : contentDraft;
    setSuggestions(next);
    if (analysis) setContentDraft(nextContent);
    persistReview({ suggestions: next, contentDraft: nextContent });
  };

  const updateContentDraft = (value) => {
    setContentDraft(value);
    persistReview({ contentDraft: value });
  };

  const updateVersionName = (value) => {
    setVersionName(value);
    persistReview({ versionName: value });
  };

  const updateTargetRole = (value) => {
    setTargetRole(value);
    persistReview({ targetRole: value });
  };

  const saveVersion = async (event) => {
    event.preventDefault();
    setSavingVersion(true);
    setVersionError("");
    setMessage("");
    try {
      if (editingVersionId) {
        await updateResumeVersion(student.student_id, editingVersionId, {
          name: versionName,
          target_role: targetRole,
          content: contentDraft,
        });
        setMessage("Resume version updated.");
      } else {
        await createResumeVersion(student.student_id, {
          name: versionName,
          target_role: targetRole,
          original_content: analysis.source_content,
          content: contentDraft,
          parent_version_id: sourceVersionId ? Number(sourceVersionId) : null,
        });
        setMessage("A new resume version has been saved.");
      }
      await refreshVersions();
    } catch (requestError) {
      setVersionError(requestError.message);
    } finally {
      setSavingVersion(false);
    }
  };

  const loadVersion = (version) => {
    const nextAnalysis = {
      source_content: version.original_content,
      source_name: version.name,
      source_type: "version",
    };
    setEditingVersionId(version.version_id);
    setVersionName(version.name);
    setTargetRole(version.target_role);
    setContentDraft(version.content);
    setAnalysis(nextAnalysis);
    setSuggestions([]);
    setActiveSection("optimization");
    persistReview({
      editingVersionId: version.version_id,
      versionName: version.name,
      targetRole: version.target_role,
      contentDraft: version.content,
      analysis: nextAnalysis,
      suggestions: [],
    });
    setMessage(`Editing “${version.name}”. Save your changes to update this version.`);
    setError("");
  };

  const handleCompare = async (versionId) => {
    setVersionError("");
    setComparison(null);
    try {
      setComparison(await compareResumeVersion(student.student_id, versionId));
    } catch (requestError) {
      setVersionError(requestError.message);
    }
  };

  const handleDelete = async (versionId) => {
    if (!window.confirm("Delete this saved resume version? This cannot be undone.")) return;
    setVersionError("");
    try {
      await deleteResumeVersion(student.student_id, versionId);
      const deletedActiveVersion = editingVersionId === versionId;
      const deletedSourceVersion = String(sourceVersionId) === String(versionId);
      if (deletedActiveVersion) {
        setEditingVersionId(null);
        setAnalysis(null);
        setContentDraft("");
        setSuggestions([]);
      }
      if (deletedSourceVersion) {
        setSourceVersionId("");
      }
      if (deletedActiveVersion || deletedSourceVersion) {
        persistReview({
          ...(deletedActiveVersion ? { editingVersionId: null, analysis: null, contentDraft: "", suggestions: [] } : {}),
          ...(deletedSourceVersion ? { sourceVersionId: "" } : {}),
        });
      }
      await refreshVersions();
      setMessage("Resume version deleted.");
    } catch (requestError) {
      setVersionError(requestError.message);
    }
  };

  const downloadVersion = () => {
    const blob = new Blob([contentDraft], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${getResumeDownloadName(contentDraft, "resume-version")}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadPdf = async () => {
    setDownloadingPdf(true);
    setVersionError("");
    try {
      const blob = await downloadOptimizedResumePdf({
        name: versionName || "optimized-resume",
        content: contentDraft,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${getResumeDownloadName(contentDraft, "optimized-resume")}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Optimized resume PDF downloaded.");
    } catch (requestError) {
      setVersionError(requestError.message);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const cardStyle = { padding: 22, border: "1px solid var(--student-border)", borderRadius: 12, background: "var(--student-surface)", boxShadow: "0 5px 14px rgba(38,63,87,0.07)" };
  const fieldStyle = { boxSizing: "border-box", width: "100%", padding: "10px 12px", border: "1px solid var(--student-border)", borderRadius: 8, color: "var(--student-ink)", font: "inherit", background: "#fff" };
  const labelStyle = { display: "grid", gap: 6, color: "var(--student-muted)", fontSize: 13, fontWeight: 700 };

  return (
    <main className="resume-optimization">
      <div className="resume-optimization__inner">
        <header className="resume-optimization__hero">
          <div className="resume-optimization__hero-copy">
            <div className="resume-optimization__hero-icon">
              <ResumeWorkspaceIcon name="optimization" />
            </div>
            <div>
              <h1 className="resume-optimization__title">Resume {activeSection === "insights" ? "Insights" : "Optimization"}</h1>
              <p className="resume-optimization__description">
                Improve clarity and job alignment while keeping every claim grounded in your own resume.
              </p>
            </div>
          </div>
          <ResumeOptimizationIllustration />
        </header>

        <nav className="resume-optimization__nav" aria-label="Resume workspace sections">
          {[
            ["resumeBuilder", "Resume Builder", "builder"],
            ["resume", "Resume Evaluation", "evaluation"],
            ["optimization", "Resume Optimization", "optimization"],
            ["insights", "Resume Insights", "insights"],
          ].map(([section, label, icon]) => (
            <button
              type="button"
              key={section}
              className={`resume-optimization__nav-button${activeSection === section ? " is-active" : ""}`}
              onClick={() => {
                if (section === "resumeBuilder" || section === "resume") onNavigate?.(section);
                else setActiveSection(section);
              }}
            >
              <ResumeWorkspaceIcon name={icon} />
              {label}
            </button>
          ))}
        </nav>

        {message && <p className="resume-optimization__notice resume-optimization__notice--success" role="status">{message}</p>}
        {error && <p className="resume-optimization__notice resume-optimization__notice--error" role="alert">{error}</p>}
        {versionError && <p className="resume-optimization__notice resume-optimization__notice--error" role="alert">{versionError}</p>}

        {activeSection === "optimization" ? (
          <div className="resume-optimization__workspace">
            <section className="resume-optimization__panel" style={cardStyle}>
            <div className="resume-optimization__step-heading">
              <span className="resume-optimization__step-number">1</span>
              <div>
                <h2 className="resume-optimization__panel-title">Choose &amp; Customize Your Resume</h2>
                <p className="resume-optimization__panel-description">
                  Analysis starts from your latest uploaded resume. You can also branch from a saved version.
                </p>
              </div>
            </div>
            {loadingSource ? (
              <p role="status">Loading your saved resume…</p>
            ) : (
              <form onSubmit={analyze} style={{ display: "grid", gap: 13 }}>
                {source && (
                  <div className="resume-optimization__source">
                    <ResumeWorkspaceIcon name="evaluation" />
                    <p>
                      <strong>Current source:</strong> {source.source_name} · Uploaded resume
                    </p>
                    <button
                      type="button"
                      onClick={() => document.getElementById("resume-optimization-source-version")?.focus()}
                      className="resume-optimization__source-change"
                    >
                      Change
                    </button>
                  </div>
                )}
                <label style={labelStyle}>
                  Start from a saved version
                  <select id="resume-optimization-source-version" value={sourceVersionId} onChange={(event) => {
                    setSourceVersionId(event.target.value);
                    persistReview({ sourceVersionId: event.target.value });
                  }} style={fieldStyle}>
                    <option value="">Use my current resume</option>
                    {versions.map((version) => (
                      <option key={version.version_id} value={version.version_id}>
                        {version.name}{version.target_role ? ` — ${version.target_role}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={labelStyle}>
                  Experience level
                  <select value={experienceLevel} onChange={(event) => setExperienceLevel(event.target.value)} style={fieldStyle}>
                    <option value="undergraduate">Undergraduate student</option>
                    <option value="no_experience">No formal work experience</option>
                    <option value="internship">Internship experience</option>
                    <option value="final_year">Final-year student / academic projects</option>
                  </select>
                </label>
                <label style={labelStyle}>
                  Target job description <span style={{ fontWeight: 400 }}>(optional, up to 20,000 characters)</span>
                  <textarea
                    id="resume-optimization-job-description"
                    value={jobDescription}
                    onChange={(event) => setJobDescription(event.target.value)}
                    maxLength={20000}
                    rows={6}
                    placeholder="Paste a job description to identify existing and missing relevant keywords."
                    style={{ ...fieldStyle, resize: "vertical", lineHeight: 1.5 }}
                  />
                </label>
                <button className="resume-optimization__analyze" type="submit" disabled={analyzing || analyzingSuggestions || (loadingSource && !sourceVersionId) || (!source && !sourceVersionId)} style={{ ...buttonStyle, background: "var(--student-primary)", borderColor: "var(--student-primary)", color: "#fff", opacity: analyzing || analyzingSuggestions || (!source && !sourceVersionId) ? 0.65 : 1 }}>
                  {analyzing ? "Analyzing resume…" : analyzingSuggestions ? "Generating suggestions…" : analysis ? "Analyze again" : "Analyze my resume"}
                </button>
                {!source && !versions.length && !loadingSource && (
                  <p style={{ margin: 0, color: "var(--student-muted)", fontSize: 13 }}>
                    Upload a resume from <button type="button" onClick={() => onNavigate?.("resume")} style={{ border: 0, padding: 0, color: "var(--student-primary)", background: "transparent", font: "inherit", fontWeight: 700, cursor: "pointer" }}>Resume Evaluation</button> before analyzing it.
                  </p>
                )}
              </form>
            )}
            </section>

            <section className="resume-optimization__panel" style={cardStyle}>
              <div className="resume-optimization__step-heading">
                <span className="resume-optimization__step-number">2</span>
                <div>
                  <h2 className="resume-optimization__panel-title">Review Suggestions</h2>
                  <p className="resume-optimization__panel-description">
                    Suggestions are never applied automatically. Edit the wording first, then accept or reject it. Unsupported claims are rejected.
                  </p>
                </div>
              </div>
              {analysis?.suggestion_error && (
                <p className="resume-optimization__notice resume-optimization__notice--error" role="alert">
                  {analysis.suggestion_error}
                </p>
              )}
              {analysis?.suggestion_warning && (
                <p className="resume-optimization__notice resume-optimization__notice--error" role="status">
                  {analysis.suggestion_warning}
                </p>
              )}
            {!analysis ? (
              <div className="resume-optimization__review-empty">
                <div className="resume-optimization__review-prompt">
                  <div className="resume-optimization__review-prompt-icon">
                    <ResumeWorkspaceIcon name="builder" />
                  </div>
                  <p>Your AI suggestions and tailored project descriptions will appear here after analysis.</p>
                </div>
                <div className="resume-optimization__checklist-art" aria-hidden="true">
                  <div className="resume-optimization__checklist-screen">
                    <span><i /> <b /></span>
                    <span><i /> <b /></span>
                    <span><i /> <b /></span>
                  </div>
                  <div className="resume-optimization__checklist-base" />
                  <span className="resume-optimization__checklist-check">✓</span>
                </div>
              </div>
            ) : analyzingSuggestions ? (
              <p role="status" style={{ margin: 0, color: "var(--student-muted)", fontSize: 14 }}>
                Resume insights are ready. Generating AI rewrite suggestions…
              </p>
            ) : suggestions.length === 0 ? (
              <div role="status" style={{ padding: 18, borderRadius: 9, background: "var(--student-green-soft)", fontSize: 14 }}>
                {analysis.suggestion_warning
                  ? "No suggestions passed the evidence checks. You can still review your insights and save a manually edited version."
                  : "No rewrite suggestions were returned for the available resume statements. You can still review insights and save a manually edited version."}
              </div>
            ) : (
              <div style={{ display: "grid", gap: 12 }}>
                {suggestions.map((suggestion, index) => (
                  <article key={suggestion.suggestion_id} style={{ border: "1px solid var(--student-border)", borderRadius: 10, padding: 15, background: "var(--student-canvas)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: 14 }}>Suggestion {index + 1} · {suggestion.category}</strong>
                      <span style={{ color: "var(--student-muted)", fontSize: 12 }}>{suggestion.decision === "pending" ? "Awaiting review" : `Marked ${suggestion.decision}`}</span>
                    </div>
                    <p style={{ margin: "10px 0 5px", color: "var(--student-muted)", fontSize: 12, fontWeight: 750, textTransform: "uppercase" }}>Original</p>
                    <p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 14, lineHeight: 1.55 }}>{suggestion.original}</p>
                    <label style={{ ...labelStyle, marginTop: 12 }}>
                      Suggested wording — edit before accepting
                      <textarea
                        rows={3}
                        value={suggestion.draft}
                        onChange={(event) => updateSuggestion(suggestion.suggestion_id, { draft: event.target.value })}
                        style={{ ...fieldStyle, resize: "vertical", lineHeight: 1.5 }}
                      />
                    </label>
                    {suggestion.reason && <p style={{ margin: "9px 0 0", color: "var(--student-muted)", fontSize: 13 }}><strong>Why:</strong> {suggestion.reason}</p>}
                    {suggestion.action_verb && <p style={{ margin: "6px 0 0", color: "var(--student-muted)", fontSize: 13 }}><strong>Action verb:</strong> {suggestion.action_verb}</p>}
                    {suggestion.category === "project" && Object.values(suggestion.project_components || {}).some(Boolean) && (
                      <details style={{ marginTop: 10 }}>
                        <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 700 }}>Project breakdown from your description</summary>
                        <dl style={{ display: "grid", gridTemplateColumns: "max-content minmax(0, 1fr)", gap: "6px 10px", fontSize: 13 }}>
                          {Object.entries({ objective: "Objective", contribution: "Contribution", technologies: "Technologies", outcome: "Outcome" }).map(([key, label]) => (
                            suggestion.project_components[key] ? <div key={key} style={{ display: "contents" }}><dt style={{ fontWeight: 700 }}>{label}</dt><dd style={{ margin: 0 }}>{suggestion.project_components[key]}</dd></div> : null
                          ))}
                        </dl>
                      </details>
                    )}
                    <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                      <button type="button" onClick={() => updateSuggestion(suggestion.suggestion_id, { decision: "accepted" })} style={{ ...buttonStyle, minHeight: 36, padding: "7px 12px", background: suggestion.decision === "accepted" ? "var(--student-green-soft)" : "#fff" }}>Accept</button>
                      <button type="button" onClick={() => updateSuggestion(suggestion.suggestion_id, { decision: "rejected" })} style={{ ...buttonStyle, minHeight: 36, padding: "7px 12px" }}>Reject</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            </section>

          {analysis && (
            <section className="resume-optimization__result-panel" style={{ ...cardStyle, gridColumn: "1 / -1" }}>
              <h2 style={{ margin: "0 0 8px", fontSize: 19 }}>3. Apply reviewed changes and save a version</h2>
              <p style={{ margin: "0 0 14px", color: "var(--student-muted)", fontSize: 14 }}>
                Only accepted suggestions are applied below. You may manually edit the complete result before saving.
              </p>
              <form onSubmit={saveVersion} style={{ display: "grid", gap: 12 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                  <label style={labelStyle}>Version name<input required maxLength={120} value={versionName} onChange={(event) => updateVersionName(event.target.value)} style={fieldStyle} /></label>
                  <label style={labelStyle}>Target role<input maxLength={160} value={targetRole} onChange={(event) => updateTargetRole(event.target.value)} placeholder="e.g. Data Analyst Intern" style={fieldStyle} /></label>
                </div>
                <label style={labelStyle}>Resume content<textarea required maxLength={40000} rows={14} value={contentDraft} onChange={(event) => updateContentDraft(event.target.value)} style={{ ...fieldStyle, resize: "vertical", fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace", fontSize: 13, lineHeight: 1.55 }} /></label>
                <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
                  <button type="submit" disabled={savingVersion || !contentDraft.trim()} style={{ ...buttonStyle, background: "var(--student-primary)", color: "#fff", borderColor: "var(--student-primary)" }}>
                    {savingVersion ? "Saving…" : editingVersionId ? "Update saved version" : "Save as a new version"}
                  </button>
                  <button type="button" disabled={!contentDraft.trim()} onClick={downloadVersion} style={buttonStyle}>Download text copy</button>
                  <button type="button" disabled={downloadingPdf || !contentDraft.trim()} onClick={downloadPdf} style={buttonStyle}>
                    {downloadingPdf ? "Generating PDF…" : "Download PDF"}
                  </button>
                  {editingVersionId && <button type="button" onClick={() => { setEditingVersionId(null); setAnalysis(null); setContentDraft(""); }} style={buttonStyle}>Close editor</button>}
                </div>
              </form>
            </section>
          )}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 18 }}>
          <section className="resume-optimization__panel" style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h2 style={{ margin: "0 0 6px", fontSize: 19 }}>Resume health and job alignment</h2>
                <p style={{ margin: 0, color: "var(--student-muted)", fontSize: 14 }}>Run the connected analysis pipeline to review completeness, ATS readability, keywords, and writing opportunities.</p>
              </div>
              {!analysis && <button type="button" onClick={() => setActiveSection("optimization")} style={buttonStyle}>Go to optimization</button>}
            </div>
            {analysis ? (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: 12, marginTop: 18 }}>
                  {[["Resume quality", analysis.quality_score], ["ATS compatibility", analysis.ats_score], ["Word count", analysis.completeness.word_count]].map(([label, value]) => (
                    <div key={label} style={{ padding: 16, borderRadius: 9, background: "var(--student-blue)", textAlign: "center" }}>
                      <strong style={{ display: "block", fontSize: 28 }}>{value}{label !== "Word count" ? "/100" : ""}</strong><span style={{ color: "var(--student-muted)", fontSize: 12 }}>{label}</span>
                    </div>
                  ))}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 350px), 1fr))", gap: 16, marginTop: 18 }}>
                  <div>
                    <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>Completeness</h3>
                    {analysis.completeness.missing_sections.length
                      ? <p style={{ margin: "0 0 8px", color: "var(--student-muted)", fontSize: 14 }}>Review sections: {analysis.completeness.missing_sections.join(", ")}.</p>
                      : <p style={{ margin: "0 0 8px", color: "var(--student-muted)", fontSize: 14 }}>No major section gaps were detected.</p>}
                    {analysis.completeness.incomplete_information.map((issue) => <p key={issue} style={{ margin: "6px 0", fontSize: 14 }}>• {issue}</p>)}
                    <p style={{ margin: "9px 0 0", color: "var(--student-muted)", fontSize: 13 }}>{analysis.completeness.guidance}</p>
                  </div>
                  <div>
                    <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>Formatting and ATS readability</h3>
                    {analysis.formatting.issues.length
                      ? analysis.formatting.issues.map((issue) => <p key={issue} style={{ margin: "6px 0", fontSize: 14 }}>• {issue}</p>)
                      : <p style={{ margin: "0 0 8px", fontSize: 14 }}>No common text-layout or parsing issues were detected.</p>}
                    {analysis.formatting.observations.map((observation) => <p key={observation} style={{ margin: "6px 0", color: "var(--student-muted)", fontSize: 13 }}>{observation}</p>)}
                    <p style={{ margin: "8px 0 0", color: "var(--student-muted)", fontSize: 12 }}>{analysis.formatting.ats_parsing}</p>
                  </div>
                </div>
                <div style={{ marginTop: 18 }}>
                  <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>Technical and soft skills</h3>
                  <p style={{ margin: "0 0 10px", color: "var(--student-muted)", fontSize: 13 }}>
                    Skills are identified from resume wording; their presence does not measure proficiency.
                    {analysis.keywords.relevant_keywords.length > 0 && " Job requirements are matched separately below."}
                  </p>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                    {Object.entries(analysis.skill_analysis || {}).map(([category, group]) => (
                      <div key={category} style={{ padding: 13, border: "1px solid var(--student-border)", borderRadius: 9 }}>
                        <strong style={{ fontSize: 14 }}>{category}</strong>
                        {group.required_by_job.length > 0 && (
                          <p style={{ margin: "6px 0", color: "var(--student-muted)", fontSize: 12 }}>
                            Job requirements matched: {group.matched.length}/{group.required_by_job.length}
                          </p>
                        )}
                        <p style={{ margin: "8px 0 4px", color: "var(--student-muted)", fontSize: 12 }}>Found in resume</p>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {group.found_in_resume.length
                            ? group.found_in_resume.map((skill) => <span key={skill} style={{ padding: "5px 9px", borderRadius: 999, background: "var(--student-green-soft)", fontSize: 12 }}>{skill}</span>)
                            : <span style={{ color: "var(--student-muted)", fontSize: 13 }}>None detected</span>}
                        </div>
                        {group.missing.length > 0 && (
                          <>
                            <p style={{ margin: "10px 0 4px", color: "var(--student-muted)", fontSize: 12 }}>Job requirements not found in resume</p>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                              {group.missing.map((skill) => <span key={skill} style={{ padding: "5px 9px", borderRadius: 999, background: "var(--student-blue)", fontSize: 12 }}>{skill}</span>)}
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ marginTop: 18 }}>
                  <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>Keywords from the selected job description</h3>
                  {analysis.keywords.relevant_keywords.length ? (
                    <>
                      <p style={{ margin: "0 0 10px", color: "var(--student-muted)", fontSize: 13 }}>Text alignment: {analysis.keywords.match_score}% · presence does not indicate proficiency.</p>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
                        {[["Existing keywords", analysis.keywords.existing_keywords], ["Missing relevant keywords", analysis.keywords.missing_keywords]].map(([heading, items]) => (
                          <div key={heading}><strong style={{ fontSize: 14 }}>{heading}</strong><div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                            {items.length ? items.map((item) => <span key={item} style={{ padding: "5px 9px", borderRadius: 999, background: heading.startsWith("Existing") ? "var(--student-green-soft)" : "var(--student-blue)", fontSize: 12 }}>{item}</span>) : <span style={{ color: "var(--student-muted)", fontSize: 13 }}>None detected</span>}
                          </div></div>
                        ))}
                      </div>
                      <p style={{ margin: "10px 0 0", color: "var(--student-muted)", fontSize: 12 }}>{analysis.keywords.note}</p>
                    </>
                  ) : <p style={{ margin: 0, color: "var(--student-muted)", fontSize: 14 }}>Add a job description in Resume Optimization to see relevant, existing, and missing keywords.</p>}
                </div>
                <button type="button" onClick={() => setActiveSection("optimization")} style={{ ...buttonStyle, marginTop: 18 }}>Review AI content suggestions</button>
              </>
            ) : (
              <div style={{ marginTop: 18, padding: 16, borderRadius: 9, background: "var(--student-blue)", color: "var(--student-muted)", fontSize: 14 }}>
                No insights are loaded yet. Start an analysis from the Resume Optimization section to view your personalized report.
              </div>
            )}
          </section>
        </div>
      )}

        <section className="resume-optimization__saved" style={{ ...cardStyle, marginTop: 18 }}>
          <div className="resume-optimization__saved-heading">
            <div className="resume-optimization__saved-icon">
              <SavedVersionsIcon />
            </div>
            <div>
              <h2 className="resume-optimization__saved-title">Saved Resume Versions</h2>
              <p className="resume-optimization__saved-description">Keep separate, role-specific drafts and compare each against its original.</p>
            </div>
          </div>
          <span className="resume-optimization__saved-count">{versions.length} saved</span>
        {!versions.length ? (
          <div className="resume-optimization__saved-empty">
            <div className="resume-optimization__saved-folder" aria-hidden="true">
              <SavedVersionsIcon />
              <span>☆</span>
            </div>
            <p>Your saved versions will appear here after you create one.</p>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10, marginTop: 15 }}>
            {versions.map((version) => (
              <article key={version.version_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, padding: 13, border: "1px solid var(--student-border)", borderRadius: 9 }}>
                <div><strong>{version.name}</strong><p style={{ margin: "4px 0 0", color: "var(--student-muted)", fontSize: 13 }}>{version.target_role || "General resume"} · Updated {version.updated_at ? new Date(version.updated_at).toLocaleDateString() : "recently"}</p></div>
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                  <button type="button" onClick={() => loadVersion(version)} style={buttonStyle}>Edit</button>
                  <button type="button" onClick={() => handleCompare(version.version_id)} style={buttonStyle}>Compare</button>
                  <button type="button" onClick={() => handleDelete(version.version_id)} style={{ ...buttonStyle, color: "#a33434" }}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        )}
        {comparison && (
          <section className="resume-optimization__comparison" aria-live="polite" style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid var(--student-border)" }}>
            <h3 style={{ margin: "0 0 10px", fontSize: 17 }}>Before and after: {comparison.name}</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              {[["Before", comparison.before], ["After", comparison.after]].map(([label, scores]) => (
                <span key={label} style={{ padding: "9px 12px", borderRadius: 8, background: "var(--student-blue)", fontSize: 13 }}>
                  <strong>{label}</strong> · Quality {scores.quality_score}/100 · ATS {scores.ats_score}/100
                </span>
              ))}
            </div>
            <div style={{ display: "grid", gap: 7, maxHeight: 300, overflow: "auto" }}>
              {comparison.changes.length ? comparison.changes.map((change, index) => (
                <pre key={`${change.type}-${index}`} style={{ margin: 0, padding: "8px 10px", borderRadius: 6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontFamily: "inherit", fontSize: 13, background: change.type === "added" ? "#e5f4e9" : "#fceaea", color: change.type === "added" ? "#285c37" : "#8a3030" }}>
                  {change.type === "added" ? "+ " : "− "}{change.text}
                </pre>
              )) : <p style={{ margin: 0, color: "var(--student-muted)", fontSize: 14 }}>No content changes from the stored original.</p>}
            </div>
          </section>
        )}
        </section>
      </div>
    </main>
  );
}

export default ResumeOptimization;
