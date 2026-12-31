import { useEffect, useState } from "react";
import {
  createSimulationTask,
  deleteSimulationTask,
  getJobsByIndustry,
  getSimulationTasksByIndustry,
  updateSimulationTask,
} from "../../services/industryService";

const emptyForm = {
  job_id: "",
  task_title: "",
  task_scenario: "",
  instructions: "",
  question_type: "Objective",
  correct_answer: "",
  evaluation_guide: "",
  task_level: "Beginner",
  time_limit_minutes: 10,
};

const styles = {
  page: { padding: "28px 40px", minHeight: "100vh" },
  title: { fontSize: 24, fontWeight: 800, margin: "0 0 4px" },
  subtitle: { fontSize: 14, color: "var(--industry-muted)", margin: "0 0 22px" },
  layout: { display: "grid", gridTemplateColumns: "minmax(320px, .85fr) minmax(0, 1.15fr)", alignItems: "start", gap: 18 },
  card: { padding: 22 },
  label: { fontSize: 13, display: "block", marginBottom: 6, marginTop: 14 },
  input: { width: "100%", padding: "10px 12px", borderRadius: 8, fontSize: 14, boxSizing: "border-box" },
  textarea: { width: "100%", padding: "10px 12px", borderRadius: 8, fontSize: 14, boxSizing: "border-box", minHeight: 76, fontFamily: "inherit", resize: "vertical" },
  select: { width: "100%", padding: "10px 12px", borderRadius: 8, fontSize: 14, boxSizing: "border-box", background: "#fff" },
  row: { display: "flex", gap: 12 },
  typeRow: { display: "flex", gap: 8, marginTop: 6 },
  typeButton: (active) => ({
    flex: 1,
    minHeight: 42,
    padding: "9px 10px",
    borderRadius: 8,
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 700,
    textAlign: "center",
    border: active ? "1.5px solid var(--industry-primary)" : "1px solid var(--industry-border)",
    background: active ? "var(--industry-soft)" : "#fff",
    color: active ? "var(--industry-primary)" : "var(--industry-muted)",
  }),
  submitButton: { width: "100%", padding: "12px", marginTop: 20, cursor: "pointer" },
  formActions: { display: "flex", gap: 10 },
  statusMessage: { fontSize: 13, margin: "12px 0 0" },
  error: { color: "#a83b35", fontSize: 13, margin: "12px 0 0" },
  list: { display: "grid", gap: 12 },
  taskCard: { padding: 18 },
  taskHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14 },
  taskTitle: { margin: "0 0 5px", fontSize: 17, fontWeight: 800, color: "var(--industry-ink)" },
  taskMeta: { margin: 0, fontSize: 13, color: "var(--industry-muted)" },
  badge: (status) => ({
    flexShrink: 0,
    borderRadius: 999,
    padding: "5px 10px",
    background: status === "Published" ? "var(--industry-soft)" : status === "Closed" ? "var(--industry-accent-coral)" : "var(--industry-accent-blue)",
    color: status === "Published" ? "var(--industry-ink)" : status === "Closed" ? "#8f5146" : "#3e5e72",
    fontSize: 11,
    fontWeight: 800,
  }),
  taskSummary: { margin: "12px 0 0", color: "var(--industry-muted)", fontSize: 13, lineHeight: 1.5 },
  taskActions: { display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 },
  actionButton: { minHeight: 34, padding: "7px 12px", cursor: "pointer", fontSize: 12 },
  deleteButton: { border: "1px solid #f0d7d4", borderRadius: 8, background: "#fff8f7", color: "#a83b35", fontWeight: 700 },
  taskDetails: { marginTop: 14, padding: 14, borderRadius: 10, background: "var(--industry-soft)", color: "var(--industry-ink)", fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap" },
  detailLabel: { display: "block", margin: "10px 0 3px", fontSize: 11, fontWeight: 800, textTransform: "uppercase" },
  filters: { display: "grid", gap: 8, alignItems: "center", marginBottom: 12, padding: 10, border: "1px solid var(--industry-border)", borderRadius: 10, background: "var(--industry-surface)" },
  filterControl: { boxSizing: "border-box", width: "100%", minHeight: 36, padding: "8px 10px", border: "1px solid var(--industry-border)", borderRadius: 8, background: "#fff", color: "var(--industry-ink)", font: "inherit", fontSize: 12 },
  filterReset: { minHeight: 36, padding: "7px 10px", cursor: "pointer", fontSize: 12 },
  filterCount: { color: "var(--industry-muted)", fontSize: 11, whiteSpace: "nowrap" },
  emptyText: { fontSize: 13, color: "var(--industry-muted)", padding: 20, textAlign: "center" },
};

function PostSimulationTask({ industry }) {
  const [jobs, setJobs] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [expandedTaskId, setExpandedTaskId] = useState(null);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [jobsError, setJobsError] = useState("");
  const [tasksError, setTasksError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [taskSearch, setTaskSearch] = useState("");
  const [taskJobFilter, setTaskJobFilter] = useState("");
  const [taskStatusFilter, setTaskStatusFilter] = useState("");

  useEffect(() => {
    let active = true;
    getJobsByIndustry(industry.industry_id)
      .then((data) => {
        if (!active) return;
        setJobs(data);
        setForm((current) => ({
          ...current,
          job_id: current.job_id || (data.length ? String(data[0].job_id) : ""),
        }));
      })
      .catch((loadError) => {
        if (active) setJobsError(loadError.message || "Unable to load your jobs.");
      })
      .finally(() => {
        if (active) setJobsLoading(false);
      });

    getSimulationTasksByIndustry(industry.industry_id)
      .then((data) => {
        if (active) setTasks(Array.isArray(data) ? data : []);
      })
      .catch((loadError) => {
        if (active) setTasksError(loadError.message || "Unable to load simulation tasks.");
      })
      .finally(() => {
        if (active) setTasksLoading(false);
      });

    return () => {
      active = false;
    };
  }, [industry.industry_id]);

  const refreshTasks = async () => {
    setTasksError("");
    try {
      const data = await getSimulationTasksByIndustry(industry.industry_id);
      setTasks(Array.isArray(data) ? data : []);
    } catch (loadError) {
      setTasksError(loadError.message || "Unable to reload simulation tasks.");
    }
  };

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setError("");
    setSuccess("");
  };

  const resetForm = () => {
    setForm({ ...emptyForm, job_id: jobs.length ? String(jobs[0].job_id) : "" });
    setEditingTaskId(null);
    setError("");
    setSuccess("");
  };

  const startEditing = (task) => {
    setEditingTaskId(task.task_id);
    setForm({
      job_id: String(task.job_id),
      task_title: task.task_title || "",
      task_scenario: task.task_scenario || "",
      instructions: task.instructions || "",
      question_type: task.question_type || "Objective",
      correct_answer: task.correct_answer || "",
      evaluation_guide: task.evaluation_guide || "",
      task_level: task.task_level || "Beginner",
      time_limit_minutes: task.time_limit_minutes || 10,
    });
    setError("");
    setSuccess("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!form.job_id || !form.task_title.trim() || !form.instructions.trim()) {
      setError("Select a job and fill in the task title and instructions.");
      return;
    }
    if (form.question_type === "Objective" && !form.correct_answer.trim()) {
      setError("Objective questions need a correct answer.");
      return;
    }
    if (form.question_type === "Open-Ended" && !form.evaluation_guide.trim()) {
      setError("Open-ended questions need an evaluation guide.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        job_id: Number(form.job_id),
        task_title: form.task_title.trim(),
        task_scenario: form.task_scenario.trim() || null,
        instructions: form.instructions.trim(),
        question_type: form.question_type,
        correct_answer: form.question_type === "Objective" ? form.correct_answer.trim() : null,
        evaluation_guide: form.question_type === "Open-Ended" ? form.evaluation_guide.trim() : null,
        task_level: form.task_level,
        time_limit_minutes: Number(form.time_limit_minutes),
      };

      const successMessage = editingTaskId ? "Simulation task updated." : "Simulation task published.";
      if (editingTaskId) {
        await updateSimulationTask(editingTaskId, industry.industry_id, payload);
      } else {
        await createSimulationTask({ industry_id: industry.industry_id, ...payload });
      }
      await refreshTasks();
      resetForm();
      setSuccess(successMessage);
    } catch (submitError) {
      setError(submitError.message || "Unable to save the simulation task.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (task) => {
    if (!window.confirm(`Delete "${task.task_title}"? It will be closed and no longer available to students.`)) return;
    setTasksError("");
    setSuccess("");
    try {
      await deleteSimulationTask(task.task_id, industry.industry_id);
      setTasks((current) => current.map((item) => (
        item.task_id === task.task_id ? { ...item, task_status: "Closed" } : item
      )));
      if (editingTaskId === task.task_id) resetForm();
      setSuccess("Simulation task deleted from the published catalog.");
    } catch (deleteError) {
      setTasksError(deleteError.message || "Unable to delete the simulation task.");
    }
  };

  const taskJobs = [...new Map(tasks.map((task) => [String(task.job_id), task.job_title || `Job #${task.job_id}`])).entries()];
  const normalizedTaskSearch = taskSearch.trim().toLowerCase();
  const filteredTasks = tasks.filter((task) => {
    const matchesSearch = !normalizedTaskSearch || [
      task.task_title,
      task.task_scenario,
      task.instructions,
      task.job_title,
    ].some((value) => value?.toLowerCase().includes(normalizedTaskSearch));
    const matchesJob = !taskJobFilter || String(task.job_id) === taskJobFilter;
    const matchesStatus = !taskStatusFilter || task.task_status === taskStatusFilter;
    return matchesSearch && matchesJob && matchesStatus;
  });
  const hasTaskFilters = Boolean(taskSearch || taskJobFilter || taskStatusFilter);

  return (
    <div className="industry-page" style={styles.page}>
      <header className="industry-header">
        <div>
          <h1 style={styles.title}>Simulation Tasks</h1>
          <p style={styles.subtitle}>Create, review, and manage the assessment tasks attached to your job listings.</p>
        </div>
      </header>

      <div className="industry-simulation-layout" style={styles.layout}>
        <form className="industry-card" style={styles.card} onSubmit={handleSubmit}>
          <h2 style={{ margin: "0 0 4px", fontSize: 18, color: "var(--industry-ink)" }}>
            {editingTaskId ? "Edit simulation task" : "Add a simulation task"}
          </h2>
          {jobsLoading ? (
            <p style={styles.emptyText}>Loading your job listings...</p>
          ) : jobsError ? (
            <p role="alert" style={styles.error}>{jobsError}</p>
          ) : jobs.length === 0 ? (
            <p style={styles.emptyText}>Post a job first — simulation tasks are attached to a specific job listing.</p>
          ) : (
            <>
              <label style={styles.label} htmlFor="simulation-job">Job listing *</label>
              <select id="simulation-job" style={styles.select} value={form.job_id} onChange={update("job_id")} required>
                {jobs.map((job) => <option key={job.job_id} value={job.job_id}>{job.job_title}</option>)}
              </select>

              <label style={styles.label} htmlFor="simulation-task-title">Task title *</label>
              <input id="simulation-task-title" style={styles.input} value={form.task_title} onChange={update("task_title")} placeholder="e.g. Debug a REST API" required />

              <label style={styles.label} htmlFor="simulation-task-scenario">Scenario (optional context)</label>
              <textarea id="simulation-task-scenario" style={styles.textarea} value={form.task_scenario} onChange={update("task_scenario")} placeholder="Set the workplace situation for this question" />

              <label style={styles.label} htmlFor="simulation-task-instructions">Question / instructions *</label>
              <textarea id="simulation-task-instructions" style={styles.textarea} value={form.instructions} onChange={update("instructions")} placeholder="What should the student do?" required />

              <label style={styles.label}>Question type *</label>
              <div className="industry-type-row" style={styles.typeRow}>
                {["Objective", "Open-Ended"].map((type) => (
                  <button
                    type="button"
                    key={type}
                    className="industry-option-button"
                    aria-pressed={form.question_type === type}
                    style={styles.typeButton(form.question_type === type)}
                    onClick={() => setForm((current) => ({ ...current, question_type: type }))}
                  >
                    {type === "Objective" ? "Objective (right / wrong)" : "Open-ended (AI graded)"}
                  </button>
                ))}
              </div>

              {form.question_type === "Objective" ? (
                <>
                  <label style={styles.label} htmlFor="simulation-correct-answer">Correct answer *</label>
                  <input id="simulation-correct-answer" style={styles.input} value={form.correct_answer} onChange={update("correct_answer")} placeholder="Exact correct answer text" required />
                </>
              ) : (
                <>
                  <label style={styles.label} htmlFor="simulation-evaluation-guide">Evaluation guide *</label>
                  <textarea id="simulation-evaluation-guide" style={styles.textarea} value={form.evaluation_guide} onChange={update("evaluation_guide")} placeholder="What should a strong answer cover?" required />
                </>
              )}

              <div className="industry-row" style={{ ...styles.row, marginTop: 2 }}>
                <div style={{ flex: 1 }}>
                  <label style={styles.label} htmlFor="simulation-level">Difficulty level</label>
                  <select id="simulation-level" style={styles.select} value={form.task_level} onChange={update("task_level")}>
                    <option>Beginner</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={styles.label} htmlFor="simulation-time-limit">Time limit (minutes)</label>
                  <input id="simulation-time-limit" type="number" style={styles.input} value={form.time_limit_minutes} onChange={update("time_limit_minutes")} min={1} required />
                </div>
              </div>

              <div style={styles.formActions}>
                <button type="submit" className="industry-primary-button" style={styles.submitButton} disabled={loading}>
                  {loading ? "Saving..." : editingTaskId ? "Save changes" : "Publish task"}
                </button>
                {editingTaskId && (
                  <button type="button" className="industry-secondary-button" style={styles.submitButton} onClick={resetForm} disabled={loading}>
                    Cancel
                  </button>
                )}
              </div>
              {success && <p role="status" style={{ ...styles.statusMessage, color: "var(--industry-primary)" }}>{success}</p>}
              {error && <p role="alert" style={styles.error}>{error}</p>}
            </>
          )}
        </form>

        <section aria-label="Your simulation tasks">
          <div className="industry-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 style={{ ...styles.title, fontSize: 20 }}>Your tasks</h2>
              <p style={{ ...styles.subtitle, marginBottom: 0 }}>Published tasks can be practised by students. Deleted tasks are closed and hidden from the catalog.</p>
            </div>
            <button type="button" className="industry-secondary-button" style={styles.actionButton} onClick={refreshTasks} disabled={tasksLoading}>
              {tasksLoading ? "Loading..." : "Refresh"}
            </button>
          </div>

          {!tasksLoading && tasks.length > 0 && (
            <div className="industry-simulation-task-filters" style={styles.filters} role="search" aria-label="Filter simulation tasks">
              <input
                type="search"
                aria-label="Search simulation tasks"
                style={styles.filterControl}
                value={taskSearch}
                onChange={(event) => setTaskSearch(event.target.value)}
                placeholder="Search title or instructions"
              />
              <select
                aria-label="Filter tasks by job"
                style={styles.filterControl}
                value={taskJobFilter}
                onChange={(event) => setTaskJobFilter(event.target.value)}
              >
                <option value="">All job listings</option>
                {taskJobs.map(([jobId, title]) => <option key={jobId} value={jobId}>{title}</option>)}
              </select>
              <select
                aria-label="Filter tasks by status"
                style={styles.filterControl}
                value={taskStatusFilter}
                onChange={(event) => setTaskStatusFilter(event.target.value)}
              >
                <option value="">All statuses</option>
                {[...new Set(tasks.map((task) => task.task_status).filter(Boolean))].sort().map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
              <button
                type="button"
                className="industry-secondary-button"
                style={styles.filterReset}
                disabled={!hasTaskFilters}
                onClick={() => { setTaskSearch(""); setTaskJobFilter(""); setTaskStatusFilter(""); }}
              >
                Reset
              </button>
              <span style={styles.filterCount} aria-live="polite">
                Showing {filteredTasks.length} of {tasks.length}
              </span>
            </div>
          )}

          {tasksError && <p role="alert" style={styles.error}>{tasksError}</p>}
          {tasksLoading ? (
            <p style={styles.emptyText}>Loading simulation tasks...</p>
          ) : (
            <div style={styles.list}>
              {filteredTasks.map((task) => (
                <article className="industry-card" style={styles.taskCard} key={task.task_id}>
                  <div style={styles.taskHeader}>
                    <div>
                      <h3 style={styles.taskTitle}>{task.task_title}</h3>
                      <p style={styles.taskMeta}>{task.job_title || "Job listing"} · {task.question_type} · {task.task_level || "Unspecified level"} · {task.time_limit_minutes || 10} min</p>
                    </div>
                    <span style={styles.badge(task.task_status)}>{task.task_status}</span>
                  </div>
                  <p style={styles.taskSummary}>{task.task_scenario || task.instructions || "No scenario provided."}</p>
                  <div style={styles.taskActions}>
                    <button type="button" className="industry-secondary-button" style={styles.actionButton} onClick={() => setExpandedTaskId((current) => current === task.task_id ? null : task.task_id)}>
                      {expandedTaskId === task.task_id ? "Hide details" : "View details"}
                    </button>
                    <button type="button" className="industry-secondary-button" style={styles.actionButton} onClick={() => startEditing(task)}>
                      Edit
                    </button>
                    {task.task_status !== "Closed" && (
                      <button type="button" style={{ ...styles.actionButton, ...styles.deleteButton }} onClick={() => handleDelete(task)}>
                        Delete
                      </button>
                    )}
                  </div>
                  {expandedTaskId === task.task_id && (
                    <div style={styles.taskDetails}>
                      {task.task_scenario && <><strong style={styles.detailLabel}>Scenario</strong>{task.task_scenario}</>}
                      <strong style={styles.detailLabel}>Instructions</strong>
                      {task.instructions || "No instructions provided."}
                      {task.question_type === "Objective" && task.correct_answer && <><strong style={styles.detailLabel}>Correct answer</strong>{task.correct_answer}</>}
                      {task.question_type === "Open-Ended" && task.evaluation_guide && <><strong style={styles.detailLabel}>Evaluation guide</strong>{task.evaluation_guide}</>}
                    </div>
                  )}
                </article>
              ))}
              {tasks.length === 0 && !tasksError && (
                <div className="industry-card" style={styles.taskCard}>
                  <p style={styles.emptyText}>You have not created any simulation tasks yet.</p>
                </div>
              )}
              {tasks.length > 0 && filteredTasks.length === 0 && (
                <div className="industry-card" style={styles.taskCard}>
                  <p style={styles.emptyText}>No tasks match these filters.</p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default PostSimulationTask;
