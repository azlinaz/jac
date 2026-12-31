import { useEffect, useMemo, useState } from "react";
import {
  getCareerCatalogue,
  getCareerRecommendations,
  getStudentCareerPlan,
  saveStudentCareerPlan,
} from "../../services/careerPlanningService";
import "./CareerPlan.css";

function CareerPlan({ student }) {
  const [catalogue, setCatalogue] = useState({ programmes: [], courses: [], career_roles: [], companies: [] });
  const [form, setForm] = useState({
    programme: "",
    year_of_study: "1",
    current_semester: "1",
    expected_internship_date: "",
    target_role_id: "",
    interests: "",
    company_ids: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [recommendations, setRecommendations] = useState(null);

  useEffect(() => {
    if (!form.programme) return;
    let active = true;
    getCareerRecommendations(student.student_id, form.programme)
      .then((data) => {
        if (active) setRecommendations(data);
      })
      .catch(() => {
        if (active) setRecommendations(null);
      });
    return () => { active = false; };
  }, [form.programme, student.student_id]);

  useEffect(() => {
    let active = true;
    Promise.all([getCareerCatalogue(), getStudentCareerPlan(student.student_id)])
      .then(([catalog, plan]) => {
        if (!active) return;
        setCatalogue(catalog);
        const programme = catalog.programmes.includes(plan?.programme)
          ? plan.programme
          : catalog.programmes.includes(student.programme)
            ? student.programme
            : catalog.programmes[0] || "";
        setForm({
          programme,
          year_of_study: String(plan?.year_of_study || 1),
          current_semester: String(plan?.current_semester || 1),
          expected_internship_date: plan?.expected_internship_date || "",
          target_role_id: plan?.target_role_id ? String(plan.target_role_id) : "",
          interests: plan?.interests || "",
          company_ids: plan?.company_ids || [],
        });
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [student.programme, student.student_id]);

  const careerRecommendations = useMemo(
    () => catalogue.career_roles
      .map((role) => ({
        ...role,
        relatedCourses: role.courses.filter((course) => course.programme === form.programme),
      }))
      .filter((role) => role.relatedCourses.length > 0)
      .sort((first, second) =>
        second.relatedCourses.length - first.relatedCourses.length
        || first.title.localeCompare(second.title),
      ),
    [catalogue.career_roles, form.programme],
  );
  const otherOpportunities = catalogue.career_roles.filter(
    (role) => !role.courses.some((course) => course.programme === form.programme),
  );
  const selectedRole = catalogue.career_roles.find(
    (role) => String(role.career_role_id) === form.target_role_id,
  );
  const internshipTiming = form.programme.startsWith("Cyber Security")
    ? "Typical internship timing for Cyber Security is Semesters 7–8."
    : "Typical internship timing for this programme is Semester 8.";

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setError("");
    setSuccess("");
  };

  const toggleCompany = (companyId) => {
    setForm((current) => ({
      ...current,
      company_ids: current.company_ids.includes(companyId)
        ? current.company_ids.filter((id) => id !== companyId)
        : [...current.company_ids, companyId],
    }));
    setSuccess("");
  };

  const savePlan = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await saveStudentCareerPlan(student.student_id, {
        programme: form.programme,
        year_of_study: Number(form.year_of_study),
        current_semester: Number(form.current_semester),
        expected_internship_date: form.expected_internship_date || null,
        target_role_id: form.target_role_id ? Number(form.target_role_id) : null,
        interests: form.interests || null,
        company_ids: form.company_ids,
      });
      setRecommendations(await getCareerRecommendations(student.student_id, form.programme));
      setSuccess("Your career plan has been saved.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <main className="career-plan-page"><p>Loading your career plan…</p></main>;

  return (
    <main className="career-plan-page">
      <header className="career-plan-header">
        <p className="career-plan-eyebrow">Career planning</p>
        <h1>Build your FK career plan</h1>
        <p>Set your study stage, internship timing and career targets. Your course catalogue and role suggestions are maintained by FK administrators.</p>
      </header>

      {error && <div className="career-plan-notice career-plan-error" role="alert">{error}</div>}
      {success && <div className="career-plan-notice career-plan-success" role="status">{success}</div>}

      <form className="career-plan-layout" onSubmit={savePlan}>
        <section className="career-plan-card">
          <h2>Your academic timeline</h2>
          <label>
            Programme
            <select name="programme" value={form.programme} onChange={updateField} required>
              {catalogue.programmes.map((programme) => <option key={programme} value={programme}>{programme}</option>)}
            </select>
          </label>
          <div className="career-plan-fields">
            <label>
              Year of study
              <select name="year_of_study" value={form.year_of_study} onChange={updateField}>
                {[1, 2, 3, 4].map((year) => <option key={year} value={year}>Year {year}</option>)}
              </select>
            </label>
            <label>
              Current semester
              <select name="current_semester" value={form.current_semester} onChange={updateField}>
                <option value="1">Semester 1</option>
                <option value="2">Semester 2</option>
              </select>
            </label>
          </div>
          <label>
            Expected internship start date
            <input
              type="date"
              name="expected_internship_date"
              value={form.expected_internship_date}
              onChange={updateField}
            />
          </label>
          <label>
            Career interests
            <textarea
              name="interests"
              value={form.interests}
              onChange={updateField}
              rows="4"
              placeholder="For example: systems administration, networking, databases, software quality"
            />
          </label>
          <p className="career-plan-hint">{internshipTiming} Set your expected start date to match your cohort calendar.</p>
        </section>

        <section className="career-plan-card">
          <h2>Recommended career opportunities</h2>
          <p>All catalogue opportunities are considered. Programme/course mappings add relevance, but do not exclude roles from other programmes.</p>
          {recommendations?.opportunities?.length > 0 ? (
            <div className="career-plan-role-list">
              {recommendations.opportunities.map((opportunity) => (
                <button
                  type="button"
                  key={opportunity.career_role_id}
                  className={`career-plan-role${form.target_role_id === String(opportunity.career_role_id) ? " is-selected" : ""}`}
                  onClick={() => {
                    setForm((current) => ({ ...current, target_role_id: String(opportunity.career_role_id) }));
                    setSuccess("");
                  }}
                  aria-pressed={form.target_role_id === String(opportunity.career_role_id)}
                >
                  <strong>{opportunity.title} — {opportunity.match_score}% match</strong>
                  {opportunity.industry_sector && <span>{opportunity.industry_sector}</span>}
                  {opportunity.description && <small>{opportunity.description}</small>}
                  <small>Skills {opportunity.skill_match}% · Achievements {opportunity.achievement_match}% · Interests {opportunity.interest_match}% · Programme relevance {opportunity.programme_relevance}%</small>
                  <small>{form.target_role_id === String(opportunity.career_role_id) ? "Your target career" : "Select as my target career"}</small>
                </button>
              ))}
            </div>
          ) : null}
          {careerRecommendations.length === 0 ? (
            <p className="career-plan-empty">Recommendations will appear once an administrator adds career opportunities.</p>
          ) : !recommendations?.opportunities?.length && (
            <div className="career-plan-role-list">
              {careerRecommendations.map((role) => (
                <button
                  type="button"
                  key={role.career_role_id}
                  className={`career-plan-role${form.target_role_id === String(role.career_role_id) ? " is-selected" : ""}`}
                  onClick={() => {
                    setForm((current) => ({ ...current, target_role_id: String(role.career_role_id) }));
                    setSuccess("");
                  }}
                  aria-pressed={form.target_role_id === String(role.career_role_id)}
                >
                  <strong>{role.title}</strong>
                  {role.industry_sector && <span>{role.industry_sector}</span>}
                  {role.description && <small>{role.description}</small>}
                  <small>Mapped to {role.relatedCourses.length} courses in your programme</small>
                  <small>{form.target_role_id === String(role.career_role_id) ? "Your target career" : "Select as my target career"}</small>
                </button>
              ))}
            </div>
          )}
          {otherOpportunities.length > 0 && (
            <div className="career-plan-other-opportunities">
              <h3>Explore other career opportunities</h3>
              {otherOpportunities.map((role) => (
                <article key={role.career_role_id}>
                  <strong>{role.title}</strong>
                  {role.industry_sector && <span>{role.industry_sector}</span>}
                  {role.description && <small>{role.description}</small>}
                  <small>Not yet mapped to courses in this programme</small>
                </article>
              ))}
            </div>
          )}
          {selectedRole && (
            <div className="career-plan-linked-courses">
              <h3>Courses connected to {selectedRole.title}</h3>
              {selectedRole.courses.filter((course) => course.programme === form.programme).map((course) => (
                <p key={course.course_id}><strong>{course.course_code}</strong> · {course.course_name}</p>
              ))}
              {selectedRole.courses.filter((course) => course.programme === form.programme).length === 0 && (
                <p>No course mapping has been added for your programme yet.</p>
              )}
            </div>
          )}
        </section>

        <section className="career-plan-card career-plan-companies">
          <h2>Target companies</h2>
          <p>Choose companies you may want to work or intern with. You can update these targets as your interests develop.</p>
          {catalogue.companies.length === 0 ? (
            <p className="career-plan-empty">The company directory is empty. An administrator can add companies to get started.</p>
          ) : (
            <div className="career-plan-company-list">
              {catalogue.companies.map((company) => (
                <label key={company.company_id} className="career-plan-company">
                  <input
                    type="checkbox"
                    checked={form.company_ids.includes(company.company_id)}
                    onChange={() => toggleCompany(company.company_id)}
                  />
                  <span><strong>{company.company_name}</strong>{company.industry_sector && <small>{company.industry_sector}</small>}</span>
                </label>
              ))}
            </div>
          )}
          <button type="submit" className="career-plan-save" disabled={saving || !form.programme}>
            {saving ? "Saving…" : "Save career plan"}
          </button>
        </section>
      </form>
    </main>
  );
}

export default CareerPlan;
