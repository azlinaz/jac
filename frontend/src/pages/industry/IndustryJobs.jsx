import { useEffect, useState } from "react";
import {
  deleteJob,
  getApplicants,
  getJobsByIndustry,
  updateApplicationStatus,
} from "../../services/industryService";
import CompanyLogo from "../../components/CompanyLogo";
import Pagination from "../../components/Pagination";
import PostJob from "./PostJob";
import { MALAYSIA_STATES } from "../../constants/malaysiaLocations";
import "./IndustryJobs.css";

const PAGE_SIZE = 30;

function IndustryJobs({ industry }) {
  const [jobs, setJobs] = useState([]);
  const [applicants, setApplicants] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingApplicants, setLoadingApplicants] = useState(true);
  const [error, setError] = useState("");
  const [jobsLoadError, setJobsLoadError] = useState("");
  const [applicantError, setApplicantError] = useState("");
  const [formJob, setFormJob] = useState(undefined);
  const [expandedJobId, setExpandedJobId] = useState(null);
  const [applicantJobId, setApplicantJobId] = useState(null);
  const [page, setPage] = useState(1);
  const [updatingApplicationId, setUpdatingApplicationId] = useState(null);
  const [jobSearch, setJobSearch] = useState("");
  const [jobTypeFilter, setJobTypeFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");

  useEffect(() => {
    let active = true;
    getJobsByIndustry(industry.industry_id)
      .then((data) => {
        if (active) setJobs(data);
      })
      .catch((loadError) => {
        if (active) setJobsLoadError(loadError.message);
      })
      .finally(() => {
        if (active) setLoadingJobs(false);
      });

    getApplicants(industry.industry_id)
      .then((data) => {
        if (active) setApplicants(data);
      })
      .catch((loadError) => {
        if (active) setApplicantError(loadError.message);
      })
      .finally(() => {
        if (active) setLoadingApplicants(false);
      });

    return () => {
      active = false;
    };
  }, [industry.industry_id]);

  const handleSaved = (savedJob) => {
    setJobs((current) => {
      const exists = current.some((job) => job.job_id === savedJob.job_id);
      const jobWithCompany = {
        ...savedJob,
        company_name: savedJob.company_name || industry.company_name,
        company_logo_url: savedJob.company_logo_url || industry.logo_url,
      };
      return exists
        ? current.map((job) => (job.job_id === savedJob.job_id ? jobWithCompany : job))
        : [jobWithCompany, ...current];
    });
    setFormJob(undefined);
    setError("");
  };

  const handleDelete = async (job) => {
    if (!window.confirm(`Delete "${job.job_title}"? This cannot be undone.`)) return;
    setError("");
    try {
      await deleteJob(job.job_id, industry.industry_id);
      setJobs((current) => current.filter((item) => item.job_id !== job.job_id));
      setApplicants((current) => current.filter((applicant) => applicant.job_id !== job.job_id));
      if (expandedJobId === job.job_id) setExpandedJobId(null);
      if (applicantJobId === job.job_id) setApplicantJobId(null);
    } catch (deleteError) {
      setError(deleteError.message);
    }
  };

  const handleStatusChange = async (applicationId, status) => {
    setUpdatingApplicationId(applicationId);
    setApplicantError("");
    try {
      await updateApplicationStatus(applicationId, status);
      setApplicants((current) => current.map((applicant) => (
        applicant.application_id === applicationId
          ? { ...applicant, application_status: status }
          : applicant
      )));
    } catch (statusError) {
      setApplicantError(statusError.message);
    } finally {
      setUpdatingApplicationId(null);
    }
  };

  const jobTypes = [...new Set(jobs.map((job) => job.job_type?.trim()).filter(Boolean))].sort();
  const normalizedSearch = jobSearch.trim().toLowerCase();
  const filteredJobs = jobs.filter((job) => {
    const matchesSearch = !normalizedSearch || [
      job.job_title,
      job.job_description,
      job.location,
      job.job_type,
    ].some((value) => value?.toLowerCase().includes(normalizedSearch));
    const matchesType = !jobTypeFilter || job.job_type === jobTypeFilter;
    const matchesLocation = !locationFilter || job.location === locationFilter;
    return matchesSearch && matchesType && matchesLocation;
  });
  const hasJobFilters = Boolean(jobSearch || jobTypeFilter || locationFilter);
  const pageCount = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const visibleJobs = filteredJobs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [jobSearch, jobTypeFilter, locationFilter]);

  return (
    <main className="industry-page industry-jobs-page">
      <section className="industry-jobs-hero">
        <div>
          <p className="industry-jobs-eyebrow">{industry.company_name || "Industry workspace"}</p>
          <h1>Job management</h1>
          <p>Review your listings, update job details, and see applicants for each role.</p>
        </div>
        <button type="button" className="industry-jobs-new-button" onClick={() => setFormJob(null)}>
          + Post new job
        </button>
      </section>

      {error && <p className="industry-jobs-alert" role="alert">{error}</p>}
      {applicantError && <p className="industry-jobs-alert" role="alert">{applicantError}</p>}

      <div className="industry-jobs-summary">
        <strong>{jobsLoadError ? "—" : jobs.length}</strong><span>job listings</span>
        <strong>{loadingApplicants ? "…" : applicantError ? "—" : applicants.length}</strong><span>applications</span>
      </div>

      {!loadingJobs && !jobsLoadError && jobs.length > 0 && (
        <div className="industry-jobs-filters" role="search" aria-label="Filter job listings">
          <label className="industry-jobs-filter-search">
            <span className="industry-jobs-visually-hidden">Search jobs</span>
            <input
              type="search"
              value={jobSearch}
              onChange={(event) => setJobSearch(event.target.value)}
              placeholder="Search job title, location, or type"
            />
          </label>
          <label className="industry-jobs-filter-select">
            <span className="industry-jobs-visually-hidden">Filter by job type</span>
            <select value={jobTypeFilter} onChange={(event) => setJobTypeFilter(event.target.value)}>
              <option value="">All job types</option>
              {jobTypes.map((jobType) => <option key={jobType} value={jobType}>{jobType}</option>)}
            </select>
          </label>
          <label className="industry-jobs-filter-select">
            <span className="industry-jobs-visually-hidden">Filter by location</span>
            <select value={locationFilter} onChange={(event) => setLocationFilter(event.target.value)}>
              <option value="">All locations</option>
              {MALAYSIA_STATES.map((location) => <option key={location} value={location}>{location}</option>)}
            </select>
          </label>
          <button
            type="button"
            className="industry-secondary-button industry-jobs-filter-reset"
            disabled={!hasJobFilters}
            onClick={() => { setJobSearch(""); setJobTypeFilter(""); setLocationFilter(""); }}
          >
            Reset
          </button>
          <span className="industry-jobs-filter-count" aria-live="polite">
            Showing {filteredJobs.length} of {jobs.length}
          </span>
        </div>
      )}

      {loadingJobs ? (
        <p className="industry-jobs-empty">Loading your job listings...</p>
      ) : jobsLoadError ? (
        <section className="industry-jobs-empty industry-card" role="alert">
          <h2>Unable to load job listings</h2>
          <p>{jobsLoadError}</p>
        </section>
      ) : jobs.length === 0 ? (
        <section className="industry-jobs-empty industry-card">
          <h2>No job listings yet</h2>
          <p>Post your first role to start receiving student applications.</p>
          <button type="button" className="industry-primary-button" onClick={() => setFormJob(null)}>Post a job</button>
        </section>
      ) : (
        <section className="industry-jobs-list" aria-label="Your job listings">
          {filteredJobs.length === 0 ? (
            <section className="industry-jobs-empty industry-card">
              <h2>No matching jobs</h2>
              <p>Try changing or clearing the filters.</p>
            </section>
          ) : visibleJobs.map((job) => {
            const jobApplicants = applicants.filter((applicant) => applicant.job_id === job.job_id);
            const isDetailsOpen = expandedJobId === job.job_id;
            const isApplicantsOpen = applicantJobId === job.job_id;
            return (
              <article className="industry-jobs-card industry-card" key={job.job_id}>
                <div className="industry-jobs-card-heading">
                  <CompanyLogo
                    className="industry-jobs-company-logo"
                    name={job.company_name || industry.company_name}
                    logoUrl={job.company_logo_url || industry.logo_url}
                  />
                  <div className="industry-jobs-card-title">
                    <span className="industry-jobs-type">{job.job_type || "Job opening"}</span>
                    <h2>{job.job_title}</h2>
                    <p className="industry-jobs-company">{job.company_name || industry.company_name}</p>
                    <p className="industry-jobs-meta">
                      {[job.location, job.salary].filter(Boolean).join(" · ") || "Location and salary not specified"}
                    </p>
                  </div>
                  <span className="industry-jobs-applicant-count">
                    {loadingApplicants ? "Loading applicants" : applicantError ? "Applicants unavailable" : `${jobApplicants.length} ${jobApplicants.length === 1 ? "applicant" : "applicants"}`}
                  </span>
                </div>

                <div className="industry-jobs-actions">
                  <button
                    type="button"
                    className="industry-secondary-button"
                    aria-expanded={isDetailsOpen}
                    onClick={() => setExpandedJobId(isDetailsOpen ? null : job.job_id)}
                  >
                    {isDetailsOpen ? "Hide job" : "View job"}
                  </button>
                  <button type="button" className="industry-secondary-button" onClick={() => setFormJob(job)}>Edit</button>
                  <button
                    type="button"
                    className="industry-secondary-button"
                    aria-expanded={isApplicantsOpen}
                    onClick={() => setApplicantJobId(isApplicantsOpen ? null : job.job_id)}
                  >
                    {isApplicantsOpen ? "Hide applicants" : `View applicants (${jobApplicants.length})`}
                  </button>
                  <button type="button" className="industry-jobs-delete-button" onClick={() => handleDelete(job)}>Delete</button>
                </div>

                {isDetailsOpen && (
                  <div className="industry-jobs-details">
                    <h3>Job description</h3>
                    <p>{job.job_description || "No job description provided."}</p>
                    <h3>Responsibilities</h3>
                    <p>{job.responsibilities || "No responsibilities provided."}</p>
                    <h3>Required skills</h3>
                    {job.required_skills?.length ? (
                      <ul>
                        {job.required_skills.map((skill, index) => (
                          <li key={`${skill.skill_name}-${index}`}>
                            {skill.skill_name}{skill.proficiency_level ? ` — ${skill.proficiency_level}` : ""}
                          </li>
                        ))}
                      </ul>
                    ) : <p>No required skills listed.</p>}
                  </div>
                )}

                {isApplicantsOpen && (
                  <div className="industry-jobs-applicants">
                    <h3>Applicants for {job.job_title}</h3>
                    {loadingApplicants ? (
                      <p className="industry-jobs-muted">Loading applicants...</p>
                    ) : applicantError ? (
                      <p className="industry-jobs-muted">Applicants could not be loaded.</p>
                    ) : jobApplicants.length === 0 ? (
                      <p className="industry-jobs-muted">No applicants for this job yet.</p>
                    ) : jobApplicants.map((applicant) => (
                      <div className="industry-jobs-applicant" key={applicant.application_id}>
                        <div>
                          <strong>{applicant.student_name}</strong>
                          <span>{applicant.application_status}</span>
                        </div>
                        <label>
                          <span className="industry-jobs-visually-hidden">Application status for {applicant.student_name}</span>
                          <select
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
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      <Pagination page={page > pageCount ? pageCount : page} pageCount={pageCount} onPageChange={setPage} label="job listings" />

      {formJob !== undefined && (
        <div className="industry-jobs-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setFormJob(undefined);
        }}>
          <section className="industry-jobs-modal" role="dialog" aria-modal="true" aria-labelledby="industry-job-form-title">
            <PostJob
              key={formJob?.job_id || "new-job"}
              industry={industry}
              job={formJob}
              embedded
              onCancel={() => setFormJob(undefined)}
              onSaved={handleSaved}
            />
          </section>
        </div>
      )}
    </main>
  );
}

export default IndustryJobs;
