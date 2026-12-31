function SystemDescriptor({ color = "#64748b", align = "left", maxWidth = 280 }) {
  return (
    <span
      style={{
        display: "block",
        maxWidth,
        color,
        fontSize: 9,
        fontWeight: 500,
        lineHeight: 1.35,
        textAlign: align,
      }}
    >
      AI-Powered Career Readiness and Resume Optimization System
    </span>
  );
}

export default SystemDescriptor;
