import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { downloadCareerAnalytics, getCareerAnalytics } from "../../services/adminService";

const CHART_COLORS = ["#654782", "#3f8178", "#bd842c", "#b65f52"];

function toDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function ChartCard({ title, description, children, empty }) {
  return (
    <section className="admin-card admin-analytics-card">
      <div className="admin-analytics-card-heading">
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {empty ? <div className="admin-chart-empty">No records are available for this period.</div> : children}
    </section>
  );
}

function CareerAnalytics({ admin }) {
  const defaultEnd = useMemo(() => new Date(), []);
  const [startDate, setStartDate] = useState(() => {
    const start = new Date(defaultEnd);
    start.setDate(start.getDate() - 89);
    return toDateInput(start);
  });
  const [endDate, setEndDate] = useState(() => toDateInput(defaultEnd));
  const [industrySector, setIndustrySector] = useState("");
  const [skillType, setSkillType] = useState("all");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState("");

  useEffect(() => {
    if (!startDate || !endDate || startDate > endDate) {
      return undefined;
    }

    let active = true;
    getCareerAnalytics(admin, startDate, endDate, industrySector, skillType)
      .then((result) => {
        if (active) setAnalytics(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [admin, startDate, endDate, industrySector, skillType]);

  const dateRangeError = !startDate || !endDate || startDate > endDate
    ? "Choose a valid date range."
    : "";
  const analyticsMatchesSelectedPeriod = analytics?.period.start_date === startDate
    && analytics?.period.end_date === endDate
    && analytics?.filters.industry_sector === (industrySector || null)
    && analytics?.filters.skill_type === skillType;
  const updateStartDate = (value) => {
    setStartDate(value);
    setError("");
    setLoading(Boolean(value && endDate && value <= endDate));
  };
  const updateEndDate = (value) => {
    setEndDate(value);
    setError("");
    setLoading(Boolean(startDate && value && startDate <= value));
  };

  const handleExport = async (format) => {
    setExporting(format);
    setError("");
    try {
      const report = await downloadCareerAnalytics(admin, startDate, endDate, format, industrySector, skillType);
      const url = URL.createObjectURL(report);
      const link = document.createElement("a");
      link.href = url;
      link.download = `career-analytics.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setExporting("");
    }
  };

  const summary = analytics?.summary;
  const hasReadiness = (analytics?.readiness?.distribution || []).some((item) => item.value > 0);
  const hasResumeScores = (analytics?.resumes?.score_distribution || []).some((item) => item.value > 0);
  const hasSimulationOutcomes = (analytics?.simulations?.pass_fail || []).some((item) => item.value > 0);
  const hasRegistrationTrend = (analytics?.trends?.registrations || []).some((item) => item.value > 0);
  const hasActivityTrend = (analytics?.trends?.activity || []).some((item) => item.value > 0);
  const hasReadinessTrend = (analytics?.trends?.readiness || []).some((item) => item.value !== null);
  const hasSimulationTrend = (analytics?.trends?.simulation_completions || []).some((item) => item.value > 0);
  const overviewTrend = useMemo(
    () => (analytics?.trends?.registrations || []).map((item, index) => ({
      date: item.date,
      registrations: item.value,
      activeStudents: analytics.trends.activity[index]?.value ?? 0,
    })),
    [analytics],
  );

  return (
    <main className="admin-page admin-analytics-page">
      <header className="admin-analytics-header">
        <div>
          <p className="admin-analytics-eyebrow">Platform performance</p>
          <h1>Career Analytics</h1>
          <p>Evidence-based insights from student, resume, job, and simulation records.</p>
        </div>
        <div className="admin-analytics-filters">
          <label>
            From
            <input type="date" value={startDate} max={endDate} onChange={(event) => updateStartDate(event.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={endDate} min={startDate} onChange={(event) => updateEndDate(event.target.value)} />
          </label>
          <label>
            Industry sector
            <select value={industrySector} onChange={(event) => { setIndustrySector(event.target.value); setLoading(true); setError(""); }}>
              <option value="">All sectors</option>
              {(analytics?.filters.available_industry_sectors || []).map((sector) => (
                <option key={sector} value={sector}>{sector}</option>
              ))}
            </select>
          </label>
          <label>
            Skill type
            <select value={skillType} onChange={(event) => { setSkillType(event.target.value); setLoading(true); setError(""); }}>
              <option value="all">All skills</option>
              <option value="Technical skill">Technical skills</option>
              <option value="Soft skill">Soft skills</option>
            </select>
          </label>
          <div className="admin-export-actions">
            <button type="button" className="admin-export-button" disabled={loading || Boolean(exporting) || Boolean(dateRangeError)} onClick={() => handleExport("pdf")}>
              {exporting === "pdf" ? "Preparing PDF..." : "Export PDF"}
            </button>
            <button type="button" className="admin-export-button" disabled={loading || Boolean(exporting) || Boolean(dateRangeError)} onClick={() => handleExport("xlsx")}>
              {exporting === "xlsx" ? "Preparing Excel..." : "Export Excel"}
            </button>
          </div>
        </div>
        <p className="admin-filter-scope">Industry and skill-type filters apply to skill-gap, job-demand, and opportunity charts. Other KPIs and charts use the selected date range.</p>
      </header>

      {(error || dateRangeError) && <div className="admin-analytics-error" role="alert">{error || dateRangeError}</div>}
      {loading && analytics && <div className="admin-analytics-loading" role="status">Updating analytics...</div>}
      {loading && !analytics ? (
        <div className="admin-analytics-loading" role="status">Loading career analytics...</div>
      ) : analytics && analyticsMatchesSelectedPeriod && (
        <>
          <section className="admin-analytics-kpis" aria-label="Career analytics summary">
            {[
              ["Registered students", summary.total_registered_students, "All student accounts"],
              ["Active students", summary.active_students, "Activity within selected dates"],
              ["Resumes evaluated", summary.total_resumes_evaluated, `Average ATS ${summary.average_ats_score ?? "—"}`],
              ["Completed simulations", summary.completed_simulations, `Average score ${summary.average_simulation_score ?? "—"}`],
              ["Industry users", summary.total_industry_users, "All industry accounts"],
            ].map(([label, value, note]) => (
              <article className="admin-card admin-kpi-card" key={label}>
                <span>{label}</span>
                <strong>{loading ? "…" : value}</strong>
                <small>{note}</small>
              </article>
            ))}
          </section>

          <div className="admin-analytics-section-heading">
            <h2>Student overview</h2>
            <span>{analytics.period.start_date} – {analytics.period.end_date}</span>
          </div>
          <section className="admin-analytics-grid admin-analytics-grid-two">
            <ChartCard title="Registrations and activity" description="New registrations and distinct students with recorded activity per day." empty={!hasRegistrationTrend && !hasActivityTrend}>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={overviewTrend}>
                  <CartesianGrid stroke="#e1e6e3" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={24} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="registrations" name="Registrations" stroke="#654782" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="activeStudents" name="Active students" stroke="#3f8178" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Career readiness" description={`Existing score formula: ${analytics.readiness.formula}`} empty={!hasReadiness}>
              <div className="admin-chart-kpi">Average readiness <strong>{summary.average_career_readiness ?? "—"}</strong></div>
              <ResponsiveContainer width="100%" height={235}>
                <PieChart>
                  <Pie data={analytics.readiness.distribution} dataKey="value" nameKey="name" innerRadius={58} outerRadius={86} paddingAngle={3}>
                    {analytics.readiness.distribution.map((item, index) => (
                      <Cell key={item.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </section>

          <section className="admin-analytics-grid admin-analytics-grid-two">
            <ChartCard title="Readiness trend" description="Average saved career-readiness score by date." empty={!hasReadinessTrend}>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={analytics.trends.readiness}>
                  <CartesianGrid stroke="#e1e6e3" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={24} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="value" name="Average readiness" stroke="#654782" strokeWidth={2} connectNulls dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Resume quality scores" description={`Average ATS compatibility ${summary.average_ats_score ?? "not available"}; average resume quality ${summary.average_resume_quality_score ?? "not available"}.`} empty={!hasResumeScores}>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={analytics.resumes.score_distribution}>
                  <CartesianGrid stroke="#e1e6e3" strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="value" name="Evaluations" fill="#4e78a7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </section>

          <section className="admin-analytics-grid admin-analytics-grid-two">
            <ChartCard title="Recorded resume weaknesses" description="Counts are based on issue and missing-section data from completed evaluations." empty={!analytics.resumes.weaknesses.length}>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={analytics.resumes.weaknesses} layout="vertical" margin={{ left: 22, right: 12 }}>
                  <CartesianGrid stroke="#e1e6e3" strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={175} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="value" name="Evaluations" fill="#b65f52" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Most common student skill gaps" description={analytics.skills.gap_source} empty={!analytics.skills.gaps.length}>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={analytics.skills.gaps} layout="vertical" margin={{ left: 10, right: 12 }}>
                  <CartesianGrid stroke="#e1e6e3" strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={125} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value, _name, item) => [`${value} students · ${item.payload.type}`, "Affected"]} />
                  <Bar dataKey="students_affected" name="Students affected" fill="#bd842c" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </section>

          <div className="admin-analytics-section-heading">
            <h2>Industry demand and simulation outcomes</h2>
          </div>
          <section className="admin-analytics-grid admin-analytics-grid-two">
            <ChartCard title="Skills in current job postings" description={analytics.skills.classification_note} empty={!analytics.skills.industry_demand.length}>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={analytics.skills.industry_demand} layout="vertical" margin={{ left: 10, right: 12 }}>
                  <CartesianGrid stroke="#e1e6e3" strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={125} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value, _name, item) => [`${value} jobs · ${item.payload.type}`, "Demand"]} />
                  <Bar dataKey="jobs" name="Jobs requiring skill" fill="#3f8178" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Job opportunities by industry sector" description="Job posting counts grouped by the sector stored on the company account." empty={!analytics.skills.jobs_by_industry_sector.length}>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={analytics.skills.jobs_by_industry_sector}>
                  <CartesianGrid stroke="#e1e6e3" strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={55} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="jobs" name="Job postings" fill="#4e78a7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </section>

          <section className="admin-analytics-grid admin-analytics-grid-two">
            <ChartCard title="Simulation outcomes" description={`Pass threshold: ${analytics.simulations.pass_threshold}+ out of 100.`} empty={!hasSimulationOutcomes}>
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={analytics.simulations.pass_fail} dataKey="value" nameKey="name" innerRadius={60} outerRadius={90} paddingAngle={3}>
                    {analytics.simulations.pass_fail.map((item, index) => (
                      <Cell key={item.name} fill={index === 0 ? "#3f8178" : "#b65f52"} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Simulation performance by task level" description="Average answer score and number of submitted task answers in completed attempts." empty={!analytics.simulations.performance_by_task_level.length}>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={analytics.simulations.performance_by_task_level}>
                  <CartesianGrid stroke="#e1e6e3" strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="score" domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="count" orientation="right" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar yAxisId="score" dataKey="average_score" name="Average answer score" fill="#654782" radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="count" dataKey="attempts" name="Submitted answers" fill="#bd842c" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </section>

          <ChartCard title="Simulation participation" description={analytics.simulations.participation_note} empty={!hasSimulationTrend}>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={analytics.trends.simulation_completions}>
                <CartesianGrid stroke="#e1e6e3" strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={24} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="value" name="Completed attempts" stroke="#4e78a7" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          <section className="admin-card admin-insights-card">
            <div className="admin-analytics-card-heading">
              <h2>Career insights</h2>
              <p>Rule-based observations generated only when supporting records exist.</p>
            </div>
            {analytics.insights.length ? (
              <ul>{analytics.insights.map((insight) => <li key={insight}>{insight}</li>)}</ul>
            ) : (
              <p className="admin-analytics-muted">There is not enough activity in this date range to produce reliable observations.</p>
            )}
          </section>

          <details className="admin-card admin-data-notes">
            <summary>Data definitions and availability</summary>
            <ul>{analytics.data_limitations.map((note) => <li key={note}>{note}</li>)}</ul>
            <p>{analytics.skills.classification_note}</p>
          </details>
        </>
      )}
    </main>
  );
}

export default CareerAnalytics;
