import { useEffect, useMemo, useState } from "react";
import { getApplicationTracker, addExternalApplication, updateApplicationStatus } from "../../services/exploreService";
import Pagination from "../../components/Pagination";
import "./ApplicationTracker.css";

const PAGE_SIZE = 30;

const sourceLabels = {
  mynext: "MyNext",
  linkedin: "LinkedIn",
  company_website: "Company website",
  other: "Other",
  "AI-CROS": "AI-CROS",
};

function formatDate(value) {
  if (!value) return "No date";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

export default function ApplicationTracker({ student }) {
  const [apps, setApps] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateOrder, setDateOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({
    source: "mynext", company_name: "", role_title: "", status: "saved", application_date: "",
  });
  useEffect(() => { getApplicationTracker(student.student_id).then(setApps).catch(() => {}); }, [student.student_id]);
  const add = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await addExternalApplication(student.student_id, {
        ...form,
        application_date: form.application_date || null,
      });
      setApps(await getApplicationTracker(student.student_id));
      setForm({ source: "mynext", company_name: "", role_title: "", status: "saved", application_date: "" });
    } catch (requestError) {
      setError(requestError.message || "Unable to add application.");
    } finally {
      setSaving(false);
    }
  };

  const filteredApps = useMemo(() => {
    return apps
      .filter((app) => sourceFilter === "all" || app.source === sourceFilter)
      .filter((app) => statusFilter === "all" || app.status === statusFilter)
      .sort((a, b) => {
        const aDate = a.application_date ? new Date(a.application_date).getTime() : 0;
        const bDate = b.application_date ? new Date(b.application_date).getTime() : 0;
        return dateOrder === "asc" ? aDate - bDate : bDate - aDate;
      });
  }, [apps, sourceFilter, statusFilter, dateOrder]);

  const pageCount = Math.max(1, Math.ceil(filteredApps.length / PAGE_SIZE));
  const visibleApps = filteredApps.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [sourceFilter, statusFilter, dateOrder]);

  const changeStatus = async (applicationId, status) => {
    await updateApplicationStatus(applicationId, status);
    setApps(await getApplicationTracker(student.student_id));
  };

  return (
    <main className="application-tracker-page">
      <header className="application-tracker-header">
        <div>
          <p>Career applications</p>
          <h1>Application Tracker</h1>
        </div>
        <span className="application-count">{apps.length} application{apps.length === 1 ? "" : "s"}</span>
      </header>

      <form className="application-tracker-card application-tracker-form" onSubmit={add}>
        <h2>Add application</h2>
        {error && <p className="application-tracker-error" role="alert">{error}</p>}
        <div className="application-tracker-grid">
          <label>Source
            <select value={form.source} onChange={(e) => setForm({...form, source: e.target.value})}>
              <option value="mynext">MyNext</option>
              <option value="linkedin">LinkedIn</option>
              <option value="company_website">Company website</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label>Company<input value={form.company_name} onChange={(e) => setForm({...form, company_name: e.target.value})} required /></label>
          <label>Role<input value={form.role_title} onChange={(e) => setForm({...form, role_title: e.target.value})} required /></label>
          <label>Status
            <select value={form.status} onChange={(e) => setForm({...form, status: e.target.value})}>
              {["saved","applied","interview","offer","rejected"].map(status => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
            </select>
          </label>
          <label>Application date<input type="date" value={form.application_date} onChange={(e) => setForm({...form, application_date: e.target.value})} /></label>
        </div>
        <div className="application-tracker-actions">
          <button type="submit" disabled={saving}>{saving ? "Adding…" : "Add application"}</button>
        </div>
      </form>

      <section className="application-tracker-card application-tracker-list">
        <h2>Your applications</h2>
        <div className="application-tracker-filters">
          <label>Platform source
            <select value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)}>
              <option value="all">All sources</option>
              <option value="AI-CROS">AI-CROS</option>
              <option value="mynext">MyNext</option>
              <option value="linkedin">LinkedIn</option>
              <option value="company_website">Company website</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label>Status
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              {["saved","applied","interview","offer","rejected"].map(status => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
            </select>
          </label>
          <label>Date order
            <select value={dateOrder} onChange={(event) => setDateOrder(event.target.value)}>
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </label>
        </div>
        {filteredApps.length === 0 ? (
          <p className="application-tracker-empty">No applications added yet.</p>
        ) : (
          visibleApps.map(app => (
            <article className="application-tracker-item" key={app.application_id}>
              <div>
                <h3>{app.role_title || "Untitled role"}</h3>
                <p>{app.company_name || "Company not listed"}</p>
              </div>
              <div className="application-tracker-meta">
                <span>{sourceLabels[app.source] || app.source}</span>
                <span>{formatDate(app.application_date)}</span>
                <label className="application-tracker-status">
                  Status
                  <select value={app.status} onChange={(event) => changeStatus(app.application_id, event.target.value)}>
                    {["saved","applied","interview","offer","rejected"].map(status => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
                  </select>
                </label>
              </div>
            </article>
          ))
        )}
        <Pagination page={page > pageCount ? pageCount : page} pageCount={pageCount} onPageChange={setPage} label="applications" />
      </section>
    </main>
  );
}
