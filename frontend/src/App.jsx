import { useEffect, useRef, useState } from "react";
import Homepage from "./pages/Homepage";
import LoginPage from "./pages/LoginPage";
import LoginPageIndustry from "./pages/LoginPageIndustry";
import LoginPageAdmin from "./pages/LoginPageAdmin";
import StudentRegisterPage from "./pages/StudentRegisterPage";
import RegisterPageIndustry from "./pages/RegisterPageIndustry";
import Dashboard from "./pages/student/Dashboard";
import ResumeEvaluation from "./pages/student/ResumeEvaluation";
import ResumeBuilder from "./pages/student/ResumeBuilder";
import ResumeOptimization from "./pages/student/ResumeOptimization";
import CareerOpportunities from "./pages/student/CareerOpportunities";
import JobDetail from "./pages/student/JobDetail";
import ApplicationTracker from "./pages/student/ApplicationTracker";
import CompanyDirectory from "./pages/student/CompanyDirectory";
import CareerSimulation from "./pages/student/CareerSimulation";
import CareerPortfolio from "./pages/student/CareerPortfolio";
import AICareerAdvisor from "./pages/student/AICareerAdvisor";
import ProfileSetup from "./pages/student/ProfileSetup";
import IndustryDashboard from "./pages/industry/Dashboard";
import IndustryJobs from "./pages/industry/IndustryJobs";
import Applicants from "./pages/industry/Applicants";
import PostSimulationTask from "./pages/industry/PostSimulationTask";
import AdminDashboard from "./pages/admin/Dashboard";
import IndustryAccounts from "./pages/admin/IndustryAccounts";
import UpskillingCourses from "./pages/admin/UpskillingCourses";
import ExploreCareerPaths from "./pages/admin/ExploreCareerPaths";
import SystemDescriptor from "./components/SystemDescriptor";
import "./App.css";
import "./StudentPagesTheme.css";

const navStyles = {
  topBar: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 40px", background: "#f5f1e6", borderBottom: "1px solid #c7d7e4" },
  logo: { fontSize: 18, fontWeight: 850, color: "#234e70", marginRight: 28 },
  brandStack: { display: "flex", flexDirection: "column", alignItems: "flex-start", marginRight: 20, flexShrink: 0 },
  pillGroup: { display: "flex", alignItems: "center", gap: 4, background: "#eaf1f7", borderRadius: 10, padding: 4, border: "1px solid #c7d7e4" },
  pill: (active) => ({
    padding: "8px 16px", borderRadius: 9, border: "none", cursor: "pointer",
    fontSize: 13, fontWeight: 650, background: active ? "#1f5f8b" : "transparent",
    color: active ? "#ffffff" : "#47647d", boxShadow: active ? "0 2px 5px rgba(23,50,77,0.14)" : "none",
  }),
  studentTopBar: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18, padding: "12px 24px", background: "var(--student-surface)", borderBottom: "1px solid var(--student-border)" },
  industryTopBar: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18, padding: "12px 24px", background: "var(--industry-surface)", borderBottom: "1px solid var(--industry-border)" },
  adminTopBar: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18, padding: "12px 24px", background: "var(--admin-surface)", borderBottom: "1px solid var(--admin-border)" },
  studentLogo: { fontSize: 17, fontWeight: 850, color: "var(--student-ink)", margin: 0 },
  studentBrandStack: { display: "flex", alignItems: "center", gap: 9, paddingRight: 18, borderRight: "1px solid var(--student-border)", flexShrink: 0 },
  studentPillGroup: { display: "flex", alignItems: "center", gap: 3, background: "var(--student-blue-soft)", borderRadius: 999, padding: 4, border: "1px solid var(--student-border)" },
  industryPillGroup: { display: "flex", alignItems: "center", gap: 3, background: "var(--industry-soft)", borderRadius: 999, padding: 4, border: "1px solid var(--industry-border)" },
  industryPill: (active) => ({
    padding: "8px 12px", borderRadius: 999, border: "none", cursor: "pointer",
    fontSize: 13, fontWeight: 650, whiteSpace: "nowrap", background: active ? "var(--industry-primary)" : "transparent",
    color: active ? "#ffffff" : "var(--industry-muted)", boxShadow: active ? "0 2px 5px rgba(27,95,88,0.14)" : "none",
  }),
  industryBrand: { fontSize: 17, fontWeight: 850, color: "var(--industry-ink)", margin: 0 },
  industryBrandStack: { display: "flex", alignItems: "center", gap: 9, paddingRight: 18, borderRight: "1px solid var(--industry-border)", flexShrink: 0 },
  industryAvatar: { width: 36, height: 36, border: "1px solid var(--industry-border)", borderRadius: "50%", background: "var(--industry-soft)", display: "grid", placeItems: "center", color: "var(--industry-ink)", fontWeight: 750, fontSize: 13, cursor: "pointer" },
  adminPillGroup: { display: "flex", alignItems: "center", gap: 3, background: "var(--admin-soft)", borderRadius: 999, padding: 4, border: "1px solid var(--admin-border)" },
  adminPill: (active) => ({
    padding: "8px 12px", borderRadius: 999, border: "none", cursor: "pointer",
    fontSize: 13, fontWeight: 650, whiteSpace: "nowrap", background: active ? "var(--admin-primary)" : "transparent",
    color: active ? "#ffffff" : "var(--admin-muted)", boxShadow: active ? "0 2px 5px rgba(100,65,136,0.14)" : "none",
  }),
  adminBrand: { fontSize: 17, fontWeight: 850, color: "var(--admin-ink)", margin: 0 },
  adminBrandStack: { display: "flex", alignItems: "center", gap: 9, paddingRight: 18, borderRight: "1px solid var(--admin-border)", flexShrink: 0 },
  adminAvatar: { width: 36, height: 36, border: "1px solid var(--admin-border)", borderRadius: "50%", background: "#e9edef", display: "grid", placeItems: "center", color: "var(--admin-ink)", fontWeight: 750, fontSize: 13, cursor: "pointer" },
  studentPill: (active) => ({
    padding: "8px 12px", borderRadius: 999, border: "none", cursor: "pointer",
    fontSize: 13, fontWeight: 650, whiteSpace: "nowrap", background: active ? "var(--student-primary)" : "transparent",
    color: active ? "#ffffff" : "var(--student-muted)", boxShadow: active ? "0 2px 5px rgba(38,63,87,0.14)" : "none",
  }),
  studentAvatar: { display: "flex", alignItems: "center", gap: 8, padding: 0, border: "none", background: "transparent", color: "var(--student-ink)", font: "inherit", fontSize: 13, fontWeight: 650, cursor: "pointer", flexShrink: 0 },
  avatar: { width: 34, height: 34, borderRadius: "50%", background: "#234e70", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 700, fontSize: 13, cursor: "pointer" },
};

const studentTabs = [
  { key: "dashboard", label: "Overview" },
  { key: "jobs", label: "Jobs" },
  { key: "companies", label: "Companies" },
  { key: "simulation", label: "Simulation" },
  { key: "portfolio", label: "Portfolio" },
  { key: "applications", label: "Applications" },
];

const industryTabs = [
  { key: "dashboard", label: "Overview" },
  { key: "jobs", label: "Jobs" },
  { key: "postTask", label: "Simulation Tasks" },
  { key: "applicants", label: "Applicants" },
];

const adminTabs = [
  { key: "dashboard", label: "Analytics" },
  { key: "industryAccounts", label: "Industry Accounts" },
  { key: "courses", label: "Upskilling Courses" },
  { key: "exploreCareerPaths", label: "Explore Career Paths" },
];

function App() {
  const [loggedInUser, setLoggedInUser] = useState(null);
  const [userType, setUserType] = useState(null);
  const [authView, setAuthView] = useState("home");
  const [loginRole, setLoginRole] = useState("student");
  const [employerChoiceOpen, setEmployerChoiceOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState("dashboard");
  const [pendingStudentPage, setPendingStudentPage] = useState("dashboard");
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [activeJobId, setActiveJobId] = useState(null);
  const [resumeMenuOpen, setResumeMenuOpen] = useState(false);
  const resumeMenuRef = useRef(null);

  useEffect(() => {
    if (!resumeMenuOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!resumeMenuRef.current?.contains(event.target)) setResumeMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setResumeMenuOpen(false);
        resumeMenuRef.current?.querySelector("button")?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [resumeMenuOpen]);

  const handleLoginSuccess = (user, type) => {
    setLoggedInUser(user);
    setUserType(type);
    setCurrentPage(type === "student" ? pendingStudentPage : "dashboard");
    setPendingStudentPage("dashboard");
  };

  const handleLogout = () => {
    setLoggedInUser(null);
    setUserType(null);
    setAuthView("home");
    setLoginRole("student");
    setEmployerChoiceOpen(false);
    setCurrentPage("dashboard");
    setPendingStudentPage("dashboard");
    setActiveJobId(null);
  };

  const navigateTo = (page, jobId = null) => {
    if (jobId) setActiveJobId(jobId);
    setCurrentPage(page);
    setSelectedJobId(null);
  };

  if (!loggedInUser) {
    if (authView === "home") {
      return (
        <>
          <Homepage
            onLoginClick={(role = "student") => { setPendingStudentPage("dashboard"); setLoginRole(role); setAuthView("login"); }}
            onRegisterClick={(role = "student") => setAuthView(role === "industry" ? "industryRegister" : "studentRegister")}
            onEmployerClick={() => setEmployerChoiceOpen(true)}
            onStudentFeatureClick={(page) => {
              setPendingStudentPage(page);
              setLoginRole("student");
              setAuthView("login");
            }}
          />
          {employerChoiceOpen && (
            <div
              role="presentation"
              onClick={() => setEmployerChoiceOpen(false)}
              style={{ position: "fixed", inset: 0, zIndex: 20, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "rgba(23, 50, 77, 0.32)" }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="employer-choice-title"
                onClick={(event) => event.stopPropagation()}
                style={{ width: "100%", maxWidth: 420, padding: 30, borderRadius: 14, background: "#f5f1e6", border: "1px solid #c7d7e4", boxShadow: "0 18px 44px rgba(23, 50, 77, 0.22)", textAlign: "center" }}
              >
                <button aria-label="Close" onClick={() => setEmployerChoiceOpen(false)} style={{ float: "right", border: "none", background: "transparent", color: "#47647d", fontSize: 22, cursor: "pointer" }}>x</button>
                <p style={{ margin: "8px 0 6px", color: "#1f5f8b", fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: 1 }}>Industry Partner Portal</p>
                <h2 id="employer-choice-title" style={{ margin: "0 0 8px", color: "#17324d", fontSize: 24 }}>Welcome, employer</h2>
                <p style={{ margin: "0 0 24px", color: "#47647d", fontSize: 14 }}>Choose how you would like to continue.</p>
                <div style={{ display: "grid", gap: 10 }}>
                  <button onClick={() => { setEmployerChoiceOpen(false); setAuthView("industryLogin"); }} style={{ minHeight: 46, border: "none", borderRadius: 8, background: "#1f5f8b", color: "#ffffff", fontWeight: 750, cursor: "pointer" }}>Log in as Industry Partner</button>
                  <button onClick={() => { setEmployerChoiceOpen(false); setAuthView("industryRegister"); }} style={{ minHeight: 46, border: "1px solid #1f5f8b", borderRadius: 8, background: "#e5eff7", color: "#1f5f8b", fontWeight: 750, cursor: "pointer" }}>Register as Industry Partner</button>
                </div>
              </div>
            </div>
          )}
        </>
      );
    }
    if (authView === "studentRegister") {
      return <StudentRegisterPage onRegisterSuccess={(s) => handleLoginSuccess(s, "student")} onBackToLogin={() => { setLoginRole("student"); setAuthView("login"); }} onHomeClick={() => setAuthView("home")} />;
    }
    if (authView === "industryRegister") {
      return <RegisterPageIndustry onBackToLogin={() => setAuthView("industryLogin")} onHomeClick={() => setAuthView("home")} />;
    }
    if (authView === "industryLogin") {
      return <LoginPageIndustry onLoginSuccess={handleLoginSuccess} onRegisterClick={() => setAuthView("industryRegister")} onHomeClick={() => setAuthView("home")} />;
    }
    if (loginRole === "admin") {
      return <LoginPageAdmin onLoginSuccess={handleLoginSuccess} onHomeClick={() => { setLoginRole("student"); setAuthView("home"); }} />;
    }
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        onRegisterClick={() => setAuthView("studentRegister")}
        onHomeClick={() => { setLoginRole("student"); setAuthView("home"); }}
      />
    );
  }

  // --- Admin view ---
  if (userType === "admin") {
    return (
      <div className="admin-shell">
        <div className="admin-top-bar" style={navStyles.adminTopBar}>
          <div className="admin-top-left">
            <div className="admin-brand-stack" style={navStyles.adminBrandStack}>
              <img className="admin-brand-logo" src="/ai-cros-logo.png" alt="" />
              <img className="partner-brand-logo admin-partner-logo" src="/umpsa-logo.png" alt="UMPSA" />
              <span className="admin-brand-copy">
                <span style={navStyles.adminBrand}>AI-CROS</span>
                <SystemDescriptor color="var(--admin-muted)" maxWidth={190} />
              </span>
            </div>
            <div className="admin-pill-group" style={navStyles.adminPillGroup}>
              {adminTabs.map((t) => (
                <button type="button" key={t.key} style={navStyles.adminPill(currentPage === t.key)} onClick={() => setCurrentPage(t.key)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="admin-avatar" style={navStyles.adminAvatar} onClick={handleLogout} title={`Log out ${loggedInUser.username}`} aria-label={`Log out ${loggedInUser.username}`}>
            {loggedInUser.username.slice(0, 2).toUpperCase()}
          </button>
        </div>
        {currentPage === "dashboard" && <AdminDashboard admin={loggedInUser} />}
        {currentPage === "industryAccounts" && <IndustryAccounts admin={loggedInUser} onBackToDashboard={() => setCurrentPage("dashboard")} />}
        {currentPage === "courses" && <UpskillingCourses admin={loggedInUser} onBackToDashboard={() => setCurrentPage("dashboard")} />}
        {currentPage === "exploreCareerPaths" && <ExploreCareerPaths admin={loggedInUser} />}
      </div>
    );
  }

  // --- Industry view ---
  if (userType === "industry") {
    return (
      <div className="industry-shell">
        <div className="industry-top-bar" style={navStyles.industryTopBar}>
          <div className="industry-top-left">
            <div className="industry-brand-stack" style={navStyles.industryBrandStack}>
              <img className="industry-brand-logo" src="/ai-cros-logo.png" alt="" />
              <img className="partner-brand-logo industry-partner-logo" src="/umpsa-logo.png" alt="UMPSA" />
              <span className="industry-brand-copy">
                <span style={navStyles.industryBrand}>AI-CROS</span>
                <SystemDescriptor color="var(--industry-muted)" maxWidth={190} />
              </span>
            </div>
            <div className="industry-pill-group" style={navStyles.industryPillGroup}>
              {industryTabs.map((t) => (
                <button type="button" key={t.key} style={navStyles.industryPill(currentPage === t.key)} onClick={() => setCurrentPage(t.key)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="industry-avatar" style={navStyles.industryAvatar} onClick={handleLogout} title={`Log out ${loggedInUser.company_name}`} aria-label={`Log out ${loggedInUser.company_name}`}>
            {loggedInUser.company_name.slice(0, 2).toUpperCase()}
          </button>
        </div>
        {currentPage === "dashboard" && <IndustryDashboard industry={loggedInUser} />}
        {currentPage === "jobs" && <IndustryJobs industry={loggedInUser} />}
        {currentPage === "postTask" && <PostSimulationTask industry={loggedInUser} />}
        {currentPage === "applicants" && <Applicants industry={loggedInUser} />}
      </div>
    );
  }

  // --- Student view ---
  return (
    <div className="student-shell" style={{ background: "var(--student-canvas)", minHeight: "100vh" }}>
      <div className="student-top-bar" style={navStyles.studentTopBar}>
        <div className="student-top-left" style={{ display: "flex", alignItems: "center", gap: 18, minWidth: 0 }}>
          <div style={navStyles.studentBrandStack}>
            <img className="student-brand-logo" src="/ai-cros-logo.png" alt="" />
            <img className="partner-brand-logo student-partner-logo" src="/umpsa-logo.png" alt="UMPSA" />
            <span className="student-brand-copy">
              <span style={navStyles.studentLogo}>AI-CROS</span>
              <SystemDescriptor color="var(--student-muted)" maxWidth={170} />
            </span>
          </div>
          <div style={navStyles.studentPillGroup}>
            <button type="button" style={navStyles.studentPill(currentPage === "dashboard")} onClick={() => { setCurrentPage("dashboard"); setSelectedJobId(null); }}>
              Overview
            </button>
            <div className="student-resume-menu" ref={resumeMenuRef}>
              <button
                type="button"
                className="student-resume-menu-trigger"
                style={navStyles.studentPill(["resume", "resumeBuilder", "resumeOptimization", "resumeInsights"].includes(currentPage))}
                aria-controls="student-resume-menu-options"
                aria-expanded={resumeMenuOpen}
                onClick={() => setResumeMenuOpen((open) => !open)}
              >
                Resume
              </button>
              {resumeMenuOpen && (
                <div id="student-resume-menu-options" className="student-resume-menu-options" role="group" aria-label="Resume options">
                  <button
                    type="button"
                    onClick={() => { setCurrentPage("resumeBuilder"); setSelectedJobId(null); setResumeMenuOpen(false); }}
                  >
                    Resume Builder
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCurrentPage("resume"); setSelectedJobId(null); setResumeMenuOpen(false); }}
                  >
                    Resume Evaluation
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCurrentPage("resumeOptimization"); setSelectedJobId(null); setResumeMenuOpen(false); }}
                  >
                    Resume Optimization
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCurrentPage("resumeInsights"); setSelectedJobId(null); setResumeMenuOpen(false); }}
                  >
                    Resume Insights
                  </button>
                </div>
              )}
            </div>
            {[
              ...studentTabs.slice(1),
              { key: "profile", label: "Profile" },
            ].map((t) => (
              <button key={t.key} style={navStyles.studentPill(currentPage === t.key)} onClick={() => { setCurrentPage(t.key); setSelectedJobId(null); }}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <button type="button" style={navStyles.studentAvatar} onClick={handleLogout} title="Log out">
          <span className="student-avatar-initials">
            {loggedInUser.fullname.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
          </span>
          <span className="student-avatar-name">{loggedInUser.fullname.split(" ")[0]}</span>
        </button>
      </div>

      <div
        className={`student-page-content${currentPage === "dashboard" ? "" : " student-page-content--themed"}`}
        style={{ display: currentPage === "advisor" ? "none" : "block" }}
      >
        {currentPage === "dashboard" && <Dashboard student={loggedInUser} onNavigate={navigateTo} />}
        {currentPage === "profile" && (
          <ProfileSetup
            student={loggedInUser}
            onSaved={(profile) => {
              setLoggedInUser((current) => ({...current, ...profile}));
              setCurrentPage("dashboard");
            }}
          />
        )}
        {currentPage === "resume" && <ResumeEvaluation student={loggedInUser} onNavigate={navigateTo} />}
        {currentPage === "resumeBuilder" && <ResumeBuilder student={loggedInUser} onNavigate={navigateTo} />}
        {currentPage === "resumeOptimization" && <ResumeOptimization student={loggedInUser} onNavigate={navigateTo} />}
        {currentPage === "resumeInsights" && <ResumeOptimization student={loggedInUser} onNavigate={navigateTo} initialSection="insights" />}
        {currentPage === "jobs" && !selectedJobId && (
          <CareerOpportunities
            student={loggedInUser}
            onSelectJob={(jobId) => setSelectedJobId(jobId)}
            onStartSimulation={(jobId) => { setActiveJobId(jobId); setCurrentPage("simulation"); setSelectedJobId(null); }}
          />
        )}
        {currentPage === "jobs" && selectedJobId && (
          <JobDetail
            jobId={selectedJobId}
            student={loggedInUser}
            onBack={() => setSelectedJobId(null)}
            onStartSimulation={(jobId) => { setActiveJobId(jobId); setCurrentPage("simulation"); setSelectedJobId(null); }}
            onViewPortfolio={(jobId) => { setActiveJobId(jobId); setCurrentPage("portfolio"); setSelectedJobId(null); }}
          />
        )}
        {currentPage === "applications" && <ApplicationTracker student={loggedInUser} />}
        {currentPage === "companies" && (
          <CompanyDirectory
            student={loggedInUser}
            onSelectJob={(jobId) => {
              setSelectedJobId(jobId);
              setCurrentPage("jobs");
            }}
          />
        )}
        {currentPage === "simulation" && (
          <CareerSimulation
            student={loggedInUser}
            jobId={activeJobId}
            onStartSimulation={(jobId) => { setActiveJobId(jobId); setCurrentPage("simulation"); }}
          />
        )}
        {currentPage === "portfolio" && <CareerPortfolio student={loggedInUser} jobId={activeJobId} onNavigate={navigateTo} />}
      </div>
      <AICareerAdvisor
        student={loggedInUser}
        activeJobId={activeJobId}
        onNavigate={navigateTo}
        expanded={currentPage === "advisor"}
      />
    </div>
  );
}

export default App;