import { useEffect, useState } from "react";
import {
  getCareerRecommendations, getCareerPath, setCareerTarget, bookmarkCareerPath,
} from "../../services/exploreService";
import "./Explore.css";

export default function ExploreDashboard({ student }) {
  const [paths, setPaths] = useState([]);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    getCareerRecommendations(student.student_id).then(setPaths).catch((e) => setMessage(e.message));
  }, [student.student_id]);

  const openPath = async (path) => setSelected(await getCareerPath(path.career_path_id, student.student_id));

  const target = async (id) => {
    await setCareerTarget(student.student_id, id);
    setMessage("Target career saved.");
  };

  const bookmark = async (id) => {
    await bookmarkCareerPath(student.student_id, id);
    setMessage("Career path bookmarked.");
  };

  return (
    <main className="explore-page">
      <header><p className="eyebrow">Explore mode</p><h1>Explore possible career paths</h1></header>
      {message && <p role="status">{message}</p>}
      {!selected ? (
        <section className="explore-grid">
          {paths.map((path) => (
            <article className="explore-card" key={path.career_path_id}>
              <h2>{path.name}</h2>
              <p>{path.description}</p>
              <p className="why">{path.why}</p>
              <button onClick={() => openPath(path)}>View details</button>
              <button onClick={() => bookmark(path.career_path_id)}>Bookmark</button>
              <button onClick={() => target(path.career_path_id)}>Set as target</button>
            </article>
          ))}
        </section>
      ) : (
        <section className="explore-card">
          <button onClick={() => setSelected(null)}>Back to recommendations</button>
          <h1>{selected.name}</h1>
          <p>{selected.description}</p>
          <h2>Roles</h2><p>{selected.typical_roles.join(", ") || "Not available"}</p>
          <h2>Salary estimate</h2>
          {selected.salary_min != null || selected.salary_max != null
            ? <p>{selected.salary_min ?? "?"} – {selected.salary_max ?? "?"} ({selected.salary_source || "Source not provided"}, updated {selected.salary_last_updated || "unknown"})</p>
            : <p>Not available</p>}
          {selected.source_url && <a href={selected.source_url} target="_blank" rel="noreferrer">Salary source</a>}
          <h2>Core skills</h2>
          <h3>You already have</h3><p>{selected.you_already_have.join(", ") || "None listed"}</p>
          <h3>To learn</h3><p>{selected.to_learn.join(", ") || "None listed"}</p>
          <h2>Tools</h2><p>{selected.tools.join(", ") || "Not available"}</p>
          <h2>Certifications</h2><p>{selected.certifications.join(", ") || "Not available"}</p>
        </section>
      )}
    </main>
  );
}
