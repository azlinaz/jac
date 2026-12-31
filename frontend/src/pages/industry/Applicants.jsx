import { useEffect, useMemo, useState } from "react";
import { getApplicants, updateApplicationStatus } from "../../services/industryService";
import { getEmployabilityPortfolio } from "../../services/portfolioService";
import Pagination from "../../components/Pagination";

const PAGE_SIZE = 30;

const styles = {
  page: { padding: "28px 40px", minHeight: "100vh" },
  header: { marginBottom: 22 },
  title: { fontSize: 26, fontWeight: 850, margin: "0 0 5px", color: "var(--industry-ink)" },
  subtitle: { fontSize: 14, color: "var(--industry-muted)", margin: 0 },
  summary: { display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 18 },
  summaryCard: { flex: "1 1 160px", padding: "16px 18px" },
  summaryValue: { display: "block", color: "var(--industry-ink)", fontSize: 24, fontWeight: 850 },
  summaryLabel: { color: "var(--industry-muted)", fontSize: 12, fontWeight: 700 },
  list: { display: "grid", gap: 12 },
  card: { padding: "16px 18px" },
  cardContent: {},
  name: { fontSize: 15, fontWeight: 800, margin: 0, color: "var(--industry-ink)" },
  jobTitle: { fontSize: 13, color: "var(--industry-muted)", margin: "4px 0 0" },
  statusLabel: { display: "grid", gap: 5, color: "var(--industry-muted)", fontSize: 11, fontWeight: 750 },
  select: { minWidth: 140, padding: "9px 11px", borderRadius: 8, border: "1px solid var(--industry-border)", color: "var(--industry-ink)", background: "#fff", font: "inherit", fontSize: 13, fontWeight: 700 },
  error: { margin: "0 0 14px", padding: "11px 14px", border: "1px solid #e7c7c3", borderRadius: 9, background: "#fff8f7", color: "#a83b35", fontSize: 13 },
  empty: { padding: 28, textAlign: "center", color: "var(--industry-muted)" },
  loading: { padding: 40, textAlign: "center", color: "var(--industry-muted)" },
  filters: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 18 },
  filterLabel: { display: "grid", gap: 6, color: "var(--industry-muted)", fontSize: 11, fontWeight: 750 },
  input: { width: "100%", padding: "10px 11px", borderRadius: 8, border: "1px solid var(--industry-border)", color: "var(--industry-ink)", background: "#fff", font: "inherit", fontSize: 13, boxSizing: "border-box" },
  actions: { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" },
  portfolioBtn: { padding: "9px 12px", borderRadius: 8, border: "1px solid var(--industry-primary)", background: "#fff", color: "var(--industry-primary)", fontWeight: 750, cursor: "pointer" },
  overlay: { position: "fixed", inset: 0, zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "rgba(30, 45, 42, 0.58)" },
  modal: { width: "min(760px, 100%)", maxHeight: "90vh", overflowY: "auto", padding: 24, borderRadius: 14, background: "#fff", boxShadow: "0 18px 50px rgba(16, 44, 40, 0.25)" },
  modalHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 18 },
  modalTitle: { margin: 0, color: "var(--industry-ink)", fontSize: 22 },
  modalMeta: { margin: "5px 0 0", color: "var(--industry-muted)", fontSize: 13 },
  closeBtn: { border: "none", background: "transparent", color: "var(--industry-muted)", fontSize: 24, cursor: "pointer", lineHeight: 1 },
  portfolioSection: { padding: "16px", marginTop: 12, border: "1px solid var(--industry-border)", borderRadius: 10, background: "var(--industry-soft)" },
  portfolioHeading: { margin: "0 0 9px", color: "var(--industry-ink)", fontSize: 15 },
  portfolioText: { margin: 0, color: "var(--industry-muted)", fontSize: 13, lineHeight: 1.55 },
  chips: { display: "flex", flexWrap: "wrap", gap: 8 },
  chip: { padding: "6px 10px", borderRadius: 999, background: "#fff", border: "1px solid var(--industry-border)", color: "var(--industry-ink)", fontSize: 12 },
  portfolioList: { margin: 0, paddingLeft: 18, color: "var(--industry-muted)", fontSize: 13, lineHeight: 1.55 },
  portfolioLink: { color: "var(--industry-primary)", fontWeight: 700 },
};

function Applicants({ industry }) {
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingApplicationId, setUpdatingApplicationId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [jobFilter, setJobFilter] = useState("");
  const [selectedPortfolio, setSelectedPortfolio] = useState(null);
  const [page, setPage] = useState(1);
  const [portfolioLoading, setPortfolioLoading] = useState(false);
  const [portfolioError, setPortfolioError] = useState("");

  useEffect(() => {
    let active = true;
    getApplicants(industry.industry_id)
      .then((data) => {
        if (active) setApplicants(Array.isArray(data) ? data : []);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load applicants.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [industry.industry_id]);

  const handleStatusChange = async (applicationId, newStatus) => {
    setError("");
    setUpdatingApplicationId(applicationId);
    try {
      await updateApplicationStatus(applicationId, newStatus);
      setApplicants((current) => current.map((applicant) => (
        applicant.application_id === applicationId
          ? { ...applicant, application_status: newStatus }
          : applicant
      )));
    } catch (statusError) {
      setError(statusError.message || "Unable to update application status.");
    } finally {
      setUpdatingApplicationId(null);
    }
  };

  const handleViewPortfolio = async (applicant) => {
    setPortfolioLoading(true);
    setPortfolioError("");
    setSelectedPortfolio({ student_name: applicant.student_name });
    try {
      const portfolio = await getEmployabilityPortfolio(applicant.student_id);
      setSelectedPortfolio({ ...portfolio, student_name: applicant.student_name });
    } catch (loadError) {
      setPortfolioError(loadError.message || "Unable to load this student's portfolio.");
    } finally {
      setPortfolioLoading(false);
    }
  };

  const jobOptions = useMemo(
    () => [...new Set(applicants.map((applicant) => applicant.job_title).filter(Boolean))].sort(),
    [applicants]
  );

  const filteredApplicants = useMemo(() => {
    const query = search.trim().toLowerCase();
    return applicants.filter((applicant) => {
      const matchesSearch = !query
        || `${applicant.student_name} ${applicant.job_title}`.toLowerCase().includes(query);
      const matchesStatus = !statusFilter || applicant.application_status === statusFilter;
      const matchesJob = !jobFilter || applicant.job_title === jobFilter;
      return matchesSearch && matchesStatus && matchesJob;
    });
  }, [applicants, search, statusFilter, jobFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredApplicants.length / PAGE_SIZE));
  const visibleApplicants = filteredApplicants.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, jobFilter]);

  if (loading) {
    return <main className="industry-page" style={styles.page}><p style={styles.loading}>Loading applicants...</p></main>;
  }

  const pendingCount = applicants.filter((applicant) => applicant.application_status === "Pending").length;
  const approvedCount = applicants.filter((applicant) => applicant.application_status === "Approved").length;
  const rejectedCount = applicants.filter((applicant) => applicant.application_status === "Rejected").length;

  return (
    <main className="industry-page industry-applicants-page" style={styles.page}>
      <header className="industry-header" style={styles.header}>
        <div>
          <h1 style={styles.title}>Applicants</h1>
          <p style={styles.subtitle}>Review student applications across your job listings and update their status.</p>
        </div>
      </header>

      {error && <p role="alert" style={styles.error}>{error}</p>}

      <div style={styles.summary}>
        {[
          ["Total applicants", applicants.length, "#318b7e"],
          ["Pending review", pendingCount, "#c18a2f"],
          ["Approved", approvedCount, "#368264"],
          ["Rejected", rejectedCount, "#bc6d5f"],
        ].map(([label, count, accent]) => (
          <div className="industry-card" style={{ ...styles.summaryCard, borderTop: `3px solid ${accent}` }} key={label}>
            <strong style={{ ...styles.summaryValue, color: accent }}>{count}</strong>
            <span style={styles.summaryLabel}>{label}</span>
          </div>
        ))}
      </div>

      <div style={styles.filters}>
        <label style={styles.filterLabel}>
          Search applicants
          <input
            style={styles.input}
            type="search"
            placeholder="Student name or job title"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label style={styles.filterLabel}>
          Application status
          <select style={styles.input} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </label>
        <label style={styles.filterLabel}>
          Job listing
          <select style={styles.input} value={jobFilter} onChange={(event) => setJobFilter(event.target.value)}>
            <option value="">All jobs</option>
            {jobOptions.map((jobTitle) => <option key={jobTitle} value={jobTitle}>{jobTitle}</option>)}
          </select>
        </label>
      </div>

      {filteredApplicants.length === 0 ? (
        <section className="industry-card" style={styles.empty}>
          <h2 style={{ margin: "0 0 6px", color: "var(--industry-ink)", fontSize: 17 }}>
            {applicants.length === 0 ? "No applicants yet" : "No applicants match these filters"}
          </h2>
          <p style={{ margin: 0 }}>
            {applicants.length === 0
              ? "Student applications will appear here when they apply to your job listings."
              : "Try changing the search, status, or job filters."}
          </p>
        </section>
      ) : (
        <section style={styles.list} aria-label="Student applications">
          {visibleApplicants.map((applicant) => (
            <article className="industry-card" style={styles.card} key={applicant.application_id}>
              <div className="industry-applicants-card-content" style={styles.cardContent}>
                <div>
                  <p style={styles.name}>{applicant.student_name}</p>
                  <p style={styles.jobTitle}>Applied for: {applicant.job_title}</p>
                </div>
                <div style={styles.actions}>
                  <button type="button" style={styles.portfolioBtn} onClick={() => handleViewPortfolio(applicant)}>
                    View Portfolio
                  </button>
                  <label style={styles.statusLabel}>
                    Application status
                    <select
                      style={styles.select}
                      value={applicant.application_status}
                      disabled={updatingApplicationId === applicant.application_id}
                      onChange={(event) => handleStatusChange(applicant.application_id, event.target.value)}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Approved">Approved</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </label>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {selectedPortfolio && (
        <div style={styles.overlay} role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedPortfolio(null);
        }}>
          <section style={styles.modal} role="dialog" aria-modal="true" aria-labelledby="applicant-portfolio-title">
            <header style={styles.modalHeader}>
              <div>
                <h2 id="applicant-portfolio-title" style={styles.modalTitle}>
                  {selectedPortfolio.full_name || selectedPortfolio.student_name}
                </h2>
                <p style={styles.modalMeta}>
                  {[selectedPortfolio.programme, selectedPortfolio.email, selectedPortfolio.phone]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <button type="button" style={styles.closeBtn} aria-label="Close portfolio" onClick={() => setSelectedPortfolio(null)}>×</button>
            </header>

            {portfolioLoading ? (
              <p style={styles.loading}>Loading portfolio...</p>
            ) : portfolioError ? (
              <p role="alert" style={styles.error}>{portfolioError}</p>
            ) : (
              <>
                {selectedPortfolio.summary && (
                  <section style={styles.portfolioSection}>
                    <h3 style={styles.portfolioHeading}>Professional Summary</h3>
                    <p style={styles.portfolioText}>{selectedPortfolio.summary}</p>
                  </section>
                )}
                {selectedPortfolio.skills?.length > 0 && (
                  <section style={styles.portfolioSection}>
                    <h3 style={styles.portfolioHeading}>Technical Skills</h3>
                    <div style={styles.chips}>
                      {selectedPortfolio.skills.map((skill, index) => <span key={`${skill}-${index}`} style={styles.chip}>{skill}</span>)}
                    </div>
                  </section>
                )}
                {selectedPortfolio.projects?.length > 0 && (
                  <section style={styles.portfolioSection}>
                    <h3 style={styles.portfolioHeading}>Projects</h3>
                    <ul style={styles.portfolioList}>
                      {selectedPortfolio.projects.map((project, index) => (
                        <li key={`${project.name}-${index}`}>
                          <strong>{project.name || `Project ${index + 1}`}</strong>
                          {project.details ? ` — ${project.details}` : ""}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {selectedPortfolio.education?.length > 0 && (
                  <section style={styles.portfolioSection}>
                    <h3 style={styles.portfolioHeading}>Education</h3>
                    <ul style={styles.portfolioList}>
                      {selectedPortfolio.education.map((item, index) => (
                        <li key={`${item.institution}-${index}`}>
                          {[item.degree, item.field, item.institution].filter(Boolean).join(" · ")}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {selectedPortfolio.experience?.length > 0 && (
                  <section style={styles.portfolioSection}>
                    <h3 style={styles.portfolioHeading}>Experience</h3>
                    <ul style={styles.portfolioList}>
                      {selectedPortfolio.experience.map((item, index) => (
                        <li key={`${item.company}-${index}`}>
                          {[item.position, item.company].filter(Boolean).join(" · ")}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {[selectedPortfolio.linkedin_url, selectedPortfolio.github_url, selectedPortfolio.portfolio_url]
                  .filter(Boolean).length > 0 && (
                  <section style={styles.portfolioSection}>
                    <h3 style={styles.portfolioHeading}>Profile Links</h3>
                    <div style={styles.chips}>
                      {[
                        ["LinkedIn", selectedPortfolio.linkedin_url],
                        ["GitHub", selectedPortfolio.github_url],
                        ["Portfolio", selectedPortfolio.portfolio_url],
                      ].filter(([, url]) => url).map(([label, url]) => (
                        <a key={label} style={styles.portfolioLink} href={url} target="_blank" rel="noopener noreferrer">{label}</a>
                      ))}
                      <Pagination page={page > pageCount ? pageCount : page} pageCount={pageCount} onPageChange={setPage} label="applicants" />
                    </div>
                  </section>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export default Applicants;
