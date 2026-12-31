import { useEffect, useState } from "react";
import { getMyApplications } from "../../services/jobService";
import "./MyApplications.css";

function BriefcaseIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="7" y="15" width="34" height="25" rx="4" stroke="currentColor" strokeWidth="2.8" />
      <path d="M17 15v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M7 25h34M20 24v4h8v-4" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RoleIcon({ jobTitle }) {
  const title = jobTitle?.toLowerCase() || "";

  if (title.includes("data") || title.includes("analyst")) {
    return (
      <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M9 39h31M13 35V26h6v9M23 35V18h6v17M33 35V10h6v25" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m11 20 9-7 7 3 10-9M32 7h5v5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (title.includes("developer") || title.includes("engineer") || title.includes("software")) {
    return (
      <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="m16 15-10 9 10 9M32 15l10 9-10 9M28 11l-8 26" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="8" y="10" width="32" height="25" rx="3" stroke="currentColor" strokeWidth="2.8" />
      <path d="M4 40h40M17 35l-2 5m16-5 2 5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M6.5 3v4M13.5 3v4M3 9h14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function CompanyIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3" y="7" width="14" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M7 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 11h14M8 10.5v2h4v-2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StatusIcon({ status }) {
  if (status === "Accepted") {
    return (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <circle cx="10" cy="10" r="8" fill="currentColor" />
        <path d="m6 10 2.5 2.5L14 7" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (status === "Under Review") {
    return (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M7 2h6M7 18h6M6 3.5h8v2.2a3.7 3.7 0 0 1-1.6 3L10 10l2.4 1.3a3.7 3.7 0 0 1 1.6 3V17H6v-2.7a3.7 3.7 0 0 1 1.6-3L10 10 7.6 8.7a3.7 3.7 0 0 1-1.6-3V3.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M10 5.5V10l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ApplicationIllustration() {
  return (
    <div className="applications-hero__art" aria-hidden="true">
      <div className="applications-hero__document">
        <span className="applications-hero__avatar" />
        <span className="applications-hero__line applications-hero__line--short" />
        <span className="applications-hero__line" />
        <span className="applications-hero__line applications-hero__line--wide" />
        <span className="applications-hero__line" />
        <span className="applications-hero__line applications-hero__line--wide" />
      </div>
      <svg className="applications-hero__search" viewBox="0 0 64 64" fill="none">
        <circle cx="27" cy="27" r="17" stroke="currentColor" strokeWidth="7" />
        <path d="m40 40 17 17" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
      </svg>
      <span className="applications-hero__spark applications-hero__spark--left" />
      <span className="applications-hero__spark applications-hero__spark--right" />
    </div>
  );
}

function formatAppliedDate(value) {
  if (!value) return "Date not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date not available";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getStatusLabel(value) {
  const status = value?.trim().toLowerCase();
  if (status === "approved" || status === "accepted") return "Accepted";
  if (status === "under review" || status === "in review") return "Under Review";
  if (status === "pending") return "Pending";
  if (status === "rejected") return "Rejected";
  return value?.trim() || "Status unavailable";
}

function MyApplications({ student }) {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    getMyApplications(student.student_id)
      .then((data) => {
        if (active) {
          setApplications(data);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Failed to load your applications.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [student.student_id]);

  return (
    <main className="my-applications">
      <div className="my-applications__inner">
        <header className="applications-hero">
          <div className="applications-hero__copy">
            <div className="applications-hero__icon">
              <BriefcaseIcon />
            </div>
            <div>
              <h1 className="applications-hero__title">My Applications</h1>
              <p className="applications-hero__description">
                Track the status of jobs you have applied for.
              </p>
            </div>
          </div>
          <ApplicationIllustration />
        </header>

        {loading ? (
          <p className="applications-message" role="status">Loading your applications...</p>
        ) : error ? (
          <p className="applications-message applications-message--error" role="alert">{error}</p>
        ) : applications.length === 0 ? (
          <p className="applications-message">You haven&apos;t applied to any jobs yet.</p>
        ) : (
          <section className="applications-list" aria-label="Submitted job applications">
            {applications.map((application) => {
              const status = getStatusLabel(application.application_status);
              const statusClass = status.toLowerCase().replace(/\s+/g, "-");

              return (
                <article className="application-card" key={application.application_id}>
                  <div className={`application-card__icon application-card__icon--${statusClass}`}>
                    <RoleIcon jobTitle={application.job_title} />
                  </div>
                  <div className="application-card__divider" aria-hidden="true" />
                  <div className="application-card__details">
                    <h2 className="application-card__title">{application.job_title || "Untitled role"}</h2>
                    <div className="application-card__metadata">
                      <span className="application-card__meta">
                        <CompanyIcon />
                        {application.company_name || "Company not listed"}
                      </span>
                      <span className="application-card__meta-divider" aria-hidden="true" />
                      <span className="application-card__meta">
                        <CalendarIcon />
                        Applied on {formatAppliedDate(application.applied_at)}
                      </span>
                    </div>
                  </div>
                  <span className={`application-status application-status--${statusClass}`}>
                    <StatusIcon status={status} />
                    {status}
                  </span>
                  <span className="application-card__arrow" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none">
                      <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </main>
  );
}

export default MyApplications;
