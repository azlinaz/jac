import { useState, useEffect } from "react";
import SystemDescriptor from "../components/SystemDescriptor";

const styles = {
  page: { 
    fontFamily: "'Inter', 'Segoe UI', sans-serif",
    background: "#fbfaf8",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    minHeight: "100svh",
    display: "flex",
    flexDirection: "column",
    flex: "1 0 auto",
    color: "#17324d",
    WebkitFontSmoothing: "antialiased",
    position: "relative"
  },

  nav: { 
    display: "flex", 
    justifyContent: "space-between", 
    alignItems: "center", 
    gap: 20,
    padding: "10px 28px",
    maxWidth: 1440,
    margin: "0 auto",
    width: "100%",
    boxSizing: "border-box",
    background: "#fbfaf8",
    borderBottom: "1px solid #e6e5e2",
  },
  logoButton: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    background: "transparent",
    border: "none",
    cursor: "pointer",
    padding: 0,
    textDecoration: "none"
  },
  logoImg: {
    width: 34,
    height: 34,
    borderRadius: 7,
    objectFit: "contain"
  },
  logoText: { 
    fontSize: 17,
    fontWeight: 850, 
    color: "#17324d",
    letterSpacing: "0.2px"
  },
  navLinks: { display: "flex", alignItems: "center", justifyContent: "center", gap: 4, flex: 1, minWidth: 0 },
  navLink: { border: "none", borderBottom: "2px solid transparent", padding: "10px 5px 8px", background: "transparent", color: "#344b67", fontSize: 12, fontWeight: 650, whiteSpace: "nowrap", cursor: "pointer" },
  navRight: { display: "flex", alignItems: "center", gap: 8, flexShrink: 0 },
  languageControl: { display: "flex", alignItems: "center", gap: 7 },
  languageIcon: {
    color: "#17324d",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "-1px"
  },
  langSelect: {
    padding: "6px 10px",
    borderRadius: 6,
    border: "1px solid rgba(23,50,77,0.28)",
    background: "rgba(248, 250, 252, 0.96)",
    fontSize: 13,
    fontWeight: 650,
    color: "#17324d",
    cursor: "pointer",
    outline: "none"
  },
  
  employerNavBtn: {
    padding: "7px 10px",
    borderRadius: 7,
    border: "1px solid #d5dce5",
    background: "transparent",
    color: "#254669",
    fontSize: 11,
    fontWeight: 700,
    cursor: "pointer",
    transition: "all 0.2s ease"
  },

  navActions: { display: "flex", gap: 10 },
  navLoginBtn: { 
    padding: "7px 13px",
    borderRadius: 7,
    border: "1px solid #254669",
    background: "transparent", 
    fontSize: 11,
    fontWeight: 650, 
    cursor: "pointer", 
    color: "#17324d",
    transition: "all 0.2s ease"
  },
  navRegisterBtn: { 
    padding: "7px 13px",
    borderRadius: 7,
    border: "none", 
    background: "#204d78",
    color: "#ffffff",
    fontSize: 11,
    fontWeight: 650, 
    cursor: "pointer",
    transition: "all 0.2s ease"
  },

  heroWrapper: {
    position: "relative",
    overflow: "hidden",
    background: "radial-gradient(ellipse at 75% 40%, rgba(205,216,225,0.7), transparent 32%), radial-gradient(ellipse at 50% 110%, rgba(211,219,224,0.55), transparent 38%), linear-gradient(110deg, #fbf8f4 0%, #f6f5f2 54%, #edf1f4 100%)"
  },
  heroOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: "rgba(248, 250, 252, 0.88)",
    zIndex: 1
  },
  hero: { 
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(320px, 0.95fr)",
    alignItems: "center",
    gap: 38,
    maxWidth: 1280,
    margin: "0 auto", 
    padding: "38px 40px 42px",
    position: "relative",
    zIndex: 2
  },
  heroLeft: { minWidth: 0 },
  
  roleSelector: {
    display: "inline-flex",
    background: "rgba(248, 250, 252, 0.12)",
    padding: "4px",
    borderRadius: "10px",
    marginBottom: "16px",
    border: "1px solid rgba(248, 250, 252, 0.36)"
  },
  roleTab: {
    padding: "8px 20px",
    borderRadius: "8px",
    border: "none",
    background: "transparent",
    color: "#f8fafc",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
    transition: "all 0.2s ease"
  },
  roleTabActive: {
    background: "#f8fafc",
    color: "#17324d",
    boxShadow: "0 3px 0 rgba(23,50,77,0.2)"
  },

  eyebrow: { 
    fontSize: 10,
    fontWeight: 750, 
    color: "#254669",
    letterSpacing: 0.3,
    textTransform: "uppercase", 
    margin: "0 0 12px",
    display: "inline-block",
    padding: "5px 10px",
    background: "rgba(218,225,230,0.62)",
    borderRadius: 999,
    border: "1px solid rgba(37,70,105,0.12)"
  },
  headline: { 
    fontSize: "clamp(34px, 4vw, 48px)",
    fontWeight: 800,
    lineHeight: 1.08,
    letterSpacing: -2,
    margin: "0 0 14px",
    color: "#102e50"
  },
  headlineAccent: { 
    color: "#2b5f91"
  },
  subtext: { 
    fontSize: 14,
    color: "#263f5e",
    lineHeight: 1.6,
    maxWidth: 480,
    margin: "0 0 18px"
  },
  heroCtaRow: { display: "flex", gap: 9, flexWrap: "wrap", marginBottom: 0 },
  ctaPrimary: { 
    padding: "9px 14px",
    borderRadius: 7,
    border: "none", 
    background: "#204d78",
    color: "#ffffff",
    fontSize: 12,
    fontWeight: 700, 
    cursor: "pointer",
    boxShadow: "0 5px 14px rgba(32,77,120,0.18)",
    transition: "all 0.2s ease"
  },
  ctaSecondary: { 
    padding: "8px 13px",
    borderRadius: 7,
    border: "1px solid #254669",
    background: "rgba(255,255,255,0.68)",
    color: "#254669",
    fontSize: 12,
    fontWeight: 650, 
    cursor: "pointer",
    transition: "all 0.2s ease"
  },

  heroRight: { minWidth: 0, display: "flex", justifyContent: "center" },
  scoreCard: { 
    background: "#ffffff",
    borderRadius: 12,
    padding: "18px 20px",
    width: "100%", 
    maxWidth: 360,
    boxShadow: "0 16px 42px rgba(29,55,80,0.16)",
    border: "1px solid rgba(255,255,255,0.95)"
  },
  scoreCardLabel: { 
    fontSize: 10,
    fontWeight: 750, 
    color: "#64748b",
    textTransform: "uppercase", 
    letterSpacing: 1,
    margin: "0 0 8px"
  },
  scoreOverview: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8 },
  scoreNumber: { margin: 0, color: "#204d78", fontSize: 30, fontWeight: 850, lineHeight: 1 },
  scoreNumberLabel: { margin: "5px 0 0", color: "#29425f", fontSize: 11, fontWeight: 750 },
  scoreNote: { margin: "4px 0 0", color: "#657890", fontSize: 9 },
  scoreRingWrap: { display: "flex", justifyContent: "center", margin: 0 },
  scoreBreakdownRow: { 
    display: "flex", 
    justifyContent: "space-between", 
    fontSize: 11,
    color: "#64748b",
    padding: "6px 0",
    borderBottom: "1px solid #e8eef5"
  },
  scoreBreakdownVal: { fontWeight: 700, color: "#17324d" },
  whyBand: { display: "grid", gridTemplateColumns: "minmax(190px, 0.9fr) minmax(250px, 1.1fr) minmax(300px, 1.35fr)", alignItems: "center", gap: 22, maxWidth: 1280, margin: "0 auto", padding: "24px 32px", background: "#ffffff", borderBottom: "1px solid #e8e7e4" },
  whyIllustration: { position: "relative", display: "grid", placeItems: "center", minHeight: 140, overflow: "hidden", borderRight: "1px solid #d6dde4", background: "linear-gradient(145deg, #f3eee6, #e6edf2)" },
  whyCopy: { padding: "2px 6px" },
  whyTitle: { margin: "0 0 8px", color: "#183858", fontSize: 17, lineHeight: 1.35, fontWeight: 800 },
  whyDescription: { margin: 0, color: "#53677c", fontSize: 11, lineHeight: 1.6 },
  whyPoints: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", borderLeft: "1px solid #d6dde4" },
  whyPoint: { display: "grid", justifyItems: "center", alignContent: "center", gap: 8, minHeight: 100, padding: "8px 10px", textAlign: "center", borderRight: "1px solid #d6dde4" },
  whyPointIcon: { display: "grid", placeItems: "center", width: 36, height: 36, borderRadius: "50%", background: "#edf1f5", color: "#244f79" },
  whyPointTitle: { margin: 0, color: "#183858", fontSize: 10, lineHeight: 1.35, fontWeight: 800 },
  whyPointDesc: { margin: 0, color: "#657890", fontSize: 9, lineHeight: 1.4 },

  partnersSection: {
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    margin: "0 auto",
    padding: "42px 32px",
    background: "#f8fafc",
    textAlign: "center",
    overflow: "hidden"
  },
  partnerGrid: {
    width: "100%",
    minWidth: 0,
    overflow: "hidden",
    marginTop: 20
  },
  partnerTrack: {
    display: "flex",
    gap: 20,
    width: "max-content",
    animation: "partnerMarquee 28s linear infinite"
  },
  partnerCopy: {
    display: "flex",
    gap: 20
  },
  partnerCard: {
    flex: "0 0 180px",
    background: "#f8fafc",
    borderRadius: 8,
    padding: "16px 14px",
    border: "1px solid rgba(23,50,77,0.22)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 10,
    boxShadow: "0 4px 0 rgba(23,50,77,0.05)",
    transition: "all 0.2s ease"
  },
  partnerLogoImg: {
    width: 44,
    height: 44,
    borderRadius: 10,
    objectFit: "contain",
    background: "#f8fafc",
    padding: 4,
    border: "1px solid #dbe3ec"
  },
  partnerInitialFallback: {
    width: 44,
    height: 44,
    borderRadius: 10,
    background: "#17324d",
    color: "#f8fafc",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
    fontSize: 18
  },
  partnerName: {
    fontSize: 14.5,
    fontWeight: 750,
    color: "#17324d",
    margin: 0
  },
  partnerRole: {
    fontSize: 12.5,
    color: "rgba(23, 50, 77, 0.72)",
    margin: 0
  },
  emptyPartnersText: {
    fontSize: 14,
    color: "rgba(23, 50, 77, 0.72)",
    gridColumn: "1 / -1",
    padding: "20px 0"
  },

  section: { maxWidth: 1280, width: "100%", boxSizing: "border-box", margin: "0 auto", padding: "42px 32px", background: "#fbfaf8" },
  sectionAlt: { maxWidth: 1280, width: "100%", boxSizing: "border-box", margin: "0 auto", padding: "38px 32px", background: "#fbfaf8", borderTop: "1px solid #e4e6e8", borderBottom: "1px solid #e4e6e8" },
  sectionEyebrow: { 
    fontSize: 12, 
    fontWeight: 750, 
    color: "#17324d",
    letterSpacing: 1.5, 
    textTransform: "uppercase", 
    marginBottom: 8, 
    textAlign: "center" 
  },
  sectionTitle: { 
    fontSize: 24,
    fontWeight: 850, 
    textAlign: "center", 
    margin: "0 0 22px",
    letterSpacing: -0.5,
    color: "#17324d",
    fontFamily: "'Inter', 'Segoe UI', sans-serif",
    lineHeight: 1.2
  },

  stepsGrid: { 
    display: "grid", 
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: 12
  },
  stepCard: { 
    background: "#ffffff",
    borderRadius: 9,
    padding: "16px 15px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.045)",
    transition: "transform 0.2s ease, box-shadow 0.2s ease",
    minHeight: 140,
    boxSizing: "border-box"
  },
  stepNum: { 
    fontSize: 12, 
    fontWeight: 750, 
    color: "#2563eb",
    marginBottom: 10,
    display: "inline-block",
    padding: "7px 10px",
    background: "#eff6ff",
    borderRadius: 7
  },
  stepTitle: { fontSize: 13, fontWeight: 750, margin: "0 0 6px", color: "#17324d", lineHeight: 1.4 },
  stepDesc: { fontSize: 11, color: "#64748b", lineHeight: 1.5, margin: 0 },
  stepIcon: { display: "grid", placeItems: "center", width: 42, height: 42, borderRadius: "50%", margin: "0 auto 9px", color: "#244f79", background: "#eaf0f6" },
  stepArrow: { position: "absolute", right: -17, top: "48%", color: "#2b5f91", fontSize: 21, fontWeight: 500, zIndex: 1 },

  featureGrid: { 
    display: "grid", 
    gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 0.9fr)",
    gap: 12,
    maxWidth: 1200,
    margin: "0 auto"
  },
  featureStack: { display: "grid", gap: 9 },
  featuredFeature: { position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "center", minHeight: 206, padding: "22px 24px", borderRadius: 12, border: "1px solid #dbe2e8", background: "linear-gradient(120deg, #eef2f5, #e5ebf1)", boxShadow: "0 6px 20px rgba(27,58,87,0.06)" },
  featuredCopy: { position: "relative", zIndex: 1, maxWidth: "66%" },
  featuredBadge: { display: "inline-flex", alignItems: "center", gap: 5, marginBottom: 10, padding: "5px 8px", border: "1px solid #c8d7e5", borderRadius: 999, color: "#244f79", background: "rgba(255,255,255,0.8)", fontSize: 9, fontWeight: 750 },
  featuredTitle: { margin: "0 0 7px", color: "#173a60", fontSize: 17, lineHeight: 1.3, fontWeight: 850 },
  featuredDesc: { margin: "0 0 12px", color: "#526981", fontSize: 10, lineHeight: 1.55 },
  featuredAction: { padding: "8px 11px", border: "none", borderRadius: 6, color: "#fff", background: "#204d78", fontSize: 10, fontWeight: 700, cursor: "pointer", alignSelf: "flex-start" },
  resumeIllustration: { position: "absolute", right: "8%", bottom: "-12px", width: 108, height: 142, padding: 11, transform: "rotate(7deg)", borderRadius: 7, background: "#fff", boxShadow: "0 10px 24px rgba(30,57,79,0.18)" },
  resumeLine: { height: 4, margin: "8px 0", borderRadius: 4, background: "#d7e1eb" },
  resumeCheck: { position: "absolute", right: "-10px", bottom: 18, display: "grid", placeItems: "center", width: 30, height: 30, borderRadius: "50%", color: "#fff", background: "#4b9b7a", fontSize: 17, fontWeight: 800, boxShadow: "0 3px 8px rgba(0,0,0,0.15)" },
  secondaryFeature: { display: "flex", alignItems: "center", gap: 12, minHeight: 58, padding: "10px 14px", borderRadius: 9, border: "1px solid #dbe2e8", background: "#fff", boxShadow: "0 4px 14px rgba(27,58,87,0.045)" },
  secondaryIcon: { display: "grid", flex: "0 0 38px", placeItems: "center", width: 38, height: 38, borderRadius: "50%", color: "#244f79", background: "#eef2f6" },
  secondaryTitle: { margin: "0 0 3px", color: "#183858", fontSize: 11, fontWeight: 800 },
  secondaryDesc: { margin: 0, color: "#62758a", fontSize: 9, lineHeight: 1.4 },
  singleCardStage: {
    display: "flex",
    justifyContent: "center",
    minHeight: 210
  },
  carouselDots: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 22
  },
  carouselDot: {
    width: 9,
    height: 9,
    padding: 0,
    border: "none",
    borderRadius: "50%",
    background: "rgba(23,50,77,0.24)",
    cursor: "pointer",
    transition: "all 0.2s ease"
  },
  carouselDotActive: {
    width: 25,
    borderRadius: 8,
    background: "#17324d"
  },
  featureCard: { 
    background: "#ffffff",
    borderRadius: 14,
    padding: "24px 22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.045)",
    transition: "transform 0.2s ease, box-shadow 0.2s ease",
    minHeight: 208,
    boxSizing: "border-box"
  },
  featureIcon: { 
    width: 46,
    height: 46,
    borderRadius: 12,
    display: "flex", 
    alignItems: "center", 
    justifyContent: "center", 
    fontSize: 14,
    marginBottom: 18,
    background: "#eff6ff",
    color: "#2563eb",
    fontFamily: "'Inter', 'Segoe UI', sans-serif",
    fontWeight: 700
  },
  featureTitle: { fontSize: 16, fontWeight: 750, margin: "0 0 9px", color: "#17324d", lineHeight: 1.4 },
  featureDesc: { fontSize: 14, color: "#64748b", lineHeight: 1.65, margin: 0 },

  finalCtaContainer: {
    background: "#f8fafc",
    padding: "34px 26px"
  },
  finalCta: { 
    textAlign: "center", 
    background: "linear-gradient(120deg, #102b4c 0%, #174a73 100%)",
    borderRadius: 12,
    padding: "30px 24px",
    maxWidth: 1104,
    margin: "0 auto",
    boxShadow: "0 20px 50px rgba(15, 23, 42, 0.14)"
  },
  finalCtaTitle: { fontSize: 22, fontWeight: 850, color: "#f8fafc", margin: "0 0 7px", letterSpacing: -0.4, fontFamily: "'Inter', 'Segoe UI', sans-serif" },
  finalCtaSub: { fontSize: 11, color: "rgba(248, 250, 252, 0.88)", margin: "0 0 14px", maxWidth: 460, marginLeft: "auto", marginRight: "auto", lineHeight: 1.5 },
  finalCtaBtn: { 
    padding: "13px 30px", 
    borderRadius: 8, 
    border: "none", 
    background: "#f8fafc",
    color: "#17324d",
    fontSize: 14.5, 
    fontWeight: 700, 
    cursor: "pointer",
    transition: "all 0.2s ease"
  },

  footer: { 
    textAlign: "center", 
    marginTop: "auto",
    padding: "18px 16px",
    fontSize: 10,
    color: "rgba(23, 50, 77, 0.78)",
    background: "#edf2f7",
    borderTop: "1px solid rgba(23,50,77,0.2)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap"
  },
  adminFooterLink: {
    background: "transparent",
    border: "none",
    color: "#17324d",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 650,
    textDecoration: "underline",
    padding: 0
  }
};

const translations = {
  EN: {
    home: "Home",
    resumeBuilderNav: "Resume Builder",
    evaluationNav: "Evaluation",
    optimizationNav: "Optimization",
    insightsNav: "Insights",
    signIn: "Sign In",
    getStarted: "Get Started",
    forEmployers: "Industry Portal",
    portalLabel: "Portal:",
    studentTab: "Student",
    industryTab: "Industry",
    institutionalLogin: "Institutional Portal",
    whyEyebrow: "Why AI-CROS?",
    whyTitle: "A Degree Is Just the Beginning. Career Readiness Makes the Difference.",
    whyCopy: "Many graduates face challenges like resume quality issues, skill gaps, and limited practical experience. AI-CROS helps you turn what you have learned into a clearer, more confident next step.",
    whyPoints: ["Student-first guidance", "Practical skill development", "Industry-connected opportunities"],
    workflowEyebrow: "How It Works",
    workflowTitle: "A Clear Path From Study to Career",
    capabilitiesEyebrow: "Platform Capabilities",
    capabilitiesTitle: "Tools to Help You Move Forward",
    optimizationFeatureTitle: "Smart Resume Optimization",
    optimizationFeatureDesc: "Get personalized suggestions to improve your resume’s content, keywords, and ATS compatibility — with you in control of every change.",
    optimizationFeatureCta: "Explore Optimization",
    partnersTitle: "Trusted by Leading Industry Partners",
    noPartnersText: "No approved industry partners registered yet.",
    finalTitle: "Ready to begin your career evaluation?",
    finalSub: "Upload your current resume to generate an objective readiness score in minutes.",
    finalBtn: "Create Student Account",
    footerText: "© 2026 AI-CROS — AI-Powered Career Readiness and Resume Optimization System",
    adminAccessText: "Admin Access",
    
    student: {
      eyebrow: "Career Readiness Platform",
      headlineText: "Turn Your Academic Potential Into ",
      headlineAccent: "Career Opportunities.",
      subtext: "AI-CROS helps undergraduate students build, optimize, and evaluate their resumes with AI-powered insights.",
      primaryCta: "Explore AI-CROS",
      cardLabel: "Career Readiness Overview",
      metrics: [["Project Impact", 85], ["ATS Compatibility", 92], ["Skill Alignment", 87], ["Simulation Score", 90]]
    },
    industry: {
      eyebrow: "Industry Partner Portal",
      headlineText: "Source pre-vetted top talent with ",
      headlineAccent: "verified readiness metrics.",
      subtext: "Connect directly with high-performing university graduates whose practical skills and project simulations match your exact hiring prerequisites.",
      primaryCta: "Post Opportunity / Hire",
      cardLabel: "Talent Quality Index",
      metrics: [["Verified Skill Match", 94], ["Candidate Readiness", 89], ["Simulation Success", 91], ["Retention Predictor", 95]]
    },

    steps: [
      { title: "Upload Profile & Resume", desc: "Instantly parse academic history, projects, and work experience into standard formats." },
      { title: "Target Relevant Roles", desc: "Browse curated internships and entry-level positions aligned with your skill set." },
      { title: "Complete Simulations", desc: "Take role-specific assessments to validate practical capability before applying." },
      { title: "Submit Verified Portfolio", desc: "Provide hiring managers with a comprehensive readiness score backed by data." }
    ],

    features: [
      { icon: "01", title: "Resume Optimization", desc: "Convert course projects and campus involvement into professional, results-oriented achievements." },
      { icon: "02", title: "Targeted Matching", desc: "Filter opportunities by precise technical proficiencies and verified skill overlap." },
      { icon: "03", title: "Readiness Simulations", desc: "Demonstrate workplace preparedness through structured professional evaluations." },
      { icon: "04", title: "Unified Profile Dashboard", desc: "Maintain a single reliable record of your academic and practical qualifications." }
    ]
  },
  MS: {
    home: "Utama",
    resumeBuilderNav: "Pembina Resume",
    evaluationNav: "Penilaian",
    optimizationNav: "Pengoptimuman",
    insightsNav: "Wawasan",
    signIn: "Log Masuk",
    getStarted: "Mulakan",
    forEmployers: "Portal Industri",
    portalLabel: "Portal:",
    studentTab: "Pelajar",
    industryTab: "Industri",
    institutionalLogin: "Portal Institusi",
    whyEyebrow: "Mengapa AI-CROS?",
    whyTitle: "Ijazah Hanyalah Permulaan. Kesediaan Kerjaya Membuat Perbezaan.",
    whyCopy: "Ramai graduan menghadapi cabaran seperti kualiti resume, jurang kemahiran dan pengalaman praktikal yang terhad. AI-CROS membantu anda menjadikan pembelajaran sebagai langkah kerjaya yang lebih jelas.",
    whyPoints: ["Panduan berfokuskan pelajar", "Pembangunan kemahiran praktikal", "Peluang berhubung dengan industri"],
    workflowEyebrow: "Cara Ia Berfungsi",
    workflowTitle: "Laluan Jelas daripada Pengajian ke Kerjaya",
    capabilitiesEyebrow: "Keupayaan Platform",
    capabilitiesTitle: "Alat untuk Membantu Anda Maju",
    optimizationFeatureTitle: "Pengoptimuman Resume Pintar",
    optimizationFeatureDesc: "Dapatkan cadangan peribadi untuk kandungan, kata kunci dan keserasian ATS resume anda — anda mengawal setiap perubahan.",
    optimizationFeatureCta: "Teroka Pengoptimuman",
    partnersTitle: "Diberi Kepercayaan oleh Rakan Industri Terkemuka",
    noPartnersText: "Tiada rakan industri yang diluluskan berdaftar buat masa ini.",
    finalTitle: "Bersedia untuk memulakan penilaian kerjaya anda?",
    finalSub: "Muat naik resume semasa anda untuk menjana skor kesiapsiagaan objektif dalam beberapa minit.",
    finalBtn: "Cipta Akaun Pelajar",
    footerText: "© 2026 AI-CROS — AI-Powered Career Readiness and Resume Optimization System",
    adminAccessText: "Akses Admin",
    
    student: {
      eyebrow: "Platform Kesediaan Kerjaya",
      headlineText: "Tukarkan Potensi Akademik Anda kepada ",
      headlineAccent: "Peluang Kerjaya.",
      subtext: "AI-CROS membantu pelajar prasiswazah membina, mengoptimumkan dan menilai resume dengan pandangan berkuasa AI.",
      primaryCta: "Teroka AI-CROS",
      cardLabel: "Gambaran Kesediaan Kerjaya",
      metrics: [["Impak Projek", 85], ["Keserasian ATS", 92], ["Penjajaran Kemahiran", 87], ["Skor Simulasi", 90]]
    },
    industry: {
      eyebrow: "Portal Rakan Industri",
      headlineText: "Dapatkan bakat teratas yang disaring dengan ",
      headlineAccent: "metrik kesiapsiagaan disahkan.",
      subtext: "Berhubung terus dengan graduan universiti berprestasi tinggi yang kemahiran praktikal dan simulasi projeknya sepadan dengan keperluan pengambilan anda.",
      primaryCta: "Tawar Peluang / Ambil",
      cardLabel: "Indeks Kualiti Bakat",
      metrics: [["Padanan Kemahiran", 94], ["Kesiapsiagaan Calon", 89], ["Kejayaan Simulasi", 91], ["Ramalan Pengekalan", 95]]
    },

    steps: [
      { title: "Muat Naik Profil & Resume", desc: "Urai sejarah akademik, projek, dan pengalaman kerja serta-merta ke dalam format standard." },
      { title: "Sasarkan Peranan Berkaitan", desc: "Semak imbas latihan industri dan jawatan peringkat permulaan yang selaras dengan kemahiran anda." },
      { title: "Lengkapkan Simulasi", desc: "Ambil penilaian khusus peranan untuk mengesahkan keupayaan praktikal sebelum memohon." },
      { title: "Hantar Portfolio Disahkan", desc: "Berikan pengurus pengambilan skor kesiapsiagaan komprehensif yang disokong data." }
    ],

    features: [
      { icon: "01", title: "Pengoptimuman Resume", desc: "Tukar projek kursus dan penglibatan kampus kepada pencapaian profesional yang berorientasikan hasil." },
      { icon: "02", title: "Padanan Sasaran", desc: "Tapis peluang mengikut kecekapan teknikal yang tepat dan pertindihan kemahiran yang disahkan." },
      { icon: "03", title: "Simulasi Kesiapsiagaan", desc: "Demonstrasikan kesiapsiagaan tempat kerja melalui penilaian profesional berstruktur." },
      { icon: "04", title: "Papan Pemuka Profil Bersatu", desc: "Kekalkan rekod tunggal yang boleh dipercayai untuk kelayakan akademik dan praktikal anda." }
    ]
  }
};

function AnimatedScoreRing({ target = 88, size = 120 }) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const duration = 1200;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [target]);

  const radius = size / 2 - 10;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size / 2} cy={size / 2} r={radius} stroke="#e2e8f0" strokeWidth={7} fill="none" />
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        stroke="#2563eb" strokeWidth={7} fill="none"
        strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
        style={{ transition: "stroke-dashoffset 0.1s linear" }}
      />
      <text
        x="50%" y="50%" textAnchor="middle" dominantBaseline="central"
        style={{ transform: `rotate(90deg) translate(0px, -${size}px)`, transformOrigin: `${size / 2}px ${size / 2}px`, fontSize: 26, fontWeight: 800, fill: "#17324d", fontFamily: "'Inter', 'Segoe UI', sans-serif" }}
      >
        {value}
      </text>
    </svg>
  );
}

function HomeIcon({ kind, size = 22 }) {
  const paths = {
    upload: <><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></>,
    target: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1" /><path d="m16 8 4-4" /></>,
    ai: <><rect x="5" y="5" width="14" height="14" rx="2" /><path d="M9 10h6M9 14h6M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
    rocket: <><path d="M14 4c2.4-1.6 4.5-1.5 6-1-0.1 1.5.1 3.6-1.5 6L13 14l-4-4 5-6Z" /><path d="m9 10-4 1-2 4 5-1M14 15l-1 4 4 2-1-5M8 16l-3 3" /><circle cx="16" cy="7" r="1" /></>,
    briefcase: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" /></>,
    people: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.6v1" /></>,
    chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /><path d="M16 6h4v4" /></>,
  };
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths[kind] || paths.ai}
    </svg>
  );
}

function Homepage({ onLoginClick, onRegisterClick, onEmployerClick, onStudentFeatureClick }) {
  const [lang, setLang] = useState("EN");
  const [livePartners, setLivePartners] = useState([]);
  const scrollToSection = (sectionId) => document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
  const openStudentFeature = (page) => onStudentFeatureClick?.(page);

  // Automatically fetch live approved industry partners from FastAPI backend
  useEffect(() => {
    fetch("http://localhost:8000/auth/industry/approved-partners")
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to fetch approved partners (${res.status})`);
        }
        return res.json();
      })
      .then((data) => {
        if (Array.isArray(data)) {
          setLivePartners(data);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch approved industry partners:", err);
      });
  }, []);

  const t = translations[lang];
  const content = t.student;

  const handleLogoClick = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="homepage-page" style={styles.page}>
      <style>{`
        button:hover { opacity: 0.92; }
        .step-card:hover, .feature-card:hover, .partner-card:hover {
          border-color: #bfdbfe !important;
          box-shadow: 0 14px 32px rgba(15, 23, 42, 0.09) !important;
        }
        .step-card, .feature-card {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .step-card:hover, .feature-card:hover {
          transform: translateY(-4px);
        }
        .step-card:nth-child(1), .feature-card:nth-child(1),
        .step-card:nth-child(2), .feature-card:nth-child(2),
        .step-card:nth-child(3), .feature-card:nth-child(3),
        .step-card:nth-child(4), .feature-card:nth-child(4),
        .step-card-0, .feature-card-0,
        .step-card-1, .feature-card-1,
        .step-card-2, .feature-card-2,
        .step-card-3, .feature-card-3 {
          background: #ffffff !important;
          border-top: 3px solid #3b82f6;
        }
        .feature-card .feature-icon { background: #eff6ff !important; color: #2563eb; }
        .homepage-nav-link:hover { color: #204d78 !important; border-bottom-color: #204d78 !important; }
        .homepage-nav-link[aria-current="page"] { color: #173a60 !important; border-bottom-color: #204d78 !important; }
        @keyframes partnerMarquee {
          from { transform: translateX(0); }
          to { transform: translateX(calc(-50% - 10px)); }
        }
        .partner-grid:hover .partner-track {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after { scroll-behavior: auto !important; transition-duration: 0.01ms !important; }
        }
        @media (max-width: 1024px) {
          .feature-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
        }
        @media (max-width: 1150px) {
          .homepage-nav { flex-wrap: wrap; }
          .homepage-nav-links { order: 3; flex: 0 0 100% !important; justify-content: flex-start !important; overflow-x: auto; }
          .homepage-nav-right { margin-left: auto; }
          .homepage-why-band { grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr) !important; }
          .homepage-why-points { grid-column: 1 / -1; border-left: 0 !important; border-top: 1px solid #d6dde4; }
        }
        @media (max-width: 720px) {
          .homepage-hero {
            grid-template-columns: 1fr !important;
            gap: 34px !important;
            padding: 54px 24px !important;
          }
          .homepage-headline { font-size: 42px !important; letter-spacing: -1.4px !important; }
          .homepage-nav {
            padding: 10px 18px !important;
            flex-wrap: wrap;
            gap: 8px;
          }
          .homepage-nav-links { order: 3; width: 100%; justify-content: flex-start !important; flex-wrap: wrap; overflow-x: visible; }
          .homepage-nav-links button { flex: 0 0 auto; }
          .homepage-nav-right {
            flex: 0 0 100% !important;
            width: 100%;
            min-width: 0;
            flex-shrink: 1;
            justify-content: space-between;
            flex-wrap: wrap;
          }
          .homepage-nav > button { max-width: 210px; min-width: 0; }
          .homepage-brand-copy > span:last-child { max-width: 150px !important; }
          .homepage-nav-links button { padding: 8px 6px !important; font-size: 10px !important; }
          .homepage-why-band { padding: 20px 24px !important; }
          .homepage-why-points { grid-column: 1 / -1; border-left: 0 !important; border-top: 1px solid #d6dde4; }
          .homepage-section { padding: 56px 24px !important; }
          .homepage-cta-container { padding: 32px 24px !important; }
          .homepage-feature-grid { grid-template-columns: 1fr !important; }
          .homepage-featured-card { min-height: 180px !important; }
          .homepage-final-cta { grid-template-columns: 1fr !important; justify-items: center; text-align: center !important; }
          .homepage-final-cta button { justify-self: center; }
        }
        @media (max-width: 480px) {
          .steps-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
          .feature-grid { grid-template-columns: 1fr !important; }
          .homepage-nav-right { justify-content: flex-start; }
          .homepage-language-icon { display: none; }
          .homepage-nav-right { gap: 6px; }
          .homepage-headline { font-size: 34px !important; }
          .homepage-final-cta { padding: 28px 18px !important; }
          .homepage-why-band { grid-template-columns: 1fr !important; }
          .homepage-why-illustration { min-height: 110px !important; border-right: 0 !important; border-bottom: 1px solid #d6dde4; }
          .homepage-why-copy { padding: 8px 0 !important; }
          .homepage-why-points { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }
          .homepage-why-point { padding: 8px 5px !important; }
          .homepage-why-point-icon { width: 30px !important; height: 30px !important; }
          .homepage-feature-copy { max-width: 72% !important; }
          .homepage-resume-illustration { right: 4% !important; width: 84px !important; height: 118px !important; }
        }
      `}</style>

      <nav className="homepage-nav" style={styles.nav}>
        <button style={styles.logoButton} onClick={handleLogoClick} title="AI-CROS Home">
          <img src="/ai-cros-logo.png" alt="AI-CROS Logo" style={styles.logoImg} />
          <img src="/umpsa-logo.png" alt="UMPSA" style={{ ...styles.logoImg, width: 38, height: 38 }} />
          <span className="homepage-brand-copy" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
            <span style={styles.logoText}>AI-CROS</span>
            <SystemDescriptor color="#64748b" maxWidth={180} />
          </span>
        </button>

        <div className="homepage-nav-links" style={styles.navLinks} aria-label="Main navigation">
          <button type="button" className="homepage-nav-link" style={{ ...styles.navLink, borderBottomColor: "#204d78", color: "#173a60" }} aria-current="page" onClick={() => scrollToSection("home")}>{t.home}</button>
          <button type="button" className="homepage-nav-link" style={styles.navLink} onClick={() => openStudentFeature("resumeBuilder")}>{t.resumeBuilderNav}</button>
          <button type="button" className="homepage-nav-link" style={styles.navLink} onClick={() => openStudentFeature("resume")}>{t.evaluationNav}</button>
          <button type="button" className="homepage-nav-link" style={styles.navLink} onClick={() => openStudentFeature("resumeOptimization")}>{t.optimizationNav}</button>
          <button type="button" className="homepage-nav-link" style={styles.navLink} onClick={() => openStudentFeature("resumeInsights")}>{t.insightsNav}</button>
        </div>

        <div className="homepage-nav-right" style={styles.navRight}>
          <button 
            style={styles.employerNavBtn} 
            onClick={onEmployerClick}
          >
            {t.forEmployers}
          </button>
          
          <div style={styles.navActions}>
            <button style={styles.navLoginBtn} onClick={() => onLoginClick("student")}>{t.signIn}</button>
            <button style={styles.navRegisterBtn} onClick={() => onRegisterClick("student")}>{t.getStarted}</button>
          </div>

          <label style={styles.languageControl} title="Choose language">
            <span className="homepage-language-icon" aria-hidden="true" style={styles.languageIcon}>文A</span>
            <select aria-label="Choose language" style={styles.langSelect} value={lang} onChange={(e) => setLang(e.target.value)}>
              <option value="EN">English</option>
              <option value="MS">Bahasa Melayu</option>
            </select>
          </label>
        </div>
      </nav>

      <div id="home" style={styles.heroWrapper}>
        <header className="homepage-hero" style={styles.hero}>
          <div style={styles.heroLeft}>
            <p style={styles.eyebrow}>{content.eyebrow}</p>
            <h1 className="homepage-headline" style={styles.headline}>
              {content.headlineText}<span style={styles.headlineAccent}>{content.headlineAccent}</span>
            </h1>
            <p style={styles.subtext}>
              {content.subtext}
            </p>
            <div style={styles.heroCtaRow}>
              <button style={styles.ctaPrimary} onClick={() => scrollToSection("how-it-works")}>{content.primaryCta} →</button>
              <button style={styles.ctaSecondary} onClick={onEmployerClick}>{t.institutionalLogin}</button>
            </div>
          </div>

          <div style={styles.heroRight}>
            <div style={styles.scoreCard}>
              <p style={styles.scoreCardLabel}>{content.cardLabel}</p>
              <div style={styles.scoreOverview}>
                <div>
                  <p style={styles.scoreNumber}>82 <span style={{ fontSize: 15, fontWeight: 650 }}>/ 100</span></p>
                  <p style={styles.scoreNumberLabel}>{lang === "EN" ? "Readiness Score" : "Skor Kesediaan"}</p>
                  <p style={styles.scoreNote}>{lang === "EN" ? "You’re on the right track!" : "Anda berada di landasan yang betul!"}</p>
                </div>
                <div style={styles.scoreRingWrap}>
                  <AnimatedScoreRing target={82} size={86} />
                </div>
              </div>
              {content.metrics.map(([label, val]) => (
                <div key={label} style={styles.scoreBreakdownRow}>
                  <span>{label}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span aria-hidden="true" style={{ display: "inline-block", width: 60, height: 5, borderRadius: 9, background: "#e5eaf0" }}>
                      <span style={{ display: "block", width: `${val}%`, height: "100%", borderRadius: 9, background: "#285884" }} />
                    </span>
                    <span style={styles.scoreBreakdownVal}>{val}%</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </header>
      </div>

      <section id="why-ai-cros" className="homepage-why-band" style={styles.whyBand}>
        <div className="homepage-why-illustration" style={styles.whyIllustration} role="img" aria-label="Illustration of a study desk with a laptop">
          <svg width="100%" height="142" viewBox="0 0 260 150" fill="none" aria-hidden="true">
            <path d="M0 128h260v22H0z" fill="#d3d9dc" />
            <path d="M35 128h150l-9-8H45z" fill="#aebbc4" />
            <path d="M67 50h99a6 6 0 0 1 6 6v60H61V56a6 6 0 0 1 6-6Z" fill="#274d70" />
            <path d="M68 57h96v51H68z" fill="#dce8ee" />
            <path d="m53 116 125 0 13 10H43z" fill="#768a98" />
            <path d="M20 111c3-22 8-36 17-44 10 11 13 24 10 44Z" fill="#63927f" />
            <path d="M15 111c-4-19-2-31 6-39 9 12 11 25 8 39ZM40 111c3-18 10-30 20-35 2 13-2 25-11 35Z" fill="#83a98e" />
            <path d="M22 112h31l-4 18H26z" fill="#b77955" />
            <path d="M198 119h39v9h-39zM202 116h30v3h-30z" fill="#e1e6e8" />
            <path d="M205 102h25v14h-25z" fill="#f3f5f5" />
          </svg>
        </div>
        <div className="homepage-why-copy" style={styles.whyCopy}>
          <p style={{ ...styles.sectionEyebrow, textAlign: "left", marginBottom: 7 }}>{t.whyEyebrow}</p>
          <h2 style={styles.whyTitle}>{t.whyTitle}</h2>
          <p style={styles.whyDescription}>{t.whyCopy}</p>
        </div>
        <div className="homepage-why-points" style={styles.whyPoints}>
          {t.whyPoints.map((point, index) => {
            const icons = ["briefcase", "people", "chart"];
            const descriptions = lang === "EN"
              ? ["Build confidence at every career stage.", "Showcase skills gained through real projects.", "Discover roles and opportunities that fit."]
              : ["Bina keyakinan pada setiap peringkat kerjaya.", "Tonjolkan kemahiran daripada projek sebenar.", "Temui peranan dan peluang yang sesuai."];
            return (
              <div key={point} className="homepage-why-point" style={styles.whyPoint}>
                <span className="homepage-why-point-icon" style={styles.whyPointIcon}><HomeIcon kind={icons[index]} size={18} /></span>
                <p style={styles.whyPointTitle}>{point}</p>
                <p style={styles.whyPointDesc}>{descriptions[index]}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="how-it-works" className="homepage-section" style={styles.sectionAlt}>
        <p style={styles.sectionEyebrow}>{t.workflowEyebrow}</p>
        <h2 style={styles.sectionTitle}>{t.workflowTitle}</h2>
        <div className="steps-grid" style={styles.stepsGrid}>
          {t.steps.map((step, index) => (
            <article key={step.title} className={`step-card step-card-${index}`} style={{ ...styles.stepCard, position: "relative", textAlign: "center" }}>
              <span style={{ ...styles.stepNum, position: "absolute", top: 9, left: 10, zIndex: 1, display: "grid", placeItems: "center", width: 24, height: 24, margin: 0, padding: 0, borderRadius: "50%", color: "#fff", background: "#204d78" }}>{index + 1}</span>
              <span style={styles.stepIcon}><HomeIcon kind={["upload", "target", "ai", "rocket"][index]} size={24} /></span>
              <h3 style={styles.stepTitle}>{step.title}</h3>
              <p style={styles.stepDesc}>{step.desc}</p>
              {index < t.steps.length - 1 && <span aria-hidden="true" style={styles.stepArrow}>›</span>}
            </article>
          ))}
        </div>
      </section>

      <section id="capabilities" className="homepage-section" style={styles.section}>
        <p style={styles.sectionEyebrow}>{t.capabilitiesEyebrow}</p>
        <h2 style={styles.sectionTitle}>{t.capabilitiesTitle}</h2>
        <div className="feature-grid homepage-feature-grid" style={styles.featureGrid}>
          <article className="homepage-featured-card" style={styles.featuredFeature}>
            <div className="homepage-feature-copy" style={styles.featuredCopy}>
              <span style={styles.featuredBadge}><HomeIcon kind="ai" size={13} /> {lang === "EN" ? "AI POWERED" : "DIPACU AI"}</span>
              <h3 style={styles.featuredTitle}>{t.optimizationFeatureTitle}</h3>
              <p style={styles.featuredDesc}>{t.optimizationFeatureDesc}</p>
              <button type="button" style={styles.featuredAction} onClick={() => openStudentFeature("resumeOptimization")}>
                {t.optimizationFeatureCta} →
              </button>
            </div>
            <div className="homepage-resume-illustration" style={styles.resumeIllustration} aria-hidden="true">
              <div style={{ width: "48%", height: 7, marginBottom: 12, borderRadius: 4, background: "#9db4c9" }} />
              <div style={{ ...styles.resumeLine, width: "88%" }} />
              <div style={{ ...styles.resumeLine, width: "70%" }} />
              <div style={{ ...styles.resumeLine, width: "92%", marginTop: 16 }} />
              <div style={{ ...styles.resumeLine, width: "76%" }} />
              <div style={{ ...styles.resumeLine, width: "83%" }} />
              <div style={{ ...styles.resumeLine, width: "56%", marginTop: 15 }} />
              <span style={styles.resumeCheck}>✓</span>
            </div>
          </article>
          <div style={styles.featureStack}>
            {t.features.slice(1).map((feature, index) => (
              <article key={feature.title} className="secondary-feature-card" style={styles.secondaryFeature}>
                <span style={styles.secondaryIcon}><HomeIcon kind={["target", "ai", "chart"][index]} size={23} /></span>
                <span>
                  <h3 style={styles.secondaryTitle}>{feature.title}</h3>
                  <p style={styles.secondaryDesc}>{feature.desc}</p>
                </span>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Fully Dynamic Live Industry Partners Grid */}
      <section id="industry-partners" style={styles.partnersSection}>
        <p style={styles.sectionEyebrow}>{lang === "EN" ? "Our Network" : "Rangkaian Kami"}</p>
        <h2 style={styles.sectionTitle}>{t.partnersTitle}</h2>
        <div style={styles.partnerGrid}>
          {livePartners.length > 0 ? (
            <div className="partner-track" style={styles.partnerTrack}>
              {livePartners.map((partner, idx) => (
                <div key={`partner-${idx}`} className="partner-card" style={styles.partnerCard}>
                  {partner.logo ? (
                    <img src={partner.logo} alt={partner.name} style={styles.partnerLogoImg} />
                  ) : (
                    <div style={styles.partnerInitialFallback}>
                      {partner.name ? partner.name.charAt(0).toUpperCase() : "C"}
                    </div>
                  )}
                  <p style={styles.partnerName}>{partner.name}</p>
                  <p style={styles.partnerRole}>{partner.role}</p>
                </div>
              ))}
              <div aria-hidden="true" style={styles.partnerCopy}>
                {livePartners.map((partner, idx) => (
                  <div key={`partner-copy-${idx}`} className="partner-card" style={styles.partnerCard}>
                    {partner.logo ? (
                      <img src={partner.logo} alt="" style={styles.partnerLogoImg} />
                    ) : (
                      <div style={styles.partnerInitialFallback}>
                        {partner.name ? partner.name.charAt(0).toUpperCase() : "C"}
                      </div>
                    )}
                    <p style={styles.partnerName}>{partner.name}</p>
                    <p style={styles.partnerRole}>{partner.role}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p style={styles.emptyPartnersText}>{t.noPartnersText}</p>
          )}
        </div>
      </section>

      <div className="homepage-cta-container" style={styles.finalCtaContainer}>
        <div className="homepage-final-cta" style={{ ...styles.finalCta, display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", gap: 20, textAlign: "left", paddingLeft: 26, paddingRight: 26 }}>
          <div>
            <p style={styles.finalCtaTitle}>{t.finalTitle}</p>
            <p style={{ ...styles.finalCtaSub, margin: "5px 0 0", maxWidth: 520 }}>{t.finalSub}</p>
          </div>
          <button style={styles.finalCtaBtn} onClick={() => onRegisterClick("student")}>{t.finalBtn} →</button>
        </div>
      </div>

      <footer style={styles.footer}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 7, marginRight: 12, color: "#173a60", fontWeight: 800 }}>
          <img src="/ai-cros-logo.png" alt="" width="24" height="24" style={{ objectFit: "contain" }} />
          AI-CROS
        </span>
        <span>{t.footerText}</span>
        <span>·</span>
        <button 
          style={styles.adminFooterLink} 
          onClick={() => onLoginClick("admin")}
        >
          {t.adminAccessText}
        </button>
      </footer>
    </div>
  );
}

export default Homepage;