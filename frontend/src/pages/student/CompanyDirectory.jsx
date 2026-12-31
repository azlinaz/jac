import { useEffect, useMemo, useState } from "react";
import Pagination from "../../components/Pagination";
import "./CompanyDirectory.css";

const API_BASE_URL = "http://localhost:8000";
const PAGE_SIZE = 30;

function CompanyDirectory({ student, onSelectJob }) {
  const [companies, setCompanies] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sector, setSector] = useState("");
  const [expandedCompanyId, setExpandedCompanyId] = useState(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`${API_BASE_URL}/auth/industry/approved-partners`),
      fetch(`${API_BASE_URL}/jobs?student_id=${student.student_id}`),
    ])
      .then(async ([partnersResponse, jobsResponse]) => {
        if (!partnersResponse.ok) {
          const errorData = await partnersResponse.json().catch(() => ({}));
          throw new Error(errorData.detail || "Unable to load industry representatives.");
        }
        if (!jobsResponse.ok) {
          const errorData = await jobsResponse.json().catch(() => ({}));
          throw new Error(errorData.detail || "Unable to load vacancies.");
        }
        return [await partnersResponse.json(), await jobsResponse.json()];
      })
      .then(([partners, vacancies]) => {
        if (active) {
          setCompanies(Array.isArray(partners) ? partners.map((partner) => ({
            ...partner,
            company_id: partner.company_id ?? partner.industry_id,
            company_name: partner.company_name ?? partner.name,
            industry_sector: partner.industry_sector ?? partner.role,
            website_url: partner.website_url ?? null,
          })) : []);
          setJobs(Array.isArray(vacancies) ? vacancies : []);
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load the company directory.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [student.student_id]);

  const jobsByCompany = useMemo(() => {
    const grouped = new Map();
    jobs.forEach((job) => {
      if (!job.industry_id) return;
      const companyJobs = grouped.get(job.industry_id) || [];
      companyJobs.push(job);
      grouped.set(job.industry_id, companyJobs);
    });
    return grouped;
  }, [jobs]);

  const sectors = useMemo(
    () => [...new Set(companies.map((company) => company.industry_sector).filter(Boolean))].sort(),
    [companies],
  );

  const filteredCompanies = useMemo(() => {
    const query = search.trim().toLowerCase();
    return companies.filter((company) => {
      const matchesSearch = !query || `${company.company_name} ${company.industry_sector || ""} ${company.description || ""}`
        .toLowerCase()
        .includes(query);
      const matchesSector = !sector || company.industry_sector === sector;
      return matchesSearch && matchesSector;
    });
  }, [companies, search, sector]);

  const pageCount = Math.max(1, Math.ceil(filteredCompanies.length / PAGE_SIZE));
  const visibleCompanies = filteredCompanies.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, sector]);

  if (loading) {
    return <main className="company-directory"><p className="company-directory__message">Loading company directory…</p></main>;
  }

  return (
    <main className="company-directory">
      <header className="company-directory__header">
        <div>
          <p className="company-directory__eyebrow">Career resources</p>
          <h1>Company Directory</h1>
          <p>Approved industry representatives registered in AI-CROS.</p>
        </div>
        <span className="company-directory__count">{companies.length} industry partners</span>
      </header>

      {error && <p className="company-directory__message company-directory__message--error" role="alert">{error}</p>}

      <div className="company-directory__filters">
        <label>
          Search
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search company or description"
          />
        </label>
        <label>
          Industry sector
          <select value={sector} onChange={(event) => setSector(event.target.value)}>
            <option value="">All sectors</option>
            {sectors.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </div>

      {filteredCompanies.length === 0 ? (
        <p className="company-directory__message">
          {companies.length === 0 ? "No approved industry representatives have been added yet." : "No companies match your filters."}
        </p>
      ) : (
        <section className="company-directory__grid" aria-label="Companies">
          {visibleCompanies.map((company) => (
            <article className="company-directory__card" key={company.company_id}>
              <div className="company-directory__card-heading">
                {company.logo_url ? (
                  <img className="company-directory__logo" src={company.logo_url} alt="" />
                ) : (
                  <div className="company-directory__logo" aria-hidden="true">
                    {company.company_name?.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                  </div>
                )}
                <div>
                  <h2>{company.company_name}</h2>
                  <p>{company.industry_sector || "Sector not specified"}</p>
                </div>
              </div>
              {company.description && <p className="company-directory__description">{company.description}</p>}
              {(() => {
                const vacancies = jobsByCompany.get(company.industry_id ?? company.company_id) || [];
                const expanded = expandedCompanyId === company.company_id;
                return (
                  <div className="company-directory__vacancies">
                    <button
                      type="button"
                      className="company-directory__vacancy-toggle"
                      onClick={() => setExpandedCompanyId(expanded ? null : company.company_id)}
                    >
                      {vacancies.length} {vacancies.length === 1 ? "vacancy" : "vacancies"}
                      <span aria-hidden="true">{expanded ? " ▲" : " ▼"}</span>
                    </button>
                    {expanded && (
                      vacancies.length ? (
                        <ul className="company-directory__vacancy-list">
                          {vacancies.map((job) => (
                            <li key={job.job_id}>
                              <button type="button" onClick={() => onSelectJob?.(job.job_id)}>
                                <strong>{job.job_title}</strong>
                                <span>{[job.location, job.job_type].filter(Boolean).join(" · ") || "Details available"}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : <p className="company-directory__vacancy-empty">No vacancies currently listed.</p>
                    )}
                  </div>
                );
              })()}
              {company.website_url ? (
                <a href={company.website_url} target="_blank" rel="noopener noreferrer">Visit website <span aria-hidden="true">→</span></a>
              ) : (
                <span className="company-directory__no-link">No website provided</span>
              )}
            </article>
          ))}
        </section>
      )}
      <Pagination
        page={page > pageCount ? pageCount : page}
        pageCount={pageCount}
        onPageChange={setPage}
        label="companies"
      />
    </main>
  );
}

export default CompanyDirectory;
