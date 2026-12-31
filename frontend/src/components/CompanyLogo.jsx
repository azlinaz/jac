import { useState } from "react";

function getValidLogoUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function getInitials(name) {
  return (name || "Company")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function CompanyLogo({ name, logoUrl, className = "" }) {
  const [failedSrc, setFailedSrc] = useState("");
  const src = getValidLogoUrl(logoUrl);

  if (src && failedSrc !== src) {
    return (
      <span className={className}>
        <img src={src} alt={`${name || "Company"} logo`} onError={() => setFailedSrc(src)} />
      </span>
    );
  }

  return (
    <span className={`${className} company-logo-fallback`} role="img" aria-label={`${name || "Company"} logo`}>
      {getInitials(name)}
    </span>
  );
}

export default CompanyLogo;
