import { useState } from "react";
import { register } from "../services/authService";
import SystemDescriptor from "../components/SystemDescriptor";

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "var(--student-surface)",
    fontFamily: "'Trebuchet MS', 'Segoe UI', sans-serif",
    padding: 20,
    boxSizing: "border-box",
  },
  card: {
    width: "100%",
    maxWidth: 520,
    background: "var(--student-surface)",
    border: "1px solid var(--student-border)",
    borderRadius: 12,
    padding: "36px 32px",
    boxShadow: "0 10px 24px rgba(6, 78, 59, 0.12)",
    boxSizing: "border-box",
  },
  brand: { textAlign: "center", marginBottom: 26 },
  logo: { width: 38, height: 38, objectFit: "contain", verticalAlign: "middle", marginRight: 10 },
  brandText: { color: "var(--student-ink)", fontSize: 22, fontWeight: 850, verticalAlign: "middle" },
  heading: { color: "var(--student-ink)", fontSize: 24, margin: "0 0 6px" },
  subheading: { color: "var(--student-muted)", fontSize: 13.5, margin: "0 0 24px" },
  label: { display: "block", color: "var(--student-ink)", fontSize: 12.5, fontWeight: 750, marginBottom: 6 },
  input: {
    width: "100%",
    height: 44,
    padding: "0 12px",
    marginBottom: 15,
    borderRadius: 8,
    border: "1px solid var(--student-border)",
    background: "var(--student-surface)",
    color: "var(--student-ink)",
    fontSize: 13.5,
    boxSizing: "border-box",
  },
  row: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
  button: {
    width: "100%",
    minHeight: 46,
    marginTop: 8,
    border: "none",
    borderRadius: 8,
    background: "var(--student-primary)",
    color: "#ffffff",
    fontSize: 14,
    fontWeight: 750,
    cursor: "pointer",
  },
  error: { color: "#b42318", background: "#fce8e6", padding: "10px 12px", borderRadius: 8, fontSize: 12.5, margin: "14px 0 0" },
  footer: { textAlign: "center", color: "var(--student-muted)", fontSize: 12.5, margin: "22px 0 0" },
  link: { border: "none", background: "transparent", color: "var(--student-ink)", fontWeight: 750, cursor: "pointer", padding: 0 },
};

function StudentRegisterPage({ onBackToLogin, onHomeClick }) {
  const [form, setForm] = useState({ matric_number: "", fullname: "", email: "", phone_number: "", programme: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.matric_number.trim() || !form.fullname.trim() || !form.email.trim()) {
      setError("Matric number, full name, and email are required.");
      return;
    }
    setLoading(true);
    try {
      await register({ ...form, phone_number: form.phone_number || null, programme: form.programme || null });
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page" style={styles.page}>
      <form className="auth-card" style={styles.card} onSubmit={handleSubmit}>
        <button type="button" onClick={onHomeClick} title="Back to homepage" style={{ ...styles.brand, border: "none", background: "transparent", cursor: "pointer" }}>
          <img src="/ai-cros-logo.png" alt="AI-CROS Logo" style={styles.logo} />
          <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start", gap: 2, verticalAlign: "middle" }}>
            <span style={styles.brandText}>AI-CROS</span>
            <SystemDescriptor color="var(--student-muted)" maxWidth={300} />
          </span>
        </button>
        {submitted ? (
          <div>
            <h1 className="auth-heading" style={styles.heading}>Check your UMPSA email</h1>
            <p className="auth-subheading" style={styles.subheading}>We sent a verification link to your UMPSA email. Open it to set your password and activate your account.</p>
            <button className="auth-primary-button" type="button" style={styles.button} onClick={onBackToLogin}>Go to student login</button>
          </div>
        ) : (
          <>
            <h1 className="auth-heading" style={styles.heading}>Create your student account</h1>
            <p className="auth-subheading" style={styles.subheading}>Build your profile and start your career readiness journey.</p>

        <div className="auth-row" style={styles.row}>
          <div><label style={styles.label}>Matric number *</label><input style={styles.input} value={form.matric_number} onChange={update("matric_number")} /></div>
          <div><label style={styles.label}>Programme</label><input style={styles.input} value={form.programme} onChange={update("programme")} /></div>
        </div>
        <label style={styles.label}>Full name *</label>
        <input style={styles.input} value={form.fullname} onChange={update("fullname")} />
        <label style={styles.label}>Email *</label>
        <input type="email" style={styles.input} value={form.email} onChange={update("email")} placeholder="student@adab.umpsa.edu.my" />
        <label style={styles.label}>Phone</label>
        <input style={styles.input} value={form.phone_number} onChange={update("phone_number")} />
            <button className="auth-primary-button" type="submit" style={styles.button} disabled={loading}>{loading ? "Creating account..." : "Create Student Account"}</button>
            {error && <p style={styles.error} role="alert">{error}</p>}
            <p className="auth-footer" style={styles.footer}>Already have an account? <button className="auth-link" type="button" style={styles.link} onClick={onBackToLogin}>Sign in</button></p>
          </>
        )}
      </form>
    </div>
  );
}

export default StudentRegisterPage;
