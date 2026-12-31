import { useState } from "react";
import { registerIndustry } from "../services/industryService";
import SystemDescriptor from "../components/SystemDescriptor";

const styles = {
	page: { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f4f6f5", fontFamily: "'Trebuchet MS', 'Segoe UI', sans-serif", padding: 20, boxSizing: "border-box" },
	card: { width: "100%", maxWidth: 620, background: "#ffffff", border: "1px solid #d5dfdb", borderRadius: 14, padding: "34px 32px", boxShadow: "0 10px 24px rgba(33,79,75,0.08)", boxSizing: "border-box" },
	brand: { display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 24, border: "none", background: "transparent", cursor: "pointer", width: "100%" },
	logo: { width: 38, height: 38, objectFit: "contain" },
	brandText: { color: "#26363e", fontSize: 22, fontWeight: 850 },
	heading: { color: "#26363e", fontSize: 24, margin: "0 0 6px" },
	subheading: { color: "#5a6870", fontSize: 13.5, margin: "0 0 22px" },
	label: { display: "block", color: "#34444d", fontSize: 12.5, fontWeight: 750, marginBottom: 6 },
	input: { width: "100%", height: 42, padding: "0 12px", marginBottom: 14, borderRadius: 8, border: "1px solid #c9d6d1", background: "#ffffff", color: "#26363e", fontSize: 13.5, boxSizing: "border-box" },
	fileInput: { width: "100%", marginBottom: 14, color: "#34444d", fontSize: 12.5 },
	row: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
	button: { width: "100%", minHeight: 46, marginTop: 8, border: "none", borderRadius: 8, background: "#246b61", color: "#ffffff", fontSize: 14, fontWeight: 750, cursor: "pointer" },
	error: { color: "#b42318", background: "#fce8e6", padding: "10px 12px", borderRadius: 8, fontSize: 12.5, margin: "14px 0 0" },
	footer: { textAlign: "center", color: "#587773", fontSize: 12.5, margin: "22px 0 0" },
	link: { border: "none", background: "transparent", color: "#246b61", fontWeight: 750, cursor: "pointer", padding: 0 },
};

function RegisterPageIndustry({ onBackToLogin, onHomeClick }) {
	const [form, setForm] = useState({ company_name: "", industry_sector: "", website_url: "", contact_person: "", phone_number: "", email: "" });
	const [logo, setLogo] = useState(null);
	const [error, setError] = useState("");
	const [submitted, setSubmitted] = useState(false);
	const [loading, setLoading] = useState(false);

	const update = (field) => (event) => {
		setForm((current) => ({ ...current, [field]: event.target.value }));
		setError("");
	};

	const updateLogo = (event) => {
		const file = event.target.files?.[0] || null;
		if (file && !["image/jpeg", "image/png"].includes(file.type)) {
			setError("Company logo must be a PNG or JPEG image.");
			event.target.value = "";
			setLogo(null);
			return;
		}
		if (file && file.size > 5 * 1024 * 1024) {
			setError("Company logo must be no larger than 5 MB.");
			event.target.value = "";
			setLogo(null);
			return;
		}
		setLogo(file);
		setError("");
	};

	const handleSubmit = async (event) => {
		event.preventDefault();
		if (!form.company_name.trim() || !form.industry_sector.trim() || !form.contact_person.trim() || !form.phone_number.trim() || !form.email.trim()) {
			setError("Company, sector, contact person, phone, and email are required.");
			return;
		}
		setLoading(true);
		try {
			const formData = new FormData();
			Object.entries(form).forEach(([field, value]) => formData.append(field, value));
			if (logo) formData.append("logo", logo);
			await registerIndustry(formData);
			setSubmitted(true);
		} catch (requestError) {
			setError(requestError.message || "Registration failed. Please try again.");
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="auth-page industry-auth-page" style={styles.page}>
			<form className="auth-card" style={styles.card} onSubmit={handleSubmit}>
				<button type="button" onClick={onHomeClick} title="Back to homepage" style={styles.brand}>
					<img src="/ai-cros-logo.png" alt="AI-CROS Logo" style={styles.logo} />
					<span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
						<span style={styles.brandText}>AI-CROS Industry</span>
						<SystemDescriptor color="#64748b" maxWidth={280} />
					</span>
				</button>
				{submitted ? (
					<div>
						<h1 className="auth-heading" style={styles.heading}>Registration submitted</h1>
						<p className="auth-subheading" style={styles.subheading}>Your account is pending admin approval. After approval, we will email you an activation link where you can set your password and activate the account.</p>
						<button className="auth-primary-button" type="button" style={styles.button} onClick={onBackToLogin}>Go to industry login</button>
					</div>
				) : (
					<>
						<h1 className="auth-heading" style={styles.heading}>Register your company</h1>
						<p className="auth-subheading" style={styles.subheading}>Create an industry partner profile to post opportunities and review student applicants.</p>
						<div className="auth-row" style={styles.row}>
							<div><label style={styles.label}>Company name *</label><input style={styles.input} value={form.company_name} onChange={update("company_name")} /></div>
							<div><label style={styles.label}>Industry sector *</label><input style={styles.input} value={form.industry_sector} onChange={update("industry_sector")} /></div>
						</div>
						<div className="auth-row" style={styles.row}>
							<div><label style={styles.label}>Contact person *</label><input style={styles.input} value={form.contact_person} onChange={update("contact_person")} /></div>
							<div><label style={styles.label}>Phone number *</label><input style={styles.input} value={form.phone_number} onChange={update("phone_number")} /></div>
						</div>
						<label style={styles.label}>Website URL</label>
						<input style={styles.input} value={form.website_url} onChange={update("website_url")} placeholder="https://company.com" />
						<label style={styles.label}>Company logo</label>
						<input type="file" accept="image/png,image/jpeg" style={styles.fileInput} onChange={updateLogo} />
						<label style={styles.label}>Email *</label>
						<input type="email" style={styles.input} value={form.email} onChange={update("email")} />
						<button className="auth-primary-button" type="submit" style={styles.button} disabled={loading}>{loading ? "Submitting..." : "Register Industry Partner"}</button>
						{error && <p style={styles.error} role="alert">{error}</p>}
						<p className="auth-footer" style={styles.footer}>Already registered? <button className="auth-link" type="button" style={styles.link} onClick={onBackToLogin}>Industry login</button></p>
					</>
				)}
			</form>
		</div>
	);
}

export default RegisterPageIndustry;
