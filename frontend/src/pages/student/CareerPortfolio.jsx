import { useEffect, useState } from "react";
import { getEmployabilityPortfolio, getPortfolio } from "../../services/portfolioService";
import { applyToJob } from "../../services/jobService";
import "./CareerPortfolio.css";

function Icon({ name, size = 16 }) {
  const props = {
    className: "portfolio-icon",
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

  if (name === "person") return <svg {...props}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;
  if (name === "briefcase") return <svg {...props}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 12h18M10 12v2h4v-2" /></svg>;
  if (name === "link") return <svg {...props}><path d="M10 13a5 5 0 0 0 7.1 0l3-3A5 5 0 0 0 13 2.9l-1.7 1.7M14 11a5 5 0 0 0-7.1 0l-3 3A5 5 0 0 0 11 21.1l1.7-1.7" /></svg>;
  if (name === "code") return <svg {...props}><path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14" /></svg>;
  if (name === "settings") return <svg {...props}><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" /></svg>;
  if (name === "award") return <svg {...props}><circle cx="12" cy="8" r="6" /><path d="m8 13-1 8 5-3 5 3-1-8M9 8l2 2 4-4" /></svg>;
  if (name === "flag") return <svg {...props}><path d="M5 21V4M5 4c5-4 9 4 14 0v11c-5 4-9-4-14 0" /></svg>;
  if (name === "education") return <svg {...props}><path d="m2 9 10-5 10 5-10 5L2 9Z" /><path d="M6 11v5c3 3 9 3 12 0v-5M22 9v6" /></svg>;
  if (name === "chart") return <svg {...props}><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" /></svg>;
  if (name === "file") return <svg {...props}><path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v6h6M9 13h6M9 17h6" /></svg>;
  if (name === "edit") return <svg {...props}><path d="m14 5 5 5M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" /></svg>;
  if (name === "arrow") return <svg {...props}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
  if (name === "download") return <svg {...props}><path d="M12 4v12M7 11l5 5 5-5M4 20h16" /></svg>;
  return null;
}

function safeWebUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value.startsWith("http://") || value.startsWith("https://") ? value : `https://${value}`);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function PortfolioCard({ title, icon, children, className = "", action, onAction, id }) {
  return (
    <section className={`portfolio-card${className ? ` ${className}` : ""}`} id={id}>
      <header className="portfolio-card__header">
        <span className="portfolio-card__icon"><Icon name={icon} size={16} /></span>
        <h2 className="portfolio-card__title">{title}</h2>
        {action && (
          <button type="button" className="portfolio-card__action" onClick={onAction}>
            {action} <Icon name="arrow" size={11} />
          </button>
        )}
      </header>
      {children}
    </section>
  );
}

function PortfolioList({ items, renderItem, emptyText }) {
  if (!items?.length) return <p className="portfolio-empty">{emptyText}</p>;
  return items.map(renderItem);
}

function CareerPortfolio({ student, jobId, onNavigate }) {
  const [portfolio, setPortfolio] = useState(null);
  const [jobPortfolio, setJobPortfolio] = useState(null);
  const [loadedRequestKey, setLoadedRequestKey] = useState("");
  const [error, setError] = useState("");
  const [jobError, setJobError] = useState("");
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const requestKey = `${student.student_id}:${jobId ?? ""}`;

  useEffect(() => {
    let active = true;

    Promise.all([
      getEmployabilityPortfolio(student.student_id),
      jobId
        ? getPortfolio(student.student_id, jobId).then(
            (result) => ({ result }),
            (requestError) => ({ error: requestError.message })
          )
        : Promise.resolve(null),
    ])
      .then(([profile, jobResult]) => {
        if (!active) return;
        setPortfolio(profile);
        setError("");
        if (jobResult?.error) {
          setJobError(jobResult.error);
          setJobPortfolio(null);
          setApplied(false);
        } else {
          setJobError("");
          setJobPortfolio(jobResult?.result || null);
          setApplied(false);
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoadedRequestKey(requestKey);
      });

    return () => { active = false; };
  }, [student.student_id, jobId, requestKey]);

  const handleApply = async () => {
    setApplying(true);
    setJobError("");
    try {
      await applyToJob(student.student_id, jobPortfolio.resume_id ?? null, jobId);
      setApplied(true);
    } catch (requestError) {
      setJobError(requestError.message);
    } finally {
      setApplying(false);
    }
  };

  if (loadedRequestKey !== requestKey) {
    return <main className="portfolio-page"><div className="portfolio-page__inner"><p className="portfolio-loading" role="status">Building your employability portfolio...</p></div></main>;
  }
  if (error && !portfolio) {
    return <main className="portfolio-page"><div className="portfolio-page__inner"><p role="alert" className="portfolio-error">{error}</p></div></main>;
  }

  const links = [
    ["LinkedIn", portfolio.linkedin_url],
    ["GitHub", portfolio.github_url],
    ["Portfolio", portfolio.portfolio_url],
  ].map(([label, value]) => [label, safeWebUrl(value)]).filter(([, url]) => url);

  const profileMeta = [portfolio.programme, portfolio.email, portfolio.phone, portfolio.location].filter(Boolean).join(" · ");
  const experienceEmptyText = portfolio.resume_source_name
    ? "No experience section was found in the uploaded resume."
    : "No work or internship experience yet? Use projects, coursework, and simulations to demonstrate your abilities.";

  return (
    <main className="portfolio-page">
      <div className="portfolio-page__inner">
        <section className="portfolio-hero" aria-labelledby="portfolio-title">
          <div className="portfolio-hero__copy">
            <a
              href="#"
              onClick={(event) => { event.preventDefault(); onNavigate?.("dashboard"); }}
              className="portfolio-back"
            >
              <span aria-hidden="true">←</span> Back to Dashboard
            </a>
            <h1 className="portfolio-hero__title" id="portfolio-title">Employability Portfolio</h1>
            <p className="portfolio-hero__subtitle">Showcase your education, projects, skills, achievements, and career practice in one place.</p>
          </div>
          <div className="portfolio-hero__art" aria-hidden="true">
            <div className="portfolio-hero__briefcase"><Icon name="briefcase" size={25} /></div>
            <div className="portfolio-hero__paper"><span /><span /><span /><span /></div>
            <div className="portfolio-hero__star"><Icon name="award" size={17} /></div>
          </div>
        </section>

        {error && <p role="alert" className="portfolio-error">{error}</p>}

        <section className="portfolio-profile" aria-label="Student profile">
          <span className="portfolio-profile__avatar"><Icon name="person" size={34} /></span>
          <div>
            <h2 className="portfolio-profile__name">{portfolio.full_name || student.fullname}</h2>
            <p className="portfolio-profile__meta">{profileMeta || "Add your career details using Resume Builder."}</p>
            {portfolio.resume_source_name && (
              <p className="portfolio-profile__meta portfolio-profile__source">
                <Icon name="education" size={11} /> Portfolio details extracted from {portfolio.resume_source_name}
              </p>
            )}
          </div>
          <button type="button" className="portfolio-profile__edit" onClick={() => onNavigate?.("resumeBuilder")}>
            <Icon name="edit" size={12} /> Edit Profile &amp; Portfolio
          </button>
        </section>

        <div className="portfolio-grid">
          <PortfolioCard title="Career Profile" icon="person">
            {portfolio.summary
              ? <p className="portfolio-copy">{portfolio.summary}</p>
              : <p className="portfolio-empty">Add a short professional summary in Resume Builder.</p>}
          </PortfolioCard>

          <PortfolioCard title="Portfolio Links" icon="link" action="Add Link +" onAction={() => onNavigate?.("resumeBuilder")}>
            {links.length ? (
              <div className="portfolio-links">
                {links.map(([label, url]) => (
                  <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="portfolio-link">
                    {label} <Icon name="arrow" size={10} />
                  </a>
                ))}
              </div>
            ) : <p className="portfolio-empty">Add your GitHub, LinkedIn, or portfolio link using Resume Builder.</p>}
          </PortfolioCard>

          <PortfolioCard title="Academic Projects" icon="code" id="portfolio-projects">
            <PortfolioList
              items={portfolio.projects}
              emptyText={portfolio.resume_source_name ? "No project section was found in the uploaded resume." : "Add class, personal, or capstone projects in Resume Builder."}
              renderItem={(project, index) => {
                const url = safeWebUrl(project.link);
                return (
                  <article key={`${project.name}-${index}`} className="portfolio-list-item">
                    <h3 className="portfolio-list-item__title">{project.name || `Project ${index + 1}`}</h3>
                    {project.details && <p className="portfolio-list-item__text">{project.details}</p>}
                    {url && <a href={url} target="_blank" rel="noopener noreferrer" className="portfolio-link">View project <Icon name="arrow" size={10} /></a>}
                  </article>
                );
              }}
            />
          </PortfolioCard>

          <PortfolioCard title="Technical Skills" icon="settings" id="portfolio-skills">
            {portfolio.skills?.length
              ? <div className="portfolio-chips">{portfolio.skills.map((skill, index) => <span key={`${skill}-${index}`} className="portfolio-chip">{skill}</span>)}</div>
              : <p className="portfolio-empty">{portfolio.resume_source_name ? "No skills section was found in the uploaded resume." : "Add the skills you can demonstrate in Resume Builder."}</p>}
          </PortfolioCard>

          <PortfolioCard title="Achievements" icon="award" id="portfolio-achievements">
            <PortfolioList
              items={portfolio.achievements}
              emptyText={portfolio.resume_source_name ? "No achievements section was found in the uploaded resume." : "Add verified awards and achievements in Resume Builder."}
              renderItem={(item, index) => <p key={`${item}-${index}`} className="portfolio-copy">• {item}</p>}
            />
          </PortfolioCard>

          <PortfolioCard title="Certifications" icon="award" id="portfolio-certifications">
            <PortfolioList
              items={portfolio.certifications}
              emptyText={portfolio.resume_source_name ? "No certifications section was found in the uploaded resume." : "Add completed certifications in Resume Builder."}
              renderItem={(item, index) => (
                <article key={`${item}-${index}`} className="portfolio-certification">
                  <span className="portfolio-certification__logo">CERTIFIED</span>
                  <p className="portfolio-list-item__title">{item}</p>
                  <Icon name="download" size={13} />
                </article>
              )}
            />
          </PortfolioCard>

          <PortfolioCard title="Education" icon="education" id="portfolio-education">
            <PortfolioList
              items={portfolio.education}
              emptyText={portfolio.resume_source_name ? "No education section was found in the uploaded resume." : "Add your education details in Resume Builder."}
              renderItem={(item, index) => (
                <article key={`${item.institution}-${index}`} className="portfolio-list-item">
                  <h3 className="portfolio-list-item__title">{[item.degree, item.field].filter(Boolean).join(" · ") || "Education"}</h3>
                  <p className="portfolio-list-item__meta">{[item.institution, item.location, item.start_date, item.end_date].filter(Boolean).join(" · ")}</p>
                  {item.details && <p className="portfolio-list-item__text">{item.details}</p>}
                </article>
              )}
            />
          </PortfolioCard>

          <PortfolioCard title="Hackathons" icon="flag" id="portfolio-hackathons">
            <PortfolioList
              items={portfolio.hackathons}
              emptyText={portfolio.resume_source_name ? "No hackathons section was found in the uploaded resume." : "Add hackathon participation and your contributions in Resume Builder."}
              renderItem={(item, index) => <p key={`${item}-${index}`} className="portfolio-copy">• {item}</p>}
            />
          </PortfolioCard>

          <PortfolioCard title="Career Simulation Results" icon="chart" className="portfolio-card--results" id="portfolio-simulations">
            <PortfolioList
              items={portfolio.simulation_results}
              emptyText="Completed simulation scores will appear here as evidence of your practical skills."
              renderItem={(result) => (
                <article key={result.attempt_id} className="portfolio-simulation-score">
                  <span className="portfolio-simulation-score__badge"><Icon name="award" size={20} /></span>
                  <div>
                    <h3 className="portfolio-list-item__title">{result.job_title}</h3>
                    <p className="portfolio-list-item__meta">
                      Completed simulation{result.completed_at ? ` · ${new Date(result.completed_at).toLocaleDateString()}` : ""}
                    </p>
                  </div>
                  <span className="portfolio-simulation-score__value">{result.score == null ? "—" : `${result.score}%`}</span>
                </article>
              )}
            />
          </PortfolioCard>

          <PortfolioCard title="Experience" icon="briefcase" className="portfolio-card--wide" id="portfolio-experience">
            <PortfolioList
              items={portfolio.experience}
              emptyText={experienceEmptyText}
              renderItem={(item, index) => (
                <article key={`${item.company}-${index}`} className="portfolio-list-item">
                  <h3 className="portfolio-list-item__title">{item.position || "Experience"}</h3>
                  <p className="portfolio-list-item__meta">{[item.company, item.location, item.start_date, item.end_date].filter(Boolean).join(" · ")}</p>
                  {item.details && <p className="portfolio-list-item__text">{item.details}</p>}
                </article>
              )}
            />
          </PortfolioCard>

          {portfolio.resume_text && (
            <PortfolioCard title="Full Uploaded Resume" icon="file" className="portfolio-card--wide">
              <details className="portfolio-resume-details">
                <summary>View text extracted from {portfolio.resume_source_name || "your latest resume"}</summary>
                <pre className="portfolio-resume-text">{portfolio.resume_text}</pre>
              </details>
            </PortfolioCard>
          )}

          {jobId && (
            <PortfolioCard title={jobPortfolio ? `Readiness for ${jobPortfolio.job_title}` : "Job Readiness"} icon="chart" className="portfolio-card--wide">
              {jobError && <p role="alert" className="portfolio-error">{jobError}</p>}
              {jobPortfolio && (
                <>
                  <div className="portfolio-readiness">
                    {[
                      ["Resume Quality", jobPortfolio.resume_quality_score, "15%"],
                      ["ATS Compatibility", jobPortfolio.ats_compatibiltiy_score, "10%"],
                      ["Skill Match", jobPortfolio.skill_match_score, "25%"],
                      ["Simulation", jobPortfolio.simulation_score, "50%"],
                    ].map(([label, value, weight]) => (
                      <div className="portfolio-readiness__item" key={label}>
                        <p className="portfolio-readiness__value">{value ?? "—"}</p>
                        <p className="portfolio-readiness__label">{label} · weight {weight}</p>
                      </div>
                    ))}
                  </div>
                  <p className="portfolio-copy portfolio-copy--spaced">
                    Career readiness score: <strong>{jobPortfolio.career_readiness_score ?? "—"}%</strong>
                  </p>
                  {applied ? (
                    <button type="button" className="portfolio-apply" disabled>✓ Application submitted</button>
                  ) : (
                    <button type="button" className="portfolio-apply" onClick={handleApply} disabled={applying}>
                      {applying ? "Submitting..." : `Apply now to ${jobPortfolio.job_title} →`}
                    </button>
                  )}
                </>
              )}
            </PortfolioCard>
          )}
        </div>
      </div>
    </main>
  );
}

export default CareerPortfolio;
