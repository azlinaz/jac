import { useState, useEffect } from "react";
import { getIndustryAccounts, approveIndustry, rejectIndustry } from "../../services/adminService";
import CompanyLogo from "../../components/CompanyLogo";
import Pagination from "../../components/Pagination";
import "./IndustryAccounts.css";

const PAGE_SIZE = 30;

function CompanyIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M9 40V15.5c0-1.1.9-2 2-2h15c1.1 0 2 .9 2 2V40M28 22.5h8c1.1 0 2 .9 2 2V40M6 40h36" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15 20h3m4 0h1m-8 6h3m4 0h1m-8 6h3m4 0h1m10-6h1m-1 6h1" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function IndustryAccounts({ admin, onBackToDashboard }) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [approvalError, setApprovalError] = useState("");
  const [page, setPage] = useState(1);

  const load = () => {
    getIndustryAccounts(admin.admin_id).then(setAccounts).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [admin.admin_id]);

  const pageCount = Math.max(1, Math.ceil(accounts.length / PAGE_SIZE));
  const visibleAccounts = accounts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleApprove = async (industryId) => {
    setApprovalError("");
    try {
      await approveIndustry(industryId, admin.admin_id);
      load();
    } catch (error) {
      setApprovalError(error.message || "Failed to approve account.");
    }
  };

  const handleReject = async (industryId) => {
    await rejectIndustry(industryId);
    load();
  };

  const pageHeader = (
    <header className="admin-industry-accounts__header">
      <div className="admin-industry-accounts__intro">
        <button type="button" className="admin-industry-accounts__back" onClick={onBackToDashboard}>
          <span aria-hidden="true">←</span>
          Back to Dashboard
        </button>
        <h1>Industry Accounts</h1>
        <p>Approve or reject company registrations.</p>
      </div>
      <div className="admin-industry-accounts__hero-art" aria-hidden="true">
        <div className="admin-industry-accounts__art-orbit" />
        <div className="admin-industry-accounts__art-tile">
          <CompanyIcon className="admin-industry-accounts__hero-icon" />
        </div>
        <div className="admin-industry-accounts__art-note">
          <span />
          <span />
          <span />
        </div>
      </div>
    </header>
  );

  if (loading) {
    return (
      <main className="admin-page admin-industry-accounts">
        {pageHeader}
        <p className="admin-industry-accounts__message" role="status">Loading industry accounts...</p>
      </main>
    );
  }

  return (
    <main className="admin-page admin-industry-accounts">
      {pageHeader}
      {approvalError && (
        <p className="admin-industry-accounts__message" role="alert">
          {approvalError}
        </p>
      )}
      {accounts.length === 0 ? (
        <p className="admin-industry-accounts__message">No industry accounts yet.</p>
      ) : (
        <section className="admin-industry-accounts__list" aria-label="Industry accounts">
          {visibleAccounts.map((account) => {
            const status = account.verification_status || "Pending";
            const statusClass = status.toLowerCase().replace(/[^a-z0-9-]/g, "");

            return (
              <article key={account.industry_id} className="admin-card admin-account-card admin-industry-account">
                <div className="admin-industry-account__icon">
                  <CompanyLogo
                    className="admin-industry-account__logo"
                    name={account.company_name}
                    logoUrl={account.logo_url}
                  />
                </div>
                <div className="admin-industry-account__details">
                  <h2>{account.company_name}</h2>
                  <p>{account.contact_person} <span aria-hidden="true">·</span> {account.email}</p>
                </div>
                <div className="admin-industry-account__actions">
                  <span className={`admin-industry-account__status admin-industry-account__status--${statusClass}`}>
                    <span className="admin-industry-account__status-mark" aria-hidden="true" />
                    {status}
                  </span>
                  {status === "Pending" && (
                    <>
                      <button
                        type="button"
                        className="admin-industry-account__approve"
                        onClick={() => handleApprove(account.industry_id)}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="admin-industry-account__reject"
                        onClick={() => handleReject(account.industry_id)}
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
          <Pagination page={page > pageCount ? pageCount : page} pageCount={pageCount} onPageChange={setPage} label="accounts" />
        </section>
      )}
    </main>
  );
}

export default IndustryAccounts;
