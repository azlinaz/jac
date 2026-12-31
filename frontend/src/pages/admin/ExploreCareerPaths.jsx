import { useEffect, useState } from "react";
import Pagination from "../../components/Pagination";
import "./ExploreCareerPaths.css";

const API = "http://localhost:8000";
const PAGE_SIZE = 30;

export default function ExploreCareerPaths({ admin }) {
  const [paths, setPaths] = useState([]);
  const [page, setPage] = useState(1);
  const [mappingPage, setMappingPage] = useState(1);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [mappings, setMappings] = useState([]);
  const [mappingForm, setMappingForm] = useState({ programme: "", career_path_id: "", weight: 1 });
  const auth = { Authorization: `Bearer ${admin.access_token}` };

  const emptyForm = {
    name: "", description: "", typical_roles: "", core_skills: "", tools: "", certifications: "",
    salary_min: "", salary_max: "", salary_source: "", salary_last_updated: "", source_url: "",
  };
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    const response = await fetch(`${API}/explore/paths`);
    setPaths(await response.json());
    const mappingResponse = await fetch(`${API}/explore/admin/mappings`, { headers: auth });
    if (mappingResponse.ok) setMappings(await mappingResponse.json());
  };
  useEffect(() => { load().catch((e) => setError(e.message)); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setEditorOpen(true);
  };

  const openEdit = (path) => {
    setEditing(path.career_path_id);
    setEditorOpen(true);
    setForm({
      name: path.name || "",
      description: path.description || "",
      typical_roles: (path.typical_roles || []).join("\n"),
      core_skills: (path.core_skills || []).join("\n"),
      tools: (path.tools || []).join("\n"),
      certifications: (path.certifications || []).join("\n"),
      salary_min: path.salary_min ?? "",
      salary_max: path.salary_max ?? "",
      salary_source: path.salary_source || "",
      salary_last_updated: path.salary_last_updated || "",
      source_url: path.source_url || "",
    });
  };

  const lines = (value) => value.split("\n").map((item) => item.trim()).filter(Boolean);

  const savePath = async (event) => {
    event.preventDefault();
    const payload = {
      ...form,
      typical_roles: lines(form.typical_roles),
      core_skills: lines(form.core_skills),
      tools: lines(form.tools),
      certifications: lines(form.certifications),
      salary_min: form.salary_min === "" ? null : Number(form.salary_min),
      salary_max: form.salary_max === "" ? null : Number(form.salary_max),
      salary_last_updated: form.salary_last_updated || null,
    };
    const response = await fetch(`${API}/explore/admin/paths${editing ? `/${editing}` : ""}`, {
      method: editing ? "PUT" : "POST",
      headers: {...auth, "Content-Type": "application/json"},
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setError(body.detail || "Unable to save career path");
      return;
    }
    setEditing(null);
    setForm(emptyForm);
    setEditorOpen(false);
    await load();
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this career path?")) return;
    await fetch(`${API}/explore/admin/paths/${id}`, { method: "DELETE", headers: auth });
    await load();
  };

  const importFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const format = file.name.toLowerCase().endsWith(".csv") ? "csv" : "json";
    const form = new FormData();
    form.append("file", file);
    const response = await fetch(`${API}/explore/admin/import?format=${format}`, {
      method: "POST", headers: auth, body: form,
    });
    if (!response.ok) { setError("Import failed"); return; }
    await load();
  };

  const saveMapping = async (event) => {
    event.preventDefault();
    const response = await fetch(`${API}/explore/admin/mappings`, {
      method: "POST", headers: {...auth, "Content-Type": "application/json"},
      body: JSON.stringify({
        programme: mappingForm.programme,
        career_path_id: Number(mappingForm.career_path_id),
        weight: Number(mappingForm.weight),
      }),
    });
    if (!response.ok) { setError("Unable to save programme mapping"); return; }
    setMappingForm({ programme: "", career_path_id: "", weight: 1 });
    await load();
  };

  const deleteMapping = async (mappingId) => {
    await fetch(`${API}/explore/admin/mappings/${mappingId}`, { method: "DELETE", headers: auth });
    await load();
  };

  return (
    <main className="explore-career-admin">
      <header className="explore-career-admin__header">
        <div>
          <p className="explore-career-admin__eyebrow">Career catalogue</p>
          <h1>Explore Career Paths</h1>
          <p>Manage career paths used in student Explore recommendations.</p>
        </div>
        <button type="button" className="explore-career-admin__primary" onClick={openCreate}>+ Add career path</button>
      </header>

      {error && <p className="explore-career-admin__error" role="alert">{error}</p>}

      {editorOpen && (
        <form className="explore-career-admin__editor" onSubmit={savePath}>
          <div className="explore-career-admin__editor-heading">
            <h2>{editing ? "Edit career path" : "Add career path"}</h2>
            <button type="button" onClick={() => { setEditorOpen(false); setEditing(null); setForm(emptyForm); }}>Close</button>
          </div>
          <div className="explore-career-admin__form-grid">
            <label>Name<input required value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} /></label>
            <label>Description<textarea value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} /></label>
            <label>Typical roles (one per line)<textarea value={form.typical_roles} onChange={(e) => setForm({...form, typical_roles: e.target.value})} /></label>
            <label>Core skills (one per line)<textarea value={form.core_skills} onChange={(e) => setForm({...form, core_skills: e.target.value})} /></label>
            <label>Tools (one per line)<textarea value={form.tools} onChange={(e) => setForm({...form, tools: e.target.value})} /></label>
            <label>Certifications (one per line)<textarea value={form.certifications} onChange={(e) => setForm({...form, certifications: e.target.value})} /></label>
            <label>Salary minimum<input type="number" value={form.salary_min} onChange={(e) => setForm({...form, salary_min: e.target.value})} /></label>
            <label>Salary maximum<input type="number" value={form.salary_max} onChange={(e) => setForm({...form, salary_max: e.target.value})} /></label>
            <label>Salary source<input value={form.salary_source} onChange={(e) => setForm({...form, salary_source: e.target.value})} /></label>
            <label>Salary last updated<input type="date" value={form.salary_last_updated} onChange={(e) => setForm({...form, salary_last_updated: e.target.value})} /></label>
            <label>Source URL<input type="url" value={form.source_url} onChange={(e) => setForm({...form, source_url: e.target.value})} /></label>
          </div>
          <button className="explore-career-admin__primary" type="submit">{editing ? "Save changes" : "Create career path"}</button>
        </form>
      )}

      <section className="explore-career-admin__toolbar">
        <div>
          <h2>Import career paths</h2>
          <p>Upload a CSV or JSON file to add multiple career paths.</p>
        </div>
        <label className="explore-career-admin__upload">
          Choose CSV/JSON
          <input type="file" accept=".csv,.json" onChange={importFile} />
        </label>
      </section>

      <section className="explore-career-admin__list" aria-label="Career paths">
        <div className="explore-career-admin__list-heading">
          <h2>Career paths</h2>
          <span>{paths.length} total</span>
        </div>
        {paths.length === 0 ? (
          <div className="explore-career-admin__empty">No career paths have been added.</div>
        ) : paths.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((path) => (
          <article className="explore-career-admin__card" key={path.career_path_id}>
            <div className="explore-career-admin__card-copy">
              <h3>{path.name}</h3>
              <p>{path.description || "No description"}</p>
            </div>
            <div className="explore-career-admin__card-actions">
              <button type="button" className="explore-career-admin__edit" onClick={() => openEdit(path)}>Edit</button>
              <button type="button" className="explore-career-admin__delete" onClick={() => remove(path.career_path_id)}>Delete</button>
            </div>
          </article>
        ))}
        <Pagination
          page={page > Math.max(1, Math.ceil(paths.length / PAGE_SIZE)) ? Math.max(1, Math.ceil(paths.length / PAGE_SIZE)) : page}
          pageCount={Math.max(1, Math.ceil(paths.length / PAGE_SIZE))}
          onPageChange={setPage}
          label="career paths"
        />
      </section>

      <section className="explore-career-admin__mappings">
        <h2>Programme mappings</h2>
        <form onSubmit={saveMapping}>
          <label>Programme<input required value={mappingForm.programme} onChange={(e) => setMappingForm({...mappingForm, programme: e.target.value})} /></label>
          <label>Career path<select required value={mappingForm.career_path_id} onChange={(e) => setMappingForm({...mappingForm, career_path_id: e.target.value})}>
            <option value="">Select path</option>
            {paths.map(path => <option key={path.career_path_id} value={path.career_path_id}>{path.name}</option>)}
          </select></label>
          <label>Weight<input required type="number" step="0.1" value={mappingForm.weight} onChange={(e) => setMappingForm({...mappingForm, weight: e.target.value})} /></label>
          <button type="submit">Add mapping</button>
        </form>
        <div className="explore-career-admin__mapping-list">
          {mappings.slice((mappingPage - 1) * PAGE_SIZE, mappingPage * PAGE_SIZE).map(mapping => (
            <div key={mapping.mapping_id}>
              <span>{mapping.programme} — {paths.find(path => path.career_path_id === mapping.career_path_id)?.name || mapping.career_path_id}</span>
              <span>Weight {mapping.weight}</span>
              <button type="button" onClick={() => deleteMapping(mapping.mapping_id)}>Remove</button>
            </div>
          ))}
        </div>
        <Pagination
          page={mappingPage > Math.max(1, Math.ceil(mappings.length / PAGE_SIZE)) ? Math.max(1, Math.ceil(mappings.length / PAGE_SIZE)) : mappingPage}
          pageCount={Math.max(1, Math.ceil(mappings.length / PAGE_SIZE))}
          onPageChange={setMappingPage}
          label="mappings"
        />
      </section>
    </main>
  );
}
