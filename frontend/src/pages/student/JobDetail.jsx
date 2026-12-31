import { useState, useEffect } from "react";
import { getJobDetail, applyToJob, analyzeJobFit } from "../../services/jobService";
import { getLatestResume } from "../../services/resumeService";
import { getCourseRecommendations } from "../../services/upskillingService";

const styles = {
  page: { padding: "32px 40px", fontFamily: "'Trebuchet MS', 'Segoe UI', sans-serif", background: "var(--student-canvas)", minHeight: "100vh" },
  backBtn: {
    padding: "6px 14px", borderRadius: 8, border: "1px solid var(--student-border)", background: "var(--student-surface)",
    fontSize: 15, fontWeight: 600, cursor: "pointer", color: "var(--student-ink)", marginBottom: 20,
  },
  loadingText: { textAlign: "center", color: "var(--student-muted)", padding: 40 },
  error: { color: "#bc6b5d", fontSize: 16, textAlign: "center", padding: 20 },

  headerRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 },
  title: { fontSize: 28, fontWeight: 850, margin: "0 0 4px", color: "var(--student-ink)" },
  meta: { fontSize: 16, color: "var(--student-muted)", margin: 0 },

  compatBox: { textAlign: "center", flexShrink: 0 },
  compatScore: (score) => ({
    fontSize: 40, fontWeight: 800, margin: 0,
    color: score >= 70 ? "var(--student-ink)" : score >= 40 ? "#b5964a" : "#bc6b5d",
  }),
  compatLabel: { fontSize: 14, color: "var(--student-muted)", margin: "2px 0 0", textTransform: "uppercase", letterSpacing: 0.5 },

  card: { background: "var(--student-surface)", borderRadius: 10, padding: 24, marginBottom: 16, border: "1px solid var(--student-border)", boxShadow: "0 5px 14px rgba(38,63,87,0.09)" },
  sectionTitle: { fontSize: 17, fontWeight: 700, margin: "0 0 10px", color: "var(--student-ink)" },
  bodyText: { fontSize: 16, color: "var(--student-muted)", lineHeight: 1.7, margin: 0 },

  skillsRow: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 6 },
  skillChipMatched: {
    background: "var(--student-blue)", border: "1px solid var(--student-border)", color: "var(--student-ink)",
    fontSize: 14, fontWeight: 600, padding: "5px 12px", borderRadius: 8,
  },
  skillChipMissing: {
    background: "#f3e5e1", border: "1px solid #e1c2bb", color: "#9b4d57",
    fontSize: 14, fontWeight: 600, padding: "5px 12px", borderRadius: 8,
  },
  recommendationCard: {
    background: "var(--student-blue)",
    border: "1px solid var(--student-border)",
    borderRadius: 10,
    padding: 16,
    marginTop: 14,
  },
  recommendationSkill: {
    color: "var(--student-ink)",
    fontSize: 15,
    fontWeight: 750,
    margin: "0 0 10px",
  },
  courseList: { display: "grid", gap: 10 },
  courseLink: {
    display: "block",
    padding: "12px 14px",
    borderRadius: 8,
    border: "1px solid var(--student-border)",
    background: "var(--student-surface)",
    color: "var(--student-ink)",
    textDecoration: "none",
  },
  courseTitle: { display: "block", fontSize: 14, fontWeight: 700, marginBottom: 4 },
  courseProvider: { display: "block", fontSize: 12, color: "var(--student-muted)" },
  recommendationMessage: { fontSize: 13, color: "var(--student-muted)", margin: "8px 0 0" },

  applyBtn: {
    width: "100%", padding: "13px", borderRadius: 10, border: "none",
    background: "var(--student-primary)", color: "#ffffff",
    fontSize: 16, fontWeight: 700, cursor: "pointer",
  },
  simulationBtn: {
    width: "100%", padding: "13px", borderRadius: 10, border: "1px solid var(--student-primary)",
    background: "var(--student-blue)", color: "var(--student-ink)", fontSize: 16, fontWeight: 700, cursor: "pointer", marginBottom: 10,
  },
  applyBtnDisabled: {
    width: "100%", padding: "13px", borderRadius: 10, border: "1px solid var(--student-border)",
    background: "var(--student-blue)", color: "var(--student-ink)", fontSize: 16, fontWeight: 700, cursor: "default",
  },
  applyError: { color: "#bc6b5d", fontSize: 16, textAlign: "center", marginTop: 10 },
};

function JobDetail({ jobId, student, onBack, onStartSimulation }) {
  const [job, setJob] = useState(null);
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState("");
  const [courseRecommendations, setCourseRecommendations] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(false);
  const [coursesError, setCoursesError] = useState("");
  const [fitAnalysis, setFitAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      getJobDetail(jobId, student.student_id),
      getLatestResume(student.student_id),
    ])
      .then(([jobData, resumeData]) => {
        setJob(jobData);
        setResume(resumeData);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [jobId, student.student_id]);

  useEffect(() => {
    const recommendedSkills = fitAnalysis?.skills_to_learn?.length
      ? fitAnalysis.skills_to_learn
      : (job?.missing_skills || []);
    if (!job || recommendedSkills.length === 0) {
      setCourseRecommendations([]);
      setCoursesError("");
      return;
    }

    let active = true;
    setCoursesLoading(true);
    setCoursesError("");

    Promise.all(
      recommendedSkills.map(async (skill) => {
        try {
          const courses = await getCourseRecommendations(skill);
          return { skill, courses };
        } catch (recommendationError) {
          return { skill, courses: [], error: recommendationError.message };
        }
      })
    ).then((recommendations) => {
      if (!active) return;
      setCourseRecommendations(recommendations);
      if (recommendations.some((item) => item.error)) {
        setCoursesError("Some course recommendations could not be loaded.");
      }
    }).finally(() => {
      if (active) setCoursesLoading(false);
    });

    return () => {
      active = false;
    };
  }, [job, fitAnalysis]);

  const handleApply = async () => {
    if (!job.simulation_completed) {
      setError("Complete the career simulation for this job before applying.");
      return;
    }
    if (!resume) {
      setError("Please upload a resume before applying.");
      return;
    }
    setApplying(true);
    setError("");
    try {
      await applyToJob(student.student_id, resume.resume_id, jobId);
      setApplied(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setApplying(false);
    }
  };

  const handleAnalyze = async () => {
    setAnalysisLoading(true);
    setError("");
    try {
      setFitAnalysis(await analyzeJobFit(jobId, student.student_id));
    } catch (analysisError) {
      setError(analysisError.message);
    } finally {
      setAnalysisLoading(false);
    }
  };

  if (loading) {
    return <div style={styles.page}><p style={styles.loadingText}>Loading job details...</p></div>;
  }
  if (!job) {
    return <div style={styles.page}><p style={styles.error}>Job not found.</p></div>;
  }

  return (
    <div style={styles.page}>
      <button style={styles.backBtn} onClick={onBack}>← Back to Career Opportunities</button>

      <div style={styles.headerRow}>
        <div>
          <p style={styles.title}>{job.job_title}</p>
          <p style={styles.meta}>{job.location} · {job.job_type} · {job.salary}</p>
        </div>
        <div style={styles.compatBox}>
          <p style={styles.compatScore(job.compatibility_score)}>{job.compatibility_score}%</p>
          <p style={styles.compatLabel}>{job.match_label || "Skill"} match</p>
        </div>
      </div>

      <div style={styles.card}>
        <p style={styles.sectionTitle}>Job description</p>
        <p style={styles.bodyText}>{job.job_description}</p>
      </div>

      <div style={styles.card}>
        <p style={styles.sectionTitle}>Job Scope / Responsibilities</p>
        <p style={styles.bodyText}>{job.job_scope || job.responsibilities}</p>
      </div>

      <div style={styles.card}>
        <p style={styles.sectionTitle}>Fit analysis</p>
        <button type="button" style={styles.simulationBtn} onClick={handleAnalyze} disabled={analysisLoading}>
          {analysisLoading ? "Analyzing..." : "Analyze fit"}
        </button>
        {fitAnalysis && (
          <div>
            <p style={styles.bodyText}>{fitAnalysis.fit_summary}</p>
            {fitAnalysis.requirement_matches?.length > 0 && (
              <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
                <thead><tr><th align="left">Requirement</th><th align="left">Evidence</th><th>Strength</th></tr></thead>
                <tbody>
                  {fitAnalysis.requirement_matches.map((item, index) => (
                    <tr key={`${item.requirement}-${index}`}>
                      <td style={{ padding: 6 }}>{item.requirement}</td>
                      <td style={{ padding: 6 }}>{item.evidence}</td>
                      <td style={{ padding: 6 }}>{item.strength}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {fitAnalysis.gaps?.length > 0 && <><p style={styles.sectionTitle}>Gaps</p>{fitAnalysis.gaps.map((gap, index) => <p style={styles.bodyText} key={index}>{gap.gap}: {gap.quick_action}</p>)}</>}
            {fitAnalysis.skills_to_learn?.length > 0 && <><p style={styles.sectionTitle}>Skills to learn</p><p style={styles.bodyText}>{fitAnalysis.skills_to_learn.join(", ")}</p></>}
          </div>
        )}
      </div>

      <div style={styles.card}>
        <p style={styles.sectionTitle}>Skill match breakdown</p>
        {job.matched_skills.length > 0 && (
          <div style={styles.skillsRow}>
            {job.matched_skills.map((s) => <span key={s} style={styles.skillChipMatched}>✓ {s}</span>)}
          </div>
        )}
        {job.missing_skills.length > 0 && (
          <div style={styles.skillsRow}>
            {job.missing_skills.map((s) => <span key={s} style={styles.skillChipMissing}>✗ {s}</span>)}
          </div>
        )}
        {job.missing_skills.length > 0 && (
          <div>
            <p style={styles.sectionTitle}>Recommended courses for missing skills</p>
            {coursesLoading && <p style={styles.recommendationMessage}>Loading course recommendations...</p>}
            {coursesError && <p style={styles.applyError}>{coursesError}</p>}
            {!coursesLoading && courseRecommendations.map((recommendation) => (
              <section key={recommendation.skill} style={styles.recommendationCard}>
                <p style={styles.recommendationSkill}>{recommendation.skill}</p>
                {recommendation.courses.length > 0 ? (
                  <div style={styles.courseList}>
                    {recommendation.courses.map((course, index) => (
                      course.course_url ? (
                        <a
                          key={`${recommendation.skill}-${course.course_title}-${index}`}
                          style={styles.courseLink}
                          href={course.course_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span style={styles.courseTitle}>{course.course_title}</span>
                          <span style={styles.courseProvider}>{course.provider || "Course provider"}</span>
                        </a>
                      ) : (
                        <div
                          key={`${recommendation.skill}-${course.course_title}-${index}`}
                          style={styles.courseLink}
                        >
                          <span style={styles.courseTitle}>{course.course_title}</span>
                          <span style={styles.courseProvider}>{course.provider || "Course provider"}</span>
                        </div>
                      )
                    ))}
                  </div>
                ) : (
                  <p style={styles.recommendationMessage}>No recommended course found for this skill yet.</p>
                )}
              </section>
            ))}
          </div>
        )}
      </div>

      <div style={{ marginTop: 20 }}>
        <button style={styles.simulationBtn} onClick={() => onStartSimulation(jobId)}>
          Take Simulation for This Job →
        </button>
        {applied ? (
          <div style={styles.applyBtnDisabled}>✓ Applied Successfully</div>
        ) : !job.simulation_completed ? (
          <button style={styles.applyBtnDisabled} disabled>
            Complete Simulation to Apply
          </button>
        ) : (
          <button style={styles.applyBtn} disabled={applying} onClick={handleApply}>
            {applying ? "Submitting Application..." : "Apply Now"}
          </button>
        )}
        {error && <p style={styles.applyError}>{error}</p>}
      </div>

    </div>
  );
}

export default JobDetail;