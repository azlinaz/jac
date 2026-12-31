import { useEffect, useState } from "react";
import { getExploreProfile, saveExploreProfile } from "../../services/exploreService";
import "./ProfileSetup.css";

export default function ProfileSetup({ student, onSaved }) {
  const [profile, setProfile] = useState({
    matric_number: "", fullname: "", email: "", phone_number: "",
    linkedin_url: "", github_url: "", programme: "",
    level: "", year_of_study: 1, internship_sem: false,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getExploreProfile(student.student_id)
      .then((profile) => setProfile({
        matric_number: profile.matric_number || "",
        fullname: profile.fullname || "",
        email: profile.email || "",
        phone_number: profile.phone_number || "",
        linkedin_url: profile.linkedin_url || "",
        github_url: profile.github_url || "",
        programme: profile.programme || "",
        level: (profile.level || "").toLowerCase(),
        year_of_study: profile.year_of_study || 1,
        internship_sem: Boolean(profile.internship_sem),
      }))
      .catch(() => {});
  }, [student.student_id]);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    const saved = await saveExploreProfile(student.student_id, profile);
    setSaving(false);
    onSaved(saved);
  };

  const completeness = [
    profile.fullname,
    profile.email,
    profile.matric_number,
    profile.programme,
    profile.level,
    profile.year_of_study,
  ].filter(Boolean).length / 6 * 100;

  return (
    <main className="profile-page">
      <header className="profile-header">
        <div>
          <p>Student settings</p>
          <h1>My profile</h1>
        </div>
        <div className="profile-completeness" aria-label="Profile completeness">
          <span>{Math.round(completeness)}% complete</span>
          <progress max="100" value={completeness} />
        </div>
      </header>
      <form className="profile-form" onSubmit={save}>
        <section className="profile-card">
          <h2>Personal details</h2>
          <div className="profile-grid">
            <label>Matric number<input value={profile.matric_number || ""} onChange={(e) => setProfile({...profile, matric_number: e.target.value})} /></label>
            <label>Full name<input value={profile.fullname || ""} onChange={(e) => setProfile({...profile, fullname: e.target.value})} /></label>
            <label>Email<input type="email" value={profile.email || ""} onChange={(e) => setProfile({...profile, email: e.target.value})} /></label>
            <label>Phone number<input value={profile.phone_number || ""} onChange={(e) => setProfile({...profile, phone_number: e.target.value})} /></label>
            <label>LinkedIn URL<input type="url" value={profile.linkedin_url || ""} onChange={(e) => setProfile({...profile, linkedin_url: e.target.value})} /></label>
            <label>GitHub URL<input type="url" value={profile.github_url || ""} onChange={(e) => setProfile({...profile, github_url: e.target.value})} /></label>
          </div>
        </section>
        <section className="profile-card">
          <h2>Study details</h2>
          <div className="profile-grid">
            <label>Programme<input value={profile.programme || ""} onChange={(e) => setProfile({...profile, programme: e.target.value})} /></label>
            <label>Level<select value={profile.level || ""} onChange={(e) => setProfile({...profile, level: e.target.value})}>
              <option value="">Select level</option><option value="diploma">Diploma</option><option value="degree">Degree</option>
            </select></label>
            <label>Year of study<select value={profile.year_of_study || 1} onChange={(e) => setProfile({...profile, year_of_study: Number(e.target.value)})}>
              {[1,2,3,4].map((year) => <option key={year} value={year}>{year}</option>)}
            </select></label>
          </div>
          <label className="profile-toggle">
            <input type="checkbox" checked={Boolean(profile.internship_sem)} onChange={(e) => setProfile({...profile, internship_sem: e.target.checked})} />
            <span>I am in my internship semester</span>
          </label>
        </section>
        <div className="profile-actions">
          <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
        </div>
      </form>
    </main>
  );
}
