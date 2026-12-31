import { useCallback, useEffect, useState } from "react";
import {
  createCareerCatalogueItem,
  deleteCareerCatalogueItem,
  getCareerCatalogue,
  updateCareerCatalogueItem,
} from "../../services/careerPlanningService";
import {
  deleteInternshipPoster,
  getAdminInternshipPosters,
  uploadInternshipPoster,
} from "../../services/internshipPosterService";
import "./CareerCatalogue.css";

const emptyCourse = {
  programme: "",
  course_code: "",
  course_name: "",
  year: "1",
  semester: "1",
  description: "",
  learning_outcomes: "",
  is_elective: false,
};

function CareerCatalogue({ admin }) {
  const [catalogue, setCatalogue] = useState({ programmes: [], courses: [], career_roles: [], companies: [] });
  const [activeSection, setActiveSection] = useState("posters");
  const [course, setCourse] = useState(emptyCourse);
  const [role, setRole] = useState({ title: "", description: "", industry_sector: "", course_ids: [] });
  const [company, setCompany] = useState({ company_name: "", industry_sector: "", website_url: "", description: "" });
  const [posters, setPosters] = useState([]);
  const [posterImage, setPosterImage] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [postersLoading, setPostersLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const loadCatalogue = useCallback(async () => {
    setError("");
    try {
      setCatalogue(await getCareerCatalogue());
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getCareerCatalogue()
      .then((data) => { if (active) setCatalogue(data); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getAdminInternshipPosters(admin)
      .then((items) => { if (active) setPosters(items); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setPostersLoading(false); });
    return () => { active = false; };
  }, [admin]);

  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (activeSection === "posters" && !posterImage) {
      setError("Choose a poster image to upload.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      if (activeSection === "posters") {
        const uploadedPoster = await uploadInternshipPoster(admin, posterImage);
        setPosterImage(null);
        form.reset();
        setPosters((items) => [uploadedPoster, ...items]);
        setSuccess("Internship poster uploaded and displayed on student dashboards.");
      } else if (activeSection === "courses") {
        const data = {
          ...course,
          year: Number(course.year),
          semester: Number(course.semester),
          description: course.description || null,
          learning_outcomes: course.learning_outcomes || null,
        };
        if (editingId) await updateCareerCatalogueItem(admin, "courses", editingId, data);
        else await createCareerCatalogueItem(admin, "courses", data);
        setCourse((current) => ({ ...emptyCourse, programme: current.programme }));
        setSuccess(editingId ? "Course updated." : "Course added to the FK catalogue.");
      } else if (activeSection === "career_roles") {
        const data = {
          ...role,
          course_ids: role.course_ids.map(Number),
          description: role.description || null,
          industry_sector: role.industry_sector || null,
        };
        if (editingId) await updateCareerCatalogueItem(admin, "roles", editingId, data);
        else await createCareerCatalogueItem(admin, "roles", data);
        setRole({ title: "", description: "", industry_sector: "", course_ids: [] });
        setSuccess(editingId ? "Career opportunity updated." : "Career opportunity added to the directory.");
      } else {
        const data = {
          ...company,
          industry_sector: company.industry_sector || null,
          website_url: company.website_url || null,
          description: company.description || null,
        };
        if (editingId) await updateCareerCatalogueItem(admin, "companies", editingId, data);
        else await createCareerCatalogueItem(admin, "companies", data);
        setCompany({ company_name: "", industry_sector: "", website_url: "", description: "" });
        setSuccess(editingId ? "Target company updated." : "Target company added to the directory.");
      }
      setEditingId(null);
      if (activeSection !== "posters") await loadCatalogue();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const removeItem = async (type, id) => {
    setError("");
    setSuccess("");
    try {
      await deleteCareerCatalogueItem(admin, type, id);
      setSuccess("Catalogue item removed.");
      await loadCatalogue();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removePoster = async (posterId) => {
    setError("");
    setSuccess("");
    try {
      await deleteInternshipPoster(admin, posterId);
      setPosters((items) => items.filter((poster) => poster.poster_id !== posterId));
      setSuccess("Internship poster removed from student dashboards.");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const beginEdit = (item) => {
    setError("");
    setSuccess("");
    if (activeSection === "courses") {
      setEditingId(item.course_id);
      setCourse({
        programme: item.programme,
        course_code: item.course_code,
        course_name: item.course_name,
        year: String(item.year),
        semester: String(item.semester),
        description: item.description || "",
        learning_outcomes: item.learning_outcomes || "",
        is_elective: item.is_elective,
      });
    } else if (activeSection === "career_roles") {
      setEditingId(item.career_role_id);
      setRole({
        title: item.title,
        description: item.description || "",
        industry_sector: item.industry_sector || "",
        course_ids: item.course_ids.map(String),
      });
    } else {
      setEditingId(item.company_id);
      setCompany({
        company_name: item.company_name,
        industry_sector: item.industry_sector || "",
        website_url: item.website_url || "",
        description: item.description || "",
      });
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setCourse((current) => ({ ...emptyCourse, programme: current.programme }));
    setRole({ title: "", description: "", industry_sector: "", course_ids: [] });
    setCompany({ company_name: "", industry_sector: "", website_url: "", description: "" });
  };

  const sectionLabel = activeSection === "companies" ? "Company directory" : "Internship posters";

  return (
    <main className="career-catalogue-page">
      <header className="career-catalogue-header">
        <div>
          <p>FK curriculum and career planning</p>
          <h1>Career catalogue</h1>
          <span>Manage the company directory and publish internship posters for students.</span>
        </div>
      </header>
      {error && <div className="career-catalogue-notice is-error" role="alert">{error}</div>}
      {success && <div className="career-catalogue-notice is-success" role="status">{success}</div>}
      <div className="career-catalogue-tabs" role="tablist" aria-label="FK Career Catalogue sections">
        {[
          ["posters", "Internship posters"],
          ["companies", "Company directory"],
        ].map(([key, label]) => (
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === key}
            key={key}
            onClick={() => { if (editingId) cancelEdit(); setActiveSection(key); setError(""); setSuccess(""); }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="career-catalogue-columns">
        <form className="career-catalogue-form" onSubmit={submit}>
          <h2>{editingId ? "Edit" : "Add"} {sectionLabel.toLowerCase()}</h2>
          {activeSection === "courses" && (
            <>
              <label>Programme
                <select required value={course.programme} onChange={(event) => setCourse({ ...course, programme: event.target.value })}>
                  <option value="">Select programme</option>
                  {catalogue.programmes.map((programme) => <option key={programme} value={programme}>{programme}</option>)}
                </select>
              </label>
              <div className="career-catalogue-two-fields">
                <label>Course code<input required maxLength={30} value={course.course_code} onChange={(event) => setCourse({ ...course, course_code: event.target.value })} /></label>
                <label>Course name<input required maxLength={255} value={course.course_name} onChange={(event) => setCourse({ ...course, course_name: event.target.value })} /></label>
              </div>
              <div className="career-catalogue-two-fields">
                <label>Year
                  <select value={course.year} onChange={(event) => setCourse({ ...course, year: event.target.value })}>
                    {[1, 2, 3, 4].map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <label>Semester
                  <select value={course.semester} onChange={(event) => setCourse({ ...course, semester: event.target.value })}>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
              </div>
              <label>Course description<textarea rows="3" value={course.description} onChange={(event) => setCourse({ ...course, description: event.target.value })} /></label>
              <label>Learning outcomes<textarea rows="3" value={course.learning_outcomes} onChange={(event) => setCourse({ ...course, learning_outcomes: event.target.value })} /></label>
              <label className="career-catalogue-checkbox"><input type="checkbox" checked={course.is_elective} onChange={(event) => setCourse({ ...course, is_elective: event.target.checked })} />Elective course</label>
            </>
          )}
          {activeSection === "career_roles" && (
            <>
              <label>Career opportunity<input required maxLength={160} value={role.title} onChange={(event) => setRole({ ...role, title: event.target.value })} /></label>
              <label>Industry sector<input maxLength={120} value={role.industry_sector} onChange={(event) => setRole({ ...role, industry_sector: event.target.value })} /></label>
              <label>Description<textarea rows="4" value={role.description} onChange={(event) => setRole({ ...role, description: event.target.value })} /></label>
              <label>Related courses
                <select multiple value={role.course_ids} onChange={(event) => setRole({ ...role, course_ids: Array.from(event.target.selectedOptions, (option) => option.value) })}>
                  {catalogue.courses.map((item) => <option key={item.course_id} value={item.course_id}>{item.course_code} · {item.course_name} ({item.programme})</option>)}
                </select>
              </label>
              <small>Use Ctrl or Command to select more than one course.</small>
            </>
          )}
          {activeSection === "companies" && (
            <>
              <label>Company name<input required maxLength={200} value={company.company_name} onChange={(event) => setCompany({ ...company, company_name: event.target.value })} /></label>
              <label>Industry sector<input maxLength={120} value={company.industry_sector} onChange={(event) => setCompany({ ...company, industry_sector: event.target.value })} /></label>
              <label>Website<input type="url" maxLength={500} value={company.website_url} onChange={(event) => setCompany({ ...company, website_url: event.target.value })} /></label>
              <label>Description<textarea rows="4" value={company.description} onChange={(event) => setCompany({ ...company, description: event.target.value })} /></label>
            </>
          )}
          {activeSection === "posters" && (
            <>
              <p>Upload an image-only internship announcement. It will appear on the student dashboard without an external link or closing-date field.</p>
              <label>Poster image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => setPosterImage(event.target.files?.[0] || null)}
                  required
                />
              </label>
              <small>PNG, JPEG or WebP; maximum file size 5 MB.</small>
            </>
          )}
          {activeSection === "posters" ? (
            <div className="career-catalogue-form-actions">
              <button type="submit" disabled={saving || !posterImage}>{saving ? "Uploading…" : "Upload poster"}</button>
            </div>
          ) : (
            <div className="career-catalogue-form-actions">
              <button type="submit" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Add to catalogue"}</button>
              {editingId && <button type="button" className="career-catalogue-cancel" onClick={cancelEdit}>Cancel</button>}
            </div>
          )}
        </form>

        <section className="career-catalogue-list">
          <h2>{sectionLabel}</h2>
          {loading && activeSection !== "posters" ? <p>Loading catalogue…</p> : null}
          {activeSection === "posters" && postersLoading && <p>Loading posters…</p>}
          {activeSection === "posters" && !postersLoading && posters.length === 0 && <p>No internship posters uploaded yet.</p>}
          {!loading && activeSection === "courses" && (catalogue.courses.length ? catalogue.courses.map((item) => (
            <article key={item.course_id}>
              <div><strong>{item.course_code} · {item.course_name}</strong><small>{item.programme} · Year {item.year}, Semester {item.semester}</small></div>
              <div className="career-catalogue-row-actions">
                <button type="button" onClick={() => beginEdit(item)}>Edit</button>
                <button type="button" aria-label={`Delete ${item.course_code}`} onClick={() => removeItem("courses", item.course_id)}>Remove</button>
              </div>
            </article>
          )) : !loading && <p>No courses added yet.</p>)}
          {!loading && activeSection === "career_roles" && (catalogue.career_roles.length ? catalogue.career_roles.map((item) => (
            <article key={item.career_role_id}>
              <div><strong>{item.title}</strong><small>{item.industry_sector || "Sector not specified"} · {item.courses.length} linked courses</small></div>
              <div className="career-catalogue-row-actions">
                <button type="button" onClick={() => beginEdit(item)}>Edit</button>
                <button type="button" aria-label={`Delete ${item.title}`} onClick={() => removeItem("roles", item.career_role_id)}>Remove</button>
              </div>
            </article>
          )) : !loading && <p>No career opportunities added yet.</p>)}
          {!loading && activeSection === "companies" && (catalogue.companies.length ? catalogue.companies.map((item) => (
            <article key={item.company_id}>
              <div><strong>{item.company_name}</strong><small>{item.industry_sector || "Sector not specified"}</small></div>
              <div className="career-catalogue-row-actions">
                <button type="button" onClick={() => beginEdit(item)}>Edit</button>
                <button type="button" aria-label={`Delete ${item.company_name}`} onClick={() => removeItem("companies", item.company_id)}>Remove</button>
              </div>
            </article>
          )) : !loading && <p>No target companies added yet.</p>)}
          {activeSection === "posters" && posters.map((poster) => (
            <article key={poster.poster_id} className="career-catalogue-poster-row">
              <img src={poster.image_url} alt={`Internship poster ${poster.poster_id}`} />
              <div><strong>Internship poster</strong><small>Posted {new Date(poster.created_at).toLocaleDateString()}</small></div>
              <button type="button" onClick={() => removePoster(poster.poster_id)}>Remove</button>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}

export default CareerCatalogue;
