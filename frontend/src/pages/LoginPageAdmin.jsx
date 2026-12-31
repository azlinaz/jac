import { useState } from "react";
import { loginAdmin } from "../services/adminService";
import SystemDescriptor from "../components/SystemDescriptor";

const styles = {
	page: { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f4f6f5", fontFamily: "'Inter', 'Segoe UI', sans-serif", padding: 20, boxSizing: "border-box" },
	layout: { width: "100%", maxWidth: 900, display: "grid", gridTemplateColumns: "0.9fr 1.1fr", background: "#ffffff", border: "1px solid #d5ddda", borderRadius: 14, overflow: "hidden", boxShadow: "0 8px 24px rgba(40,52,60,0.1)" },
	intro: { padding: 42, background: "#5d3b7c", color: "#ffffff", display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 430, boxSizing: "border-box" },
	brand: { display: "flex", alignItems: "center", gap: 10, border: "none", background: "transparent", color: "#ffffff", cursor: "pointer", padding: 0, fontSize: 21, fontWeight: 850, textAlign: "left" },
	logo: { width: 38, height: 38, objectFit: "contain" },
	eyebrow: { color: "#eee7f5", fontSize: 12, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase" },
	introTitle: { color: "#ffffff", fontFamily: "'Inter', 'Segoe UI', sans-serif", fontSize: 32, lineHeight: 1.12, margin: "12px 0" },
	introText: { color: "#f2edf6", fontSize: 14, lineHeight: 1.6, margin: 0 },
	form: { padding: "48px 44px", boxSizing: "border-box" },
	heading: { color: "#28343c", fontSize: 25, margin: "0 0 6px" },
	subheading: { color: "#5f6b73", fontSize: 13.5, margin: "0 0 24px" },
	label: { display: "block", color: "#34424a", fontSize: 12.5, fontWeight: 750, marginBottom: 6 },
	input: { width: "100%", height: 46, padding: "0 12px", marginBottom: 17, borderRadius: 8, border: "1px solid #d2d9d6", background: "#ffffff", color: "#28343c", fontSize: 13.5, boxSizing: "border-box" },
	button: { width: "100%", minHeight: 46, marginTop: 5, border: "none", borderRadius: 8, background: "#5d3b7c", color: "#ffffff", fontSize: 14, fontWeight: 750, cursor: "pointer" },
	error: { color: "#b42318", background: "#fce8e6", padding: "10px 12px", borderRadius: 8, fontSize: 12.5, margin: "14px 0 0", lineHeight: 1.45 },
	footer: { textAlign: "center", color: "#5f6b73", fontSize: 12.5, margin: "22px 0 0" },
	link: { border: "none", background: "transparent", color: "#5d3b7c", fontWeight: 750, cursor: "pointer", padding: 0 },
};

function LoginPageAdmin({ onLoginSuccess, onHomeClick }) {
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(false);

	const handleSubmit = async (event) => {
		event.preventDefault();
		setError("");
		if (!email.trim() || !password) {
			setError("Email and password are required.");
			return;
		}
		setLoading(true);
		try {
			const admin = await loginAdmin(email.trim(), password);
			onLoginSuccess(admin, "admin");
		} catch (requestError) {
			setError(requestError.message || "Admin login failed. Please check your credentials.");
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="auth-page admin-auth-page" style={styles.page}>
			<div className="auth-card auth-admin-layout" style={styles.layout}>
				<section className="auth-brand-panel" style={styles.intro}>
					<button type="button" onClick={onHomeClick} title="Back to homepage" style={styles.brand}>
						<img src="/ai-cros-logo.png" alt="AI-CROS Logo" style={styles.logo} />
						<span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
							<span>AI-CROS Admin</span>
							<SystemDescriptor color="#dbeafe" maxWidth={300} />
						</span>
					</button>
					<div>
						<span style={styles.eyebrow}>System Administration</span>
						<h1 style={styles.introTitle}>Keep the career network moving.</h1>
						<p style={styles.introText}>Review industry accounts, approve trusted partners, and maintain the platform from one focused workspace.</p>
					</div>
				</section>
				<form className="auth-form-panel" style={styles.form} onSubmit={handleSubmit}>
					<h2 className="auth-heading" style={styles.heading}>Admin sign in</h2>
					<p className="auth-subheading" style={styles.subheading}>Use your administrator credentials to continue.</p>
					<label style={styles.label}>Admin email</label>
					<input type="email" style={styles.input} value={email} onChange={(event) => { setEmail(event.target.value); setError(""); }} autoComplete="username" />
					<label style={styles.label}>Password</label>
					<input type="password" style={styles.input} value={password} onChange={(event) => { setPassword(event.target.value); setError(""); }} autoComplete="current-password" />
					<button className="auth-primary-button" type="submit" style={styles.button} disabled={loading}>{loading ? "Signing in..." : "Enter Admin Workspace"}</button>
					{error && <p style={styles.error} role="alert">{error}</p>}
					<p className="auth-footer" style={styles.footer}><button className="auth-link" type="button" style={styles.link} onClick={onHomeClick}>Back to homepage</button></p>
				</form>
			</div>
		</div>
	);
}

export default LoginPageAdmin;
