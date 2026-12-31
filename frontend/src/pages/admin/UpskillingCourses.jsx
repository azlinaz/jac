import { useCallback, useEffect, useState } from "react";
import {
  createCourse,
  deleteCourse,
  getCourses,
  getSkills,
  updateCourseUrl,
} from "../../services/adminService";
import Pagination from "../../components/Pagination";
import "./UpskillingCourses.css";

const PAGE_SIZE = 30;

function ActionIcon({ name }) {
  if (name === "view") {
    return (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M2.5 10s2.7-5 7.5-5 7.5 5 7.5 5-2.7 5-7.5 5-7.5-5-7.5-5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        <circle cx="10" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    );
  }
  if (name === "edit") {
    return (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="m3.5 13.8-.8 3.5 3.5-.8L16.8 5.9a1.8 1.8 0 0 0-2.6-2.6L3.5 13.8Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="m12.9 4.7 2.5 2.5" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4.5 6h11l-.8 11H5.3L4.5 6Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M3 4h14M8 4V2.5h4V4m-3 5v4m2-4v4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function getSafeCourseUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function UpskillingCourses({ admin, onBackToDashboard }) {
  const [skills, setSkills] = useState([]);
  const [courses, setCourses] = useState([]);
  const [page, setPage] = useState(1);
  const [urlDrafts, setUrlDrafts] = useState({});
  const [newSkill, setNewSkill] = useState({ name: "", url: "" });
  const [editingCourseId, setEditingCourseId] = useState(null);
  const [editUrl, setEditUrl] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingSkill, setSavingSkill] = useState("");
  const [savingNewSkill, setSavingNewSkill] = useState(false);
  const [savingCourseId, setSavingCourseId] = useState(null);
  const [deletingCourseId, setDeletingCourseId] = useState(null);

  const fetchCatalog = useCallback(() => Promise.all([getSkills(), getCourses()]), []);

  const loadCatalog = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [skillList, courseList] = await fetchCatalog();
      setSkills(skillList);
      setCourses(courseList);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [fetchCatalog]);

  useEffect(() => {
    let cancelled = false;
    fetchCatalog()
      .then(([skillList, courseList]) => {
        if (!cancelled) {
          setSkills(skillList);
          setCourses(courseList);
        }
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [fetchCatalog]);

  const coursesForSkill = (skill) => courses.filter(
    (course) => (course.target_skill || "").trim().toLowerCase() === skill.trim().toLowerCase()
  );

  const handleAddUrl = async (event, skill) => {
    event.preventDefault();
    const courseUrl = (urlDrafts[skill] || "").trim();
    const safeUrl = getSafeCourseUrl(courseUrl);
    if (!safeUrl) {
      setError("Enter a valid URL starting with http:// or https://.");
      setSuccess("");
      return;
    }

    setError("");
    setSuccess("");
    setSavingSkill(skill);
    try {
      const skillCourses = coursesForSkill(skill);
      const courseWithoutUrl = skillCourses.find((course) => !getSafeCourseUrl(course.course_url));
      if (courseWithoutUrl) {
        await updateCourseUrl(courseWithoutUrl.course_id, safeUrl);
      } else {
        await createCourse({
          admin_id: admin.admin_id,
          target_skill: skill,
          course_title: `${skill} learning resource`,
          provider: "Learning resource",
          course_url: safeUrl,
        });
      }
      setUrlDrafts((drafts) => ({ ...drafts, [skill]: "" }));
      setSuccess(`Added a learning URL for ${skill}.`);
      await loadCatalog();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingSkill("");
    }
  };

  const handleCreateSkill = async (event) => {
    event.preventDefault();
    const targetSkill = newSkill.name.trim();
    const courseUrl = newSkill.url.trim();
    const safeUrl = courseUrl ? getSafeCourseUrl(courseUrl) : "";
    if (!targetSkill) {
      setError("Enter a skill name.");
      setSuccess("");
      return;
    }
    if (courseUrl && !safeUrl) {
      setError("Enter a valid URL starting with http:// or https://.");
      setSuccess("");
      return;
    }
    if (skills.some((skill) => skill.toLowerCase() === targetSkill.toLowerCase())) {
      setError("That skill already exists. Add its URL from the skill list.");
      setSuccess("");
      return;
    }

    setError("");
    setSuccess("");
    setSavingNewSkill(true);
    try {
      await createCourse({
        admin_id: admin.admin_id,
        target_skill: targetSkill,
        course_title: `${targetSkill} learning resource`,
        provider: safeUrl ? "Learning resource" : null,
        course_url: safeUrl || null,
      });
      setNewSkill({ name: "", url: "" });
      setSuccess(`Added ${targetSkill} to the skill list.`);
      await loadCatalog();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingNewSkill(false);
    }
  };

  const handleUpdateCourseUrl = async (event, course) => {
    event.preventDefault();
    const safeUrl = getSafeCourseUrl(editUrl.trim());
    if (!safeUrl) {
      setError("Enter a valid URL starting with http:// or https://.");
      setSuccess("");
      return;
    }

    setError("");
    setSuccess("");
    setSavingCourseId(course.course_id);
    try {
      await updateCourseUrl(course.course_id, safeUrl);
      setEditingCourseId(null);
      setEditUrl("");
      setSuccess(`Updated the learning URL for ${course.target_skill}.`);
      await loadCatalog();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingCourseId(null);
    }
  };

  const handleDeleteCourse = async (course) => {
    if (!window.confirm(`Delete "${course.course_title}"?`)) return;

    setError("");
    setSuccess("");
    setDeletingCourseId(course.course_id);
    try {
      await deleteCourse(course.course_id);
      setSuccess(`Deleted the learning resource for ${course.target_skill}.`);
      await loadCatalog();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDeletingCourseId(null);
    }
  };

  const startEditingCourse = (course) => {
    setEditingCourseId(course.course_id);
    setEditUrl(course.course_url || "");
    setError("");
    setSuccess("");
  };

  return (
    <main className="admin-page admin-upskilling">
      <header className="admin-upskilling__header">
        <div className="admin-upskilling__intro">
          <button type="button" className="admin-upskilling__back" onClick={onBackToDashboard}>
            <span aria-hidden="true">←</span>
            Back to Dashboard
          </button>
          <h1>Upskilling Courses</h1>
          <p>Add learning URLs for skills and introduce new skills for students.</p>
        </div>
        <div className="admin-upskilling__hero-art" aria-hidden="true">
          <div className="admin-upskilling__art-orbit" />
          <div className="admin-upskilling__art-tile">
            <svg viewBox="0 0 64 64" fill="none">
              <path d="m8 25 24-13 24 13-24 13L8 25Z" fill="#b68b3d" />
              <path d="M18 31v12c8 7 20 7 28 0V31l-14 8-14-8Z" fill="#3f8178" />
              <path d="M55 26v14" stroke="#526778" strokeWidth="3" strokeLinecap="round" />
              <circle cx="55" cy="44" r="3" fill="#b65f52" />
            </svg>
          </div>
          <div className="admin-upskilling__art-note">
            <span />
            <span />
            <span />
          </div>
        </div>
      </header>

      <form className="admin-card admin-upskilling__create" onSubmit={handleCreateSkill}>
        <h2>Create a new skill</h2>
        <div className="admin-upskilling__create-fields">
          <label>
            Skill name <span aria-hidden="true">*</span>
            <input
              value={newSkill.name}
              onChange={(event) => setNewSkill((value) => ({ ...value, name: event.target.value }))}
              placeholder="e.g. Data analysis"
              required
            />
          </label>
          <label>
            Learning URL <span className="admin-upskilling__optional">(optional)</span>
            <input
              type="url"
              value={newSkill.url}
              onChange={(event) => setNewSkill((value) => ({ ...value, url: event.target.value }))}
              placeholder="https://..."
            />
          </label>
        </div>
        <button className="admin-upskilling__primary" type="submit" disabled={savingNewSkill}>
          {savingNewSkill ? "Creating..." : "Create skill"}
        </button>
      </form>

      {error && <p className="admin-upskilling__feedback admin-upskilling__feedback--error" role="alert">{error}</p>}
      {success && <p className="admin-upskilling__feedback admin-upskilling__feedback--success" role="status">{success}</p>}

      <section className="admin-upskilling__existing" aria-labelledby="admin-upskilling-existing-title">
        <div className="admin-upskilling__section-heading">
          <h2 id="admin-upskilling-existing-title">Existing skills</h2>
        </div>
        {loading ? (
          <p className="admin-upskilling__empty" role="status">Loading skills...</p>
        ) : skills.length === 0 ? (
          <p className="admin-upskilling__empty">No skills found yet. Create a skill above to get started.</p>
        ) : (
          <div className="admin-upskilling__list">
            {skills.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((skill) => {
              const skillCourses = coursesForSkill(skill);
              const linkedCourses = skillCourses.filter((course) => getSafeCourseUrl(course.course_url));
              const missingCourse = skillCourses.find((course) => !getSafeCourseUrl(course.course_url));
              const needsUrl = Boolean(missingCourse) || skillCourses.length === 0;

              return (
                <article key={skill} className="admin-card admin-upskilling__skill">
                  <div className="admin-upskilling__skill-icon" aria-hidden="true">
                    {skill.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="admin-upskilling__skill-content">
                    <header className="admin-upskilling__skill-header">
                      <h3>{skill}</h3>
                      <span className={`admin-upskilling__status ${linkedCourses.length ? "admin-upskilling__status--added" : "admin-upskilling__status--needed"}`}>
                        {linkedCourses.length ? "URL added" : "URL needed"}
                      </span>
                    </header>

                    {linkedCourses.map((course) => {
                      const courseUrl = getSafeCourseUrl(course.course_url);
                      const editing = editingCourseId === course.course_id;
                      const busy = savingCourseId === course.course_id || deletingCourseId === course.course_id;

                      return (
                        <div className="admin-upskilling__resource-wrap" key={course.course_id}>
                          <div className="admin-upskilling__resource">
                            <div className="admin-upskilling__resource-info">
                              <strong>{course.course_title}</strong>
                              {course.provider && <span>{course.provider}</span>}
                              <a href={courseUrl} target="_blank" rel="noopener noreferrer">{course.course_url}</a>
                            </div>
                            <div className="admin-upskilling__resource-actions">
                              <a className="admin-upskilling__action" href={courseUrl} target="_blank" rel="noopener noreferrer">
                                <ActionIcon name="view" />
                                View
                              </a>
                              <button type="button" className="admin-upskilling__action" onClick={() => startEditingCourse(course)} disabled={busy}>
                                <ActionIcon name="edit" />
                                Edit
                              </button>
                              <button type="button" className="admin-upskilling__action admin-upskilling__action--delete" onClick={() => handleDeleteCourse(course)} disabled={busy}>
                                <ActionIcon name="delete" />
                                {deletingCourseId === course.course_id ? "Deleting..." : "Delete"}
                              </button>
                            </div>
                          </div>
                          {editing && (
                            <form className="admin-upskilling__edit-form" onSubmit={(event) => handleUpdateCourseUrl(event, course)}>
                              <label>
                                Learning URL
                                <input type="url" value={editUrl} onChange={(event) => setEditUrl(event.target.value)} required />
                              </label>
                              <button className="admin-upskilling__primary" type="submit" disabled={savingCourseId === course.course_id}>
                                {savingCourseId === course.course_id ? "Saving..." : "Save URL"}
                              </button>
                              <button
                                className="admin-upskilling__cancel"
                                type="button"
                                onClick={() => { setEditingCourseId(null); setEditUrl(""); }}
                                disabled={savingCourseId === course.course_id}
                              >
                                Cancel
                              </button>
                            </form>
                          )}
                        </div>
                      );
                    })}

                    {needsUrl && (
                      <form className="admin-upskilling__add-form" onSubmit={(event) => handleAddUrl(event, skill)}>
                        <label htmlFor={`skill-url-${skill}`}>Learning URL</label>
                        <input
                          id={`skill-url-${skill}`}
                          type="url"
                          value={urlDrafts[skill] || ""}
                          onChange={(event) => setUrlDrafts((drafts) => ({ ...drafts, [skill]: event.target.value }))}
                          placeholder="https://..."
                          required
                        />
                        <span className="admin-upskilling__hint">
                          {missingCourse ? "Adds a URL to the existing resource" : "Adds a resource for this skill"}
                        </span>
                        <button className="admin-upskilling__primary" type="submit" disabled={savingSkill === skill}>
                          {savingSkill === skill ? "Saving..." : "Add URL"}
                        </button>
                        {missingCourse && (
                          <button
                            className="admin-upskilling__cancel"
                            type="button"
                            onClick={() => handleDeleteCourse(missingCourse)}
                            disabled={deletingCourseId === missingCourse.course_id}
                          >
                            {deletingCourseId === missingCourse.course_id ? "Deleting..." : "Delete resource"}
                          </button>
                        )}
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
            <Pagination
              page={page > Math.max(1, Math.ceil(skills.length / PAGE_SIZE)) ? Math.max(1, Math.ceil(skills.length / PAGE_SIZE)) : page}
              pageCount={Math.max(1, Math.ceil(skills.length / PAGE_SIZE))}
              onPageChange={setPage}
              label="skills"
            />
          </div>
        )}
      </section>
    </main>
  );
}

export default UpskillingCourses;
