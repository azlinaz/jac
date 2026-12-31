import { useState } from "react";
import { createJob, updateJob } from "../../services/industryService";

const emptyForm = {
  job_title: "",
  job_description: "",
  job_scope: "",
  responsibilities: "",
  location: "",
  salary: "",
  job_type: "",
};

const styles = {
  page: { padding: "32px 40px", minHeight: "100vh" },
  title: { fontSize: 24, fontWeight: 800, margin: "0 0 4px" },
  subtitle: { fontSize: 14, color: "var(--industry-muted)", margin: "0 0 24px" },
  card: { background: "white", borderRadius: 16, padding: 24, maxWidth: 680 },
  label: { fontSize: 13, display: "block", marginBottom: 6, marginTop: 14 },
  input: { width: "100%", padding: "10px 12px", borderRadius: 8, fontSize: 14, boxSizing: "border-box" },
  textarea: { width: "100%", padding: "10px 12px", borderRadius: 8, fontSize: 14, boxSizing: "border-box", minHeight: 76, fontFamily: "inherit", resize: "vertical" },
  row: { display: "flex", gap: 12 },
  skillRow: { display: "flex", gap: 8, marginTop: 8, alignItems: "center" },
  addSkillBtn: { padding: "8px 14px", marginTop: 8, cursor: "pointer" },
  removeBtn: { padding: "7px 10px", border: "none", borderRadius: 8, background: "#fcebea", color: "#a83b35", cursor: "pointer" },
  submitBtn: { width: "100%", padding: "13px", marginTop: 20, cursor: "pointer" },
  success: { color: "#237356", fontSize: 13, marginTop: 12 },
  error: { color: "#a83b35", fontSize: 13, marginTop: 12 },
};

function PostJob({ industry, job = null, embedded = false, onCancel, onSaved }) {
  const [form, setForm] = useState(() => ({
    ...emptyForm,
    job_title: job?.job_title || "",
    job_description: job?.job_description || "",
    job_scope: job?.job_scope || job?.responsibilities || "",
    responsibilities: job?.responsibilities || "",
    location: job?.location || "",
    salary: job?.salary || "",
    job_type: job?.job_type || "",
  }));
  const [skills, setSkills] = useState(() => (
    job?.required_skills?.length
      ? job.required_skills.map((skill) => ({
        skill_name: skill.skill_name || "",
        proficiency_level: skill.proficiency_level || "",
      }))
      : [{ skill_name: "", proficiency_level: "" }]
  ));
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const updateSkill = (index, field) => (event) => {
    setSkills((current) => current.map((skill, i) => (
      i === index ? { ...skill, [field]: event.target.value } : skill
    )));
  };
  const addSkillRow = () => setSkills((current) => [...current, { skill_name: "", proficiency_level: "" }]);
  const removeSkillRow = (index) => setSkills((current) => current.filter((_, i) => i !== index));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.job_title.trim()) {
      setError("Job title is required.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...form,
        required_skills: skills
          .filter((skill) => skill.skill_name.trim())
          .map((skill) => ({
            skill_name: skill.skill_name.trim(),
            proficiency_level: skill.proficiency_level.trim() || null,
          })),
      };
      const savedJob = job
        ? await updateJob(job.job_id, industry.industry_id, payload)
        : await createJob({ industry_id: industry.industry_id, ...payload });

      if (onSaved) {
        onSaved(savedJob);
        return;
      }

      setSuccess(true);
      setForm(emptyForm);
      setSkills([{ skill_name: "", proficiency_level: "" }]);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={embedded ? "industry-job-form-embedded" : "industry-page"} style={!embedded ? styles.page : undefined}>
      <header className="industry-header">
        <div>
          <h1 id="industry-job-form-title" style={styles.title}>{job ? "Edit Job" : "Post a Job"}</h1>
          <p style={styles.subtitle}>
            {job ? "Update the details students see on this job listing." : "Create a new job listing for students to apply to."}
          </p>
        </div>
        {embedded && onCancel && (
          <button type="button" className="industry-secondary-button" onClick={onCancel}>Cancel</button>
        )}
      </header>

      <form className="industry-card" style={styles.card} onSubmit={handleSubmit}>
        <label style={styles.label} htmlFor="industry-job-title">Job title *</label>
        <input id="industry-job-title" style={styles.input} value={form.job_title} onChange={update("job_title")} placeholder="Junior Full Stack Developer" required />

        <label style={styles.label} htmlFor="industry-job-description">Job description</label>
        <textarea id="industry-job-description" style={styles.textarea} value={form.job_description} onChange={update("job_description")} />

        <label style={styles.label} htmlFor="industry-job-scope">Job Scope / Responsibilities</label>
        <textarea id="industry-job-scope" style={styles.textarea} value={form.job_scope} onChange={update("job_scope")} />

        <div className="industry-row" style={styles.row}>
          <div style={{ flex: 1 }}>
            <label style={styles.label} htmlFor="industry-job-location">Location</label>
            <input id="industry-job-location" style={styles.input} value={form.location} onChange={update("location")} placeholder="Kuala Lumpur" />
          </div>
          <div style={{ flex: 1 }}>
            <label style={styles.label} htmlFor="industry-job-type">Job type</label>
            <input id="industry-job-type" style={styles.input} value={form.job_type} onChange={update("job_type")} placeholder="Hybrid / Remote / On-site" />
          </div>
        </div>

        <label style={styles.label} htmlFor="industry-job-salary">Salary</label>
        <input id="industry-job-salary" style={styles.input} value={form.salary} onChange={update("salary")} placeholder="RM 3,000 - 4,000" />

        <label style={styles.label}>Required skills <span style={{ color: "var(--industry-muted)", fontWeight: 400 }}>(optional — AI will suggest them if empty)</span></label>
        {skills.map((skill, index) => (
          <div key={index} style={styles.skillRow}>
            <input aria-label={`Required skill ${index + 1}`} style={styles.input} value={skill.skill_name} onChange={updateSkill(index, "skill_name")} placeholder="e.g. React" />
            <input aria-label={`Proficiency for skill ${index + 1}`} style={styles.input} value={skill.proficiency_level} onChange={updateSkill(index, "proficiency_level")} placeholder="Basic / Intermediate" />
            {skills.length > 1 && (
              <button type="button" style={styles.removeBtn} onClick={() => removeSkillRow(index)} aria-label={`Remove skill ${index + 1}`}>Remove</button>
            )}
          </div>
        ))}
        <button type="button" className="industry-secondary-button" style={styles.addSkillBtn} onClick={addSkillRow}>+ Add another skill</button>

        <button type="submit" className="industry-primary-button" style={styles.submitBtn} disabled={loading}>
          {loading ? "Saving..." : job ? "Save changes" : "Post job"}
        </button>
        {success && <p role="status" style={styles.success}>Job posted successfully.</p>}
        {error && <p role="alert" style={styles.error}>{error}</p>}
      </form>
    </div>
  );
}

export default PostJob;
