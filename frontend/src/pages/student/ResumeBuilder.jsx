import { useEffect, useRef, useState } from "react";
import {
  downloadBuiltResume,
  deleteResumeBuilderDocument,
  getResumeBuilderDraft,
  saveResumeBuilderDraft,
  uploadResumeBuilderDocument,
} from "../../services/resumeBuilderService";
import "./ResumeBuilder.css";

const resumeTemplates = [
  { id: "classic", name: "Professional", description: "Classic single-column" },
  { id: "modern", name: "Modern", description: "Bold header design" },
  { id: "compact", name: "Minimal", description: "Clean, compact layout" },
];

const resumeColorOptions = [
  { id: "blue", name: "Blue" },
  { id: "green", name: "Green" },
  { id: "rose", name: "Rose" },
  { id: "purple", name: "Purple" },
];

const defaultResumeContent = {
  full_name: "Jaclina A/P S Jacob",
  email: "jaclina.jacob@umpsa.edu.my",
  phone: "0177855330",
  location: "melaka",
  linkedin_url: "linkedin.com/in/jaclinajacob03",
  github_url: "jaclina09",
  portfolio_url: "",
  summary: "Bachelor of computer science graduate specialized in software engineering",
  template: "classic",
  color_theme: "blue",
  photo: "",
  education: [],
  experience: [{
    experience_type: "internship",
    position: "intern",
    company: "infineon",
    location: "",
    start_date: "",
    end_date: "",
    currently_working: false,
    details: "",
  }],
  projects: [],
  skills: ["JavaScript", "Python", "SQL", "React"],
  certifications: [{
    title: "cisco networking",
    issuing_organization: "",
    date_issued: "",
    expiry_date: "",
    credential_id: "",
    credential_url: "",
    document_id: null,
    document_name: "",
  }],
  hackathons: [],
  achievements: [],
};

const emptyContent = {
  full_name: "",
  email: "",
  phone: "",
  location: "",
  linkedin_url: "",
  github_url: "",
  portfolio_url: "",
  summary: "",
  template: "classic",
  color_theme: "blue",
  photo: "",
  education: [],
  experience: [],
  projects: [],
  skills: [],
  certifications: [],
  hackathons: [],
  achievements: [],
};

const sectionConfigs = [
  {
    key: "experience",
    title: "Work Experience",
    singular: "experience",
    description: "Add your work or internship experience.",
    icon: "briefcase",
    fields: [
      ["position", "Job title"], ["company", "Company"], ["location", "Location"],
      ["start_date", "Start date"], ["end_date", "End date"],
    ],
    currentField: "currently_working",
    currentLabel: "Currently working / interning",
    detailsLabel: "Highlights (one per line)",
    newEntry: {
      experience_type: "work",
      position: "",
      company: "",
      location: "",
      start_date: "",
      end_date: "",
      currently_working: false,
      details: "",
    },
  },
  {
    key: "education",
    title: "Education",
    singular: "education",
    description: "Include your degrees and relevant studies.",
    icon: "education",
    fields: [
      ["degree", "Degree"], ["institution", "Institution"], ["field", "Field of study"],
      ["location", "Location"], ["start_date", "Start date"], ["end_date", "End / expected graduation"],
    ],
    currentField: "currently_studying",
    currentLabel: "Currently studying",
    detailsLabel: "Additional details (honors, coursework, etc.)",
    newEntry: {
      degree: "",
      institution: "",
      field: "",
      location: "",
      start_date: "",
      end_date: "",
      currently_studying: false,
      details: "",
    },
  },
  {
    key: "projects",
    title: "Projects",
    singular: "project",
    description: "Showcase your key projects.",
    icon: "code",
    fields: [["name", "Project name"], ["link", "Project link"]],
    detailsLabel: "Description and your contributions",
    newEntry: { name: "", link: "", details: "" },
  },
];

const documentSectionConfigs = [
  {
    key: "certifications",
    category: "certification",
    title: "Certifications",
    description: "Upload certificates or enter certification details.",
    icon: "award",
    fields: [
      { key: "title", label: "Certificate name / title" },
      { key: "issuing_organization", label: "Issuing organization" },
      { key: "date_issued", label: "Date issued", month: true },
      { key: "expiry_date", label: "Expiry date", month: true },
      { key: "credential_id", label: "Credential ID" },
      { key: "credential_url", label: "Credential URL", type: "url" },
    ],
    newEntry: {
      title: "",
      issuing_organization: "",
      date_issued: "",
      expiry_date: "",
      credential_id: "",
      credential_url: "",
      document_id: null,
      document_name: "",
    },
  },
  {
    key: "achievements",
    category: "achievement",
    title: "Achievements",
    description: "Upload award documents or enter achievement details.",
    icon: "medal",
    fields: [
      { key: "title", label: "Achievement title" },
      { key: "issuing_organization", label: "Organization / event organizer" },
      { key: "date_received", label: "Date received", month: true },
      { key: "details", label: "Description / achievement details", multiline: true, wide: true },
    ],
    newEntry: {
      title: "",
      issuing_organization: "",
      date_received: "",
      details: "",
      document_id: null,
      document_name: "",
    },
  },
];

const previewLabels = {
  English: {
    summary: "Professional Summary",
    experience: "Work Experience",
    education: "Education",
    projects: "Projects",
    skills: "Skills",
    certifications: "Certifications",
    hackathons: "Hackathons",
    achievements: "Achievements",
    present: "Present",
  },
  Malay: {
    summary: "Ringkasan Profesional",
    experience: "Pengalaman Kerja",
    education: "Pendidikan",
    projects: "Projek",
    skills: "Kemahiran",
    certifications: "Pensijilan",
    hackathons: "Hackathon",
    achievements: "Pencapaian",
    present: "Kini",
  },
};

function BuilderIcon({ name, size = 20 }) {
  const paths = {
    document: <><path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v6h6M9 13h6M9 17h4" /><path d="M19 15v6M16 18h6" /></>,
    user: <><circle cx="12" cy="8" r="3.3" /><path d="M5 20a7 7 0 0 1 14 0" /></>,
    briefcase: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 11v3h4v-3" /></>,
    education: <><path d="m2 9 10-5 10 5-10 5L2 9Z" /><path d="M6 11v5c3.5 2.8 8.5 2.8 12 0v-5M22 9v6" /></>,
    code: <><path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" /></>,
    sparkle: <><path d="m12 3 2.1 5.2L20 10l-5.9 1.8L12 17l-2.1-5.2L4 10l5.9-1.8L12 3Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" /></>,
    award: <><circle cx="12" cy="8" r="6" /><path d="m8.5 13-1 8 4.5-2.5 4.5 2.5-1-8M9.5 8l1.7 1.7L14.5 6" /></>,
    trophy: <><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4" /></>,
    medal: <><circle cx="12" cy="8" r="5" /><path d="m8.5 12-1 9 4.5-2.7 4.5 2.7-1-9M10 8l1.4 1.4L14 7" /></>,
    email: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
    phone: <><path d="M7 3H4a1 1 0 0 0-1 1 17 17 0 0 0 17 17 1 1 0 0 0 1-1v-3l-5-2-2 2a14 14 0 0 1-6-6l2-2-2-5Z" /></>,
    location: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    linkedin: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 10v7M8 7h.01M12 17v-7m0 3a3 3 0 0 1 6 0v4" /></>,
    github: <><circle cx="12" cy="12" r="9" /><path d="m8 10-2 2 2 2M16 10l2 2-2 2M14 8l-4 8" /></>,
    link: <><path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20l1.1-1.1" /></>,
    eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>,
    download: <><path d="M12 3v12m-5-5 5 5 5-5M4 20h16" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
    back: <><path d="M19 12H5M11 18l-6-6 6-6" /></>,
  };

  return (
    <svg
      className="resume-builder__icon-svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}

function Field({ label, value, onChange, multiline = false, wide = false, ...props }) {
  const Component = multiline ? "textarea" : "input";
  return (
    <label className={`resume-field${wide ? " resume-field--wide" : ""}`}>
      <span>{label}</span>
      <Component
        value={value || ""}
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </label>
  );
}

const monthLookup = {
  jan: "01", january: "01",
  feb: "02", february: "02",
  mar: "03", march: "03",
  apr: "04", april: "04",
  may: "05",
  jun: "06", june: "06",
  jul: "07", july: "07",
  aug: "08", august: "08",
  sep: "09", sept: "09", september: "09",
  oct: "10", october: "10",
  nov: "11", november: "11",
  dec: "12", december: "12",
};

function toMonthInputValue(value) {
  const date = String(value || "").trim();
  const yearFirst = date.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/);
  if (yearFirst && Number(yearFirst[2]) >= 1 && Number(yearFirst[2]) <= 12) {
    return `${yearFirst[1]}-${yearFirst[2].padStart(2, "0")}`;
  }
  const monthFirst = date.match(/^(\d{1,2})\/(\d{4})$/);
  if (monthFirst && Number(monthFirst[1]) >= 1 && Number(monthFirst[1]) <= 12) {
    return `${monthFirst[2]}-${monthFirst[1].padStart(2, "0")}`;
  }
  const namedMonth = date.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (namedMonth && monthLookup[namedMonth[1].toLowerCase()]) {
    return `${namedMonth[2]}-${monthLookup[namedMonth[1].toLowerCase()]}`;
  }
  return "";
}

function formatResumeDate(value) {
  const monthValue = toMonthInputValue(value);
  return monthValue ? `${monthValue.slice(5, 7)}/${monthValue.slice(0, 4)}` : String(value || "").trim();
}

function MonthField({ label, value, onChange, disabled = false }) {
  const monthValue = toMonthInputValue(value);
  const legacyValue = value && !monthValue ? value : "";
  return (
    <label className="resume-field">
      <span>{label}</span>
      <input
        type="month"
        value={monthValue}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      />
      {legacyValue && <small className="resume-field__legacy-date">Saved date: {legacyValue}</small>}
    </label>
  );
}

function ResumeBuilder({ student, onNavigate }) {
  const [content, setContent] = useState(emptyContent);
  const photoInputRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [previewLanguage, setPreviewLanguage] = useState("English");
  const [processingCategory, setProcessingCategory] = useState("");

  useEffect(() => {
    getResumeBuilderDraft(student.student_id)
      .then((draft) => {
        const nextContent = { ...defaultResumeContent, ...(draft?.content || emptyContent) };
        setContent({
          ...emptyContent,
          ...nextContent,
          education: (nextContent.education || []).map((entry) => ({
            ...entry,
            currently_studying: Boolean(
              entry.currently_studying || /^(current|present|ongoing)$/i.test(String(entry.end_date || "").trim())
            ),
          })),
          experience: (nextContent.experience || []).map((entry) => ({
            ...entry,
            currently_working: Boolean(
              entry.currently_working || /^(current|present|ongoing)$/i.test(String(entry.end_date || "").trim())
            ),
            experience_type: entry.experience_type === "internship" || /intern/i.test(entry.position || "")
              ? "internship"
              : "work",
          })),
          certifications: (nextContent.certifications || []).map((entry) =>
            typeof entry === "string" ? { title: entry } : entry
          ),
          achievements: (nextContent.achievements || []).map((entry) =>
            typeof entry === "string" ? { title: entry } : entry
          ),
        });
      })
      .catch(() => {
        setContent({ ...defaultResumeContent });
        setError("");
      })
      .finally(() => setLoading(false));
  }, [student.student_id]);

  const update = (field, value) => {
    setContent((current) => ({ ...current, [field]: value }));
    setError("");
    setMessage("");
  };

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Choose a PNG or JPEG photo.");
      setMessage("");
      event.target.value = "";
      return;
    }
    if (file.size > 512 * 1024) {
      setError("Photo must be no larger than 512 KB.");
      setMessage("");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setError("The selected photo could not be read.");
        setMessage("");
        return;
      }
      update("photo", reader.result);
    };
    reader.onerror = () => {
      setError("The selected photo could not be read.");
      setMessage("");
    };
    reader.readAsDataURL(file);
  };

  const removePhoto = () => {
    update("photo", "");
    if (photoInputRef.current) photoInputRef.current.value = "";
  };

  const handleDocumentUpload = async (section, event) => {
    const input = event.currentTarget;
    const files = Array.from(input.files || []);
    input.value = "";
    if (!files.length) return;

    setProcessingCategory(section.key);
    setError("");
    setMessage("");
    const entries = [];
    const failures = [];

    for (const file of files) {
      try {
        const result = await uploadResumeBuilderDocument(student.student_id, section.category, file);
        entries.push({
          ...section.newEntry,
          ...result.extracted,
          document_id: result.document_id,
          document_name: result.original_filename,
        });
      } catch (requestError) {
        failures.push(`${file.name}: ${requestError.message}`);
      }
    }

    if (entries.length) {
      setContent((current) => ({ ...current, [section.key]: [...current[section.key], ...entries] }));
      setMessage(`Processed ${entries.length} document${entries.length === 1 ? "" : "s"}. Review the extracted information before saving.`);
    }
    if (failures.length) {
      setError(`Some documents could not be processed: ${failures.join(" ")}`);
    }
    setProcessingCategory("");
  };

  const handleReplaceDocument = async (section, index, event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    const previousDocumentId = content[section.key][index].document_id;
    setProcessingCategory(`${section.key}-${index}`);
    setError("");
    setMessage("");
    try {
      const result = await uploadResumeBuilderDocument(student.student_id, section.category, file);
      setContent((current) => ({
        ...current,
        [section.key]: current[section.key].map((entry, entryIndex) =>
          entryIndex === index
            ? {
              ...section.newEntry,
              ...result.extracted,
              document_id: result.document_id,
              document_name: result.original_filename,
            }
            : entry
        ),
      }));
      if (previousDocumentId) {
        try {
          await deleteResumeBuilderDocument(student.student_id, previousDocumentId);
        } catch (deleteError) {
          setError(`The new document was processed, but the previous file could not be deleted: ${deleteError.message}`);
          return;
        }
      }
      setMessage("Document replaced. Review the extracted information before saving.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setProcessingCategory("");
    }
  };

  const removeDocumentEntry = async (section, index) => {
    const entry = content[section.key][index];
    setError("");
    setMessage("");
    if (entry.document_id) {
      try {
        await deleteResumeBuilderDocument(student.student_id, entry.document_id);
      } catch (requestError) {
        setError(requestError.message);
        return;
      }
    }
    update(section.key, content[section.key].filter((_, itemIndex) => itemIndex !== index));
  };

  const updateEntry = (section, index, field, value) => {
    setContent((current) => ({
      ...current,
      [section]: current[section].map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, [field]: value } : entry
      ),
    }));
    setError("");
    setMessage("");
  };

  const saveDraft = async (showMessage = true) => {
    setSaving(true);
    setError("");
    try {
      const saved = await saveResumeBuilderDraft(student.student_id, content);
      setContent({ ...emptyContent, ...saved.content });
      if (showMessage) setMessage("Your resume draft has been saved to your account.");
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const downloadPdf = async () => {
    setDownloading(true);
    setError("");
    setMessage("");
    try {
      const saved = await saveResumeBuilderDraft(student.student_id, content);
      setContent({ ...emptyContent, ...saved.content });
      await downloadBuiltResume(student.student_id);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDownloading(false);
    }
  };

  const addEntry = (section, entry) => {
    update(section, [...content[section], { ...entry }]);
  };

  const splitLines = (values) => values.filter((value) => value.trim());
  const hasText = (value) => Boolean(value?.trim());
  const hasEntryContent = (entry) => Object.entries(entry).some(
    ([key, value]) => !["document_name", "experience_type"].includes(key) && typeof value === "string" && value.trim()
  );
  const labels = previewLabels[previewLanguage];

  if (loading) {
    return (
      <main className="resume-builder">
        <div className="resume-builder__inner">
          <p className="resume-builder__loading" role="status">Loading your resume draft...</p>
        </div>
      </main>
    );
  }

  const contactItems = [
    { value: content.email, icon: "email" },
    { value: content.phone, icon: "phone" },
    { value: content.location, icon: "location" },
    { value: content.linkedin_url, icon: "linkedin" },
    { value: content.github_url, icon: "github" },
    { value: content.portfolio_url, icon: "link" },
  ].filter((item) => hasText(item.value));

  return (
    <main className="resume-builder">
      <div className="resume-builder__inner">
        <header className="resume-builder__heading">
          <div className="resume-builder__hero-icon">
            <BuilderIcon name="document" size={34} />
          </div>
          <div className="resume-builder__intro">
            <button type="button" onClick={() => onNavigate?.("dashboard")} className="resume-builder__back">
              <BuilderIcon name="back" size={12} /> Back to Dashboard
            </button>
            <h1 className="resume-builder__title">Resume Builder</h1>
            <p className="resume-builder__subtitle">Create a polished resume, save it to your account, and download it as a PDF.</p>
          </div>
          <div className="resume-builder__actions">
            <button
              type="button"
              className="resume-builder__button"
              onClick={() => saveDraft()}
              disabled={saving || downloading || Boolean(processingCategory)}
            >
              <BuilderIcon name="document" size={14} /> {saving ? "Saving..." : "Save Draft"}
            </button>
            <button
              type="button"
              className="resume-builder__button resume-builder__button--primary"
              onClick={downloadPdf}
              disabled={saving || downloading || Boolean(processingCategory)}
            >
              <BuilderIcon name="download" size={14} /> {downloading ? "Preparing PDF..." : "Download PDF"}
            </button>
          </div>
          <div className="resume-builder__hero-art" aria-hidden="true">
            <div className="resume-builder__hero-paper"><span /><span /><span /><span /></div>
            <span className="resume-builder__hero-pencil" />
            <span className="resume-builder__hero-sparkle"><BuilderIcon name="sparkle" size={22} /></span>
          </div>
        </header>

        {message && <p role="status" className="resume-builder__notice">{message}</p>}
        {error && <p role="alert" className="resume-builder__notice resume-builder__notice--error">{error}</p>}

        <div className="resume-builder__layout">
          <section className="resume-editor" aria-label="Resume editor">
            <div className="resume-editor__contact">
              <div className="resume-editor__section-heading">
                <span className="resume-editor__icon"><BuilderIcon name="user" size={18} /></span>
                <div>
                  <h2>Contact Information</h2>
                  <p>Let employers know how to reach you.</p>
                </div>
              </div>
              <div className="resume-editor__fields">
                <Field label="Full Name *" value={content.full_name} onChange={(value) => update("full_name", value)} autoComplete="name" required />
                <Field label="Email *" type="email" value={content.email} onChange={(value) => update("email", value)} autoComplete="email" required />
                <Field label="Phone *" value={content.phone} onChange={(value) => update("phone", value)} autoComplete="tel" required />
                <Field label="Location" value={content.location} onChange={(value) => update("location", value)} />
                <Field label="LinkedIn URL" value={content.linkedin_url} onChange={(value) => update("linkedin_url", value)} />
                <Field label="GitHub URL" value={content.github_url} onChange={(value) => update("github_url", value)} />
                <Field
                  label="Portfolio URL (Optional)"
                  value={content.portfolio_url}
                  onChange={(value) => update("portfolio_url", value)}
                  placeholder="e.g. https://yourportfolio.com"
                />
              </div>
            </div>

            <section className="resume-photo-section" aria-label="Profile photo">
              <div className="resume-editor__section-heading">
                <span className="resume-editor__icon"><BuilderIcon name="user" size={18} /></span>
                <div>
                  <h2>Profile Photo</h2>
                  <p>Add an optional photo to your resume.</p>
                </div>
              </div>
              <div className="resume-photo-section__controls">
                {content.photo ? (
                  <img className="resume-photo-section__preview" src={content.photo} alt="Selected resume portrait" />
                ) : (
                  <span className="resume-photo-section__placeholder" aria-hidden="true">
                    <BuilderIcon name="user" size={23} />
                  </span>
                )}
                <div className="resume-photo-section__actions">
                  <label className="resume-photo-section__upload">
                    Choose photo
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handlePhotoChange}
                    />
                  </label>
                  <small>PNG or JPEG, up to 512 KB.</small>
                  {content.photo && (
                    <button type="button" className="resume-photo-section__remove" onClick={removePhoto}>
                      Remove photo
                    </button>
                  )}
                </div>
              </div>
            </section>

            <details className="resume-accordion">
              <summary>
                <span className="resume-accordion__icon"><BuilderIcon name="document" size={17} /></span>
                <span className="resume-accordion__copy">
                  <strong>Professional Summary</strong>
                  <small>Write a brief summary about yourself.</small>
                </span>
                <span className="resume-accordion__chevron" aria-hidden="true" />
              </summary>
              <div className="resume-accordion__body">
                <Field
                  label="Professional summary"
                  multiline
                  wide
                  value={content.summary}
                  onChange={(value) => update("summary", value)}
                />
              </div>
            </details>

            {sectionConfigs.map((section) => (
              <details className="resume-accordion" key={section.key}>
                <summary>
                  <span className="resume-accordion__icon"><BuilderIcon name={section.icon} size={17} /></span>
                  <span className="resume-accordion__copy">
                    <strong>{section.title}</strong>
                    <small>{section.description}</small>
                  </span>
                  <span className="resume-accordion__chevron" aria-hidden="true" />
                </summary>
                <div className="resume-accordion__body">
                  {content[section.key].map((entry, index) => (
                    <div className="resume-entry" key={`${section.key}-${index}`}>
                      <div className="resume-entry__heading">
                        <strong>{section.singular} {index + 1}</strong>
                        <button
                          type="button"
                          className="resume-entry__remove"
                          aria-label={`Remove ${section.singular} ${index + 1}`}
                          onClick={() => update(section.key, content[section.key].filter((_, itemIndex) => itemIndex !== index))}
                        >
                          Remove
                        </button>
                      </div>
                      <div className="resume-entry__fields">
                        {section.key === "experience" && (
                          <label className="resume-field">
                            <span>Experience type</span>
                            <select
                              value={entry.experience_type || "work"}
                              onChange={(event) => updateEntry(section.key, index, "experience_type", event.target.value)}
                            >
                              <option value="work">Work experience</option>
                              <option value="internship">Internship</option>
                            </select>
                          </label>
                        )}
                        {section.fields.map(([field, label]) => (
                          field.endsWith("_date")
                            ? (
                              <MonthField
                                key={field}
                                label={label}
                                value={entry[field]}
                                disabled={field === "end_date" && Boolean(entry[section.currentField])}
                                onChange={(value) => updateEntry(section.key, index, field, value)}
                              />
                            )
                            : (
                              <Field
                                key={field}
                                label={label}
                                value={entry[field]}
                                onChange={(value) => updateEntry(section.key, index, field, value)}
                              />
                            )
                        ))}
                        {section.currentField && (
                          <label className="resume-current-toggle">
                            <input
                              type="checkbox"
                              checked={Boolean(entry[section.currentField])}
                              onChange={(event) => updateEntry(section.key, index, section.currentField, event.target.checked)}
                            />
                            <span>
                              {section.key === "experience" && entry.experience_type === "internship"
                                ? "Currently interning"
                                : section.currentLabel}
                            </span>
                          </label>
                        )}
                        <Field
                          label={section.detailsLabel}
                          multiline
                          wide
                          value={entry.details}
                          onChange={(value) => updateEntry(section.key, index, "details", value)}
                        />
                      </div>
                    </div>
                  ))}
                  <button type="button" className="resume-editor__add" onClick={() => addEntry(section.key, section.newEntry)}>
                    + Add {section.singular}
                  </button>
                </div>
              </details>
            ))}

            {[
              { key: "skills", title: "Skills", description: "Add skills relevant to the role.", icon: "sparkle", placeholder: "One skill per line" },
              { key: "hackathons", title: "Hackathons", description: "Show your event experience.", icon: "trophy", placeholder: "One event and contribution per line" },
            ].map((section) => (
              <details className="resume-accordion" key={section.key}>
                <summary>
                  <span className="resume-accordion__icon"><BuilderIcon name={section.icon} size={17} /></span>
                  <span className="resume-accordion__copy">
                    <strong>{section.title}</strong>
                    <small>{section.description}</small>
                  </span>
                  <span className="resume-accordion__chevron" aria-hidden="true" />
                </summary>
                <div className="resume-accordion__body">
                  <Field
                    label={section.placeholder}
                    multiline
                    wide
                    value={content[section.key].join("\n")}
                    onChange={(value) => update(section.key, value.split("\n"))}
                  />
                </div>
              </details>
            ))}

            {documentSectionConfigs.map((section) => (
              <details className="resume-accordion" key={section.key}>
                <summary>
                  <span className="resume-accordion__icon"><BuilderIcon name={section.icon} size={17} /></span>
                  <span className="resume-accordion__copy">
                    <strong>{section.title}</strong>
                    <small>{section.description}</small>
                  </span>
                  <span className="resume-accordion__chevron" aria-hidden="true" />
                </summary>
                <div className="resume-accordion__body">
                  <div className="resume-document-upload">
                    <label className={`resume-document-upload__button${processingCategory ? " resume-document-upload__button--disabled" : ""}`}>
                      {processingCategory === section.key ? "Processing documents..." : `Upload ${section.title.toLowerCase()}`}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,application/pdf"
                        multiple
                        disabled={Boolean(processingCategory)}
                        onChange={(event) => handleDocumentUpload(section, event)}
                      />
                    </label>
                    <small>JPG, JPEG, PNG, or PDF. Up to 8 MB each.</small>
                    {(processingCategory === section.key || processingCategory.startsWith(`${section.key}-`)) && (
                      <span className="resume-document-upload__status" role="status">
                        Reading documents with local OCR...
                      </span>
                    )}
                  </div>
                  {content[section.key].map((entry, index) => (
                    <div className="resume-entry" key={`${section.key}-${index}`}>
                      <div className="resume-entry__heading">
                        <strong>{section.title.slice(0, -1)} {index + 1}</strong>
                        <button
                          type="button"
                          className="resume-entry__remove"
                          disabled={Boolean(processingCategory)}
                          onClick={() => removeDocumentEntry(section, index)}
                        >
                          Remove
                        </button>
                      </div>
                      {entry.document_name && (
                        <p className="resume-entry__document">Uploaded document: {entry.document_name}</p>
                      )}
                      {processingCategory === `${section.key}-${index}` && (
                        <span className="resume-document-upload__status" role="status">Processing replacement...</span>
                      )}
                      <div className="resume-entry__fields">
                        {section.fields.map((field) => (
                          field.month
                            ? (
                              <MonthField
                                key={field.key}
                                label={field.label}
                                value={entry[field.key]}
                                onChange={(value) => updateEntry(section.key, index, field.key, value)}
                              />
                            )
                            : (
                              <Field
                                key={field.key}
                                label={field.label}
                                value={entry[field.key]}
                                onChange={(value) => updateEntry(section.key, index, field.key, value)}
                                multiline={Boolean(field.multiline)}
                                wide={Boolean(field.wide)}
                                {...(field.type ? { type: field.type } : {})}
                              />
                            )
                        ))}
                      </div>
                      {entry.document_id && (
                        <label className={`resume-document-upload__replace${processingCategory ? " resume-document-upload__replace--disabled" : ""}`}>
                          {processingCategory === `${section.key}-${index}` ? "Processing replacement..." : "Replace uploaded document"}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,application/pdf"
                            disabled={Boolean(processingCategory)}
                            onChange={(event) => handleReplaceDocument(section, index, event)}
                          />
                        </label>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    className="resume-editor__add"
                    disabled={Boolean(processingCategory)}
                    onClick={() => addEntry(section.key, section.newEntry)}
                  >
                    + Add {section.key === "certifications" ? "certification" : "achievement"} manually
                  </button>
                </div>
              </details>
            ))}

          </section>

          <section className="resume-preview-panel" aria-label="Resume preview">
            <div className="resume-preview-panel__heading">
              <h2 className="resume-preview-panel__title">
                <span className="resume-preview-panel__eye"><BuilderIcon name="eye" size={18} /></span>
                Resume Preview
              </h2>
              <div className="resume-preview-panel__languages" aria-label="Preview language">
                {["English", "Malay"].map((language) => (
                  <button
                    type="button"
                    key={language}
                    className="resume-preview-panel__language"
                    aria-pressed={previewLanguage === language}
                    onClick={() => setPreviewLanguage(language)}
                  >
                    {language}
                  </button>
                ))}
              </div>
            </div>
            <h3 className="resume-template-picker__label">Templates</h3>
            <div
              className={`resume-template-gallery resume-template-gallery--${content.color_theme || "blue"}`}
              role="group"
              aria-label="Choose a resume design"
            >
              {resumeTemplates.map((template) => (
                <button
                  type="button"
                  key={template.id}
                  className={`resume-template-card${(content.template || "classic") === template.id ? " resume-template-card--selected" : ""}`}
                  aria-pressed={(content.template || "classic") === template.id}
                  onClick={() => update("template", template.id)}
                >
                  <span className={`resume-template-card__thumbnail resume-template-card__thumbnail--${template.id}`} aria-hidden="true">
                    <span className="resume-template-card__name-line" />
                    <span className="resume-template-card__contact-line" />
                    <span className="resume-template-card__section-line" />
                    <span className="resume-template-card__body-line" />
                    <span className="resume-template-card__body-line resume-template-card__body-line--short" />
                    <span className="resume-template-card__section-line resume-template-card__section-line--second" />
                    <span className="resume-template-card__body-line" />
                    <span className="resume-template-card__body-line resume-template-card__body-line--short" />
                  </span>
                  <span className="resume-template-card__name">{template.name}</span>
                  <span className="resume-template-card__description">{template.description}</span>
                </button>
              ))}
            </div>
            <div className="resume-color-picker">
              <span className="resume-color-picker__label">Colors</span>
              <div className="resume-color-picker__options" role="group" aria-label="Choose a color palette">
                {resumeColorOptions.map((color) => (
                  <button
                    type="button"
                    key={color.id}
                    className={`resume-color-option resume-color-option--${color.id}`}
                    aria-label={`${color.name} color palette`}
                    aria-pressed={(content.color_theme || "blue") === color.id}
                    onClick={() => update("color_theme", color.id)}
                  >
                    <span className="resume-color-option__swatch" aria-hidden="true" />
                    <span>{color.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <article className={`resume-paper resume-paper--${content.template || "classic"} resume-paper--theme-${content.color_theme || "blue"}${content.photo ? " resume-paper--has-photo" : ""}`}>
              <span className={`resume-paper__avatar${content.photo ? " resume-paper__avatar--photo" : ""}`}>
                {content.photo
                  ? <img src={content.photo} alt={`${content.full_name || "Resume"} profile photo`} />
                  : <BuilderIcon name="user" size={28} />}
              </span>
              <div className="resume-paper__content">
                <h2 className="resume-paper__name">{content.full_name || "Your Name"}</h2>
                <div className="resume-paper__contact">
                  {contactItems.length > 0 ? contactItems.map((item, index) => (
                    <span className="resume-paper__contact-item" key={`${item.value}-${index}`}>
                      <span className="resume-paper__contact-icon"><BuilderIcon name={item.icon} size={11} /></span>
                      {item.value}
                    </span>
                  )) : <span className="resume-paper__empty">Add your contact details</span>}
                </div>

                {hasText(content.summary) && (
                  <section className="resume-paper__section">
                    <h3 className="resume-paper__section-title">
                      <span className="resume-paper__section-icon"><BuilderIcon name="document" size={13} /></span>{labels.summary}
                    </h3>
                    <p className="resume-paper__text">{content.summary}</p>
                  </section>
                )}

                {sectionConfigs.map((section) => {
                  const entries = content[section.key].filter(hasEntryContent);
                  if (!entries.length) return null;
                  return (
                    <section className="resume-paper__section" key={section.key}>
                      <h3 className="resume-paper__section-title">
                        <span className="resume-paper__section-icon"><BuilderIcon name={section.icon} size={13} /></span>
                        {labels[section.key]}
                      </h3>
                      {entries.map((entry, index) => {
                        const title = section.key === "experience"
                          ? [entry.position, entry.company].filter(hasText).join(" — ")
                          : section.key === "education"
                            ? [entry.degree, entry.field].filter(hasText).join(", ")
                            : entry.name;
                        const organization = section.key === "education"
                          ? entry.institution
                          : section.key === "experience"
                            ? entry.location
                            : entry.link;
                        const endDate = entry[section.currentField]
                          ? labels.present
                          : formatResumeDate(entry.end_date);
                        const dates = [formatResumeDate(entry.start_date), endDate].filter(Boolean).join(" – ");
                        return (
                          <div className="resume-paper__entry" key={`${section.key}-preview-${index}`}>
                            <p className="resume-paper__entry-title">{title || section.singular}</p>
                            {(organization || dates) && (
                              <p className="resume-paper__meta">{[organization, dates].filter(hasText).join(" · ")}</p>
                            )}
                            {hasText(entry.details) && <p className="resume-paper__text">{entry.details}</p>}
                          </div>
                        );
                      })}
                    </section>
                  );
                })}

                {[
                  ["skills", "skills", "sparkle"],
                  ["hackathons", "hackathons", "trophy"],
                ].map(([field, label, icon]) => {
                  const entries = splitLines(content[field]);
                  if (entries.length === 0) return null;
                  return (
                    <section className="resume-paper__section" key={field}>
                      <h3 className="resume-paper__section-title">
                        <span className="resume-paper__section-icon"><BuilderIcon name={icon} size={13} /></span>{labels[label]}
                      </h3>
                      <ul className="resume-paper__list">{entries.map((entry, index) => <li key={`${field}-${index}`}>{entry}</li>)}</ul>
                    </section>
                  );
                })}

                {documentSectionConfigs.map((section) => {
                  const entries = content[section.key].filter(hasEntryContent);
                  if (!entries.length) return null;
                  return (
                    <section className="resume-paper__section" key={`${section.key}-preview`}>
                      <h3 className="resume-paper__section-title">
                        <span className="resume-paper__section-icon"><BuilderIcon name={section.icon} size={13} /></span>
                        {labels[section.key]}
                      </h3>
                      {entries.map((entry, index) => {
                        const date = section.key === "certifications"
                          ? [
                            formatResumeDate(entry.date_issued),
                            entry.expiry_date ? `Expires ${formatResumeDate(entry.expiry_date)}` : "",
                          ].filter(Boolean).join(" · ")
                          : formatResumeDate(entry.date_received);
                        const metadata = [entry.issuing_organization, date].filter(Boolean).join(" · ");
                        return (
                          <div className="resume-paper__entry" key={`${section.key}-preview-${index}`}>
                            <p className="resume-paper__entry-title">{entry.title}</p>
                            {metadata && <p className="resume-paper__meta">{metadata}</p>}
                            {section.key === "certifications" && entry.credential_id && (
                              <p className="resume-paper__meta">Credential ID: {entry.credential_id}</p>
                            )}
                            {section.key === "certifications" && entry.credential_url && (
                              <p className="resume-paper__meta">{entry.credential_url}</p>
                            )}
                            {section.key === "achievements" && hasText(entry.details) && (
                              <p className="resume-paper__text">{entry.details}</p>
                            )}
                          </div>
                        );
                      })}
                    </section>
                  );
                })}
              </div>
            </article>
          </section>
        </div>

        <aside className="resume-builder__footer">
          <div className="resume-builder__footer-copy">
            <span className="resume-builder__footer-icon"><BuilderIcon name="info" size={18} /></span>
            <div>
              <strong>Ready to create your standout resume?</strong>
              <p>Save your changes and download your resume as a PDF anytime.</p>
            </div>
          </div>
          <button
            type="button"
            className="resume-builder__button resume-builder__button--primary"
            onClick={downloadPdf}
            disabled={saving || downloading || Boolean(processingCategory)}
          >
            <BuilderIcon name="download" size={14} /> {downloading ? "Preparing PDF..." : "Download PDF"}
          </button>
        </aside>
      </div>
    </main>
  );
}

export default ResumeBuilder;
