import { useEffect, useMemo, useState } from "react";
import { getJobs, getMyApplications } from "../../services/jobService";
import CompanyLogo from "../../components/CompanyLogo";
import { MALAYSIA_STATES } from "../../constants/malaysiaLocations";
import "./CareerOpportunities.css";

const pageSize = 30;

function CareerOpportunities({ student, onSelectJob }) {
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [applicationsError, setApplicationsError] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [industry, setIndustry] = useState("");
  const [jobType, setJobType] = useState("");
  const [location, setLocation] = useState("");
  const [savedIds, setSavedIds] = useState(() => new Set());
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;

    getJobs(student.student_id)
      .then((data) => {
        if (active) setJobs(Array.isArray(data) ? data : []);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load jobs right now.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    getMyApplications(student.student_id)
      .then((data) => {
        if (active) setApplications(Array.isArray(data) ? data : []);
      })
      .catch((loadError) => {
        if (active) setApplicationsError(loadError.message || "Unable to load your applications.");
      });

    return () => {
      active = false;
    };
  }, [student.student_id]);

  const jobList = useMemo(() => jobs.map((job, index) => {
    const company = job.company_name || job.employer || "Open position";
    const skills = Array.isArray(job.matched_skills) && job.matched_skills.length > 0
      ? job.matched_skills
      : Array.isArray(job.required_skills)
        ? job.required_skills.map((skill) => skill.skill_name || skill)
        : ["Communication", "Problem Solving", "Teamwork"];
    const postedAt = job.posted_at ? new Date(job.posted_at) : null;
    const posted = postedAt && !Number.isNaN(postedAt.getTime())
      ? `Posted ${postedAt.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
      : "Posted recently";

    return {
      id: job.job_id ?? index + 1,
      company,
      logo: company.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
      logoUrl: job.company_logo_url,
      title: job.job_title || "Career Opportunity",
      location: job.location || "Remote",
      industry: job.industry_name || job.industry || "",
      posted,
      match: Number(job.compatibility_score ?? 0),
      matchLabel: job.match_label || "match",
      skills: skills.slice(0, 4),
      jobType: job.job_type || "Full Time",
    };
  }), [jobs]);

  const industries = [...new Set(jobList.map((job) => job.industry).filter(Boolean))].sort();
  const jobTypes = [...new Set(jobList.map((job) => job.jobType).filter(Boolean))].sort();
  const appliedIds = new Set(applications.map((application) => String(application.job_id)));

  const filteredJobs = jobList.filter((job) => {
    const matchesSearch = `${job.title} ${job.company} ${job.location} ${job.skills.join(" ")}`
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const matchesIndustry = !industry || job.industry === industry;
    const matchesJobType = !jobType || job.jobType === jobType;
    const matchesLocation = !location || job.location === location;
    const matchesTab = activeTab === "all"
      || (activeTab === "recommended" && job.match >= 70)
      || (activeTab === "saved" && savedIds.has(String(job.id)))
      || (activeTab === "applied" && appliedIds.has(String(job.id)));

    return matchesSearch && matchesIndustry && matchesJobType && matchesLocation && matchesTab;
  });

  const pageCount = Math.max(1, Math.ceil(filteredJobs.length / pageSize));
  const visibleJobs = filteredJobs.slice((page - 1) * pageSize, page * pageSize);

  const resetFilters = () => {
    setSearch("");
    setIndustry("");
    setJobType("");
    setLocation("");
    setPage(1);
  };

  const selectTab = (tab) => {
    setActiveTab(tab);
    setPage(1);
  };

  const toggleSaved = (jobId) => {
    setSavedIds((current) => {
      const next = new Set(current);
      if (next.has(String(jobId))) next.delete(String(jobId));
      else next.add(String(jobId));
      return next;
    });
  };

  const tabs = [
    { id: "all", label: "All Jobs", icon: "⌕" },
    { id: "recommended", label: "Recommended", icon: "☆" },
    { id: "saved", label: "Saved", icon: "♡" },
    { id: "applied", label: "Applied", icon: "▣" },
  ];

  if (loading && jobs.length === 0) {
    return (
      <main className="career-opportunities">
        <div className="career-opportunities__inner">
          <p className="career-message" role="status">Loading job opportunities...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="career-opportunities">
      <div className="career-opportunities__inner">
        <section className="career-hero" aria-labelledby="career-hero-title">
          <div className="career-hero__copy">
            <h1 className="career-hero__title" id="career-hero-title">Discover Your Next<br />Career Opportunity</h1>
            <p className="career-hero__description">
              Explore jobs that match your skills and interests, and take the next steps toward your dream career.
            </p>
            <a className="career-hero__button" href="#career-jobs">Explore More Jobs <span aria-hidden="true">→</span></a>
          </div>

          <div className="career-hero__art" aria-hidden="true">
            <div className="career-hero__scene">
              <div className="career-hero__person">
                <div className="career-hero__hair" />
                <div className="career-hero__face" />
                <div className="career-hero__body" />
                <div className="career-hero__laptop" />
              </div>
            </div>
            <div className="career-score">
              <div>
                <p className="career-score__label">Your Job Match Score</p>
                <div className="career-score__value">78%</div>
                <div className="career-score__note">Great match! <span>↑</span></div>
              </div>
              <div className="career-score__ring" />
              <div className="career-score__skills">
                <strong>Top Skill Match</strong>
                <span>Python</span>
                <span>Data Analysis</span>
                <span>Problem Solving</span>
              </div>
            </div>
          </div>
        </section>

        <div className="career-tools">
          <div className="career-tabs" role="group" aria-label="Job categories">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className="career-tab"
                aria-pressed={activeTab === tab.id}
                onClick={() => selectTab(tab.id)}
              >
                <span aria-hidden="true">{tab.icon}</span>{tab.label}
              </button>
            ))}
          </div>
          <label className="career-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              aria-label="Search jobs"
              placeholder="Search for job roles..."
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            />
          </label>
        </div>

        <div className="career-filters">
          <div className="career-filter">
            <label htmlFor="career-industry">Industry</label>
            <select id="career-industry" value={industry} onChange={(event) => { setIndustry(event.target.value); setPage(1); }}>
              <option value="">All Industries</option>
              {industries.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div className="career-filter">
            <label htmlFor="career-job-type">Job Type</label>
            <select id="career-job-type" value={jobType} onChange={(event) => { setJobType(event.target.value); setPage(1); }}>
              <option value="">All Types</option>
              {jobTypes.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div className="career-filter">
            <label htmlFor="career-location">Location</label>
            <select id="career-location" value={location} onChange={(event) => { setLocation(event.target.value); setPage(1); }}>
              <option value="">All Locations</option>
              {MALAYSIA_STATES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div className="career-filter-actions">
            <button type="button" className="career-filter__more" aria-label="More filters">▽ More Filters</button>
            <button type="button" className="career-filter__reset" onClick={resetFilters}>↻ Reset</button>
          </div>
        </div>

        {error ? (
          <p className="career-message career-message--error" role="alert">{error}</p>
        ) : activeTab === "applied" && applicationsError ? (
          <p className="career-message career-message--error" role="alert">{applicationsError}</p>
        ) : (
          <>
            <div className="career-jobs" id="career-jobs">
              {visibleJobs.length === 0 ? (
                <p className="career-message">
                  {activeTab === "saved" ? "You haven't saved any jobs yet." : "No jobs match your search and filters."}
                </p>
              ) : visibleJobs.map((job) => (
                <article className="career-job" key={job.id}>
                  <div className="career-job__main">
                    <CompanyLogo className="career-job__logo" name={job.company} logoUrl={job.logoUrl} />
                    <div className="career-job__copy">
                      <h2 className="career-job__title">{job.title}</h2>
                      <p className="career-job__company">{job.company} <span aria-hidden="true">·</span> {job.jobType} <span aria-hidden="true">·</span> {job.location}</p>
                      <div className="career-job__skills">
                        {job.skills.map((skill) => <span className="career-job__skill" key={`${job.id}-${skill}`}>{skill}</span>)}
                      </div>
                    </div>
                  </div>
                  <div className="career-job__meta">
                    <span>{job.posted}</span>
                    <span>{job.location}</span>
                  </div>
                  <span className={`career-job__match${job.match < 80 ? " career-job__match--mid" : ""}${job.match < 77 ? " career-job__match--low" : ""}`}>
                    ↗ {job.match}% · {job.matchLabel}
                  </span>
                  <button
                    type="button"
                    className="career-job__save"
                    aria-label={`${savedIds.has(String(job.id)) ? "Remove saved" : "Save"} ${job.title}`}
                    aria-pressed={savedIds.has(String(job.id))}
                    onClick={() => toggleSaved(job.id)}
                  >
                    {savedIds.has(String(job.id)) ? "★" : "☆"}
                  </button>
                  <button type="button" className="career-job__details" onClick={() => onSelectJob?.(job.id)}>
                    View Details <span aria-hidden="true">→</span>
                  </button>
                </article>
              ))}
            </div>

            {filteredJobs.length > 0 && (
              <nav className="career-pagination" aria-label="Job results pages">
                <div className="career-pagination__buttons">
                  <button
                    type="button"
                    className="career-pagination__button"
                    aria-label="Previous page"
                    disabled={page === 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    ‹
                  </button>
                  {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
                    <button
                      type="button"
                      key={pageNumber}
                      className="career-pagination__button"
                      aria-current={page === pageNumber ? "page" : undefined}
                      onClick={() => setPage(pageNumber)}
                    >
                      {pageNumber}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="career-pagination__button"
                    aria-label="Next page"
                    disabled={page === pageCount}
                    onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                  >
                    ›
                  </button>
                </div>
                <span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredJobs.length)} of {filteredJobs.length} jobs</span>
              </nav>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default CareerOpportunities;
