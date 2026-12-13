import type { WebsiteSectionRenderProps } from "../../types";
import { WebsiteButton } from "../common/WebsiteButton";
import { WebsiteSection } from "../common/WebsiteSection";

export interface AdmissionCtaProps {
  eyebrow?: string;
  heading: string;
  body?: string;
  description?: string;
  steps?: string[];
  label?: string;
  href?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}

export function AdmissionCtaSection({ config, style }: WebsiteSectionRenderProps<AdmissionCtaProps>) {
  const effectiveStyle = {
    ...style,
    background: style.background === "transparent" ? "primary" : style.background,
  };
  const body = config.body || config.description || "Discover admissions dates, eligibility, and campus visits.";

  return (
    <WebsiteSection style={effectiveStyle}>
      <div style={{ display: "grid", gap: "1.25rem", justifyItems: style.alignment === "center" ? "center" : "start" }}>
        {config.eyebrow ? (
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              opacity: 0.9,
            }}
          >
            {config.eyebrow}
          </span>
        ) : null}
        <h2 className="ws-section-heading" style={{ margin: 0 }}>{config.heading}</h2>
        <p style={{ margin: 0, maxWidth: "62ch", fontSize: "1.0625rem", opacity: 0.92 }}>{body}</p>
        {config.steps && config.steps.length > 0 ? (
          <ol style={{ margin: 0, paddingLeft: "1.25rem", display: "grid", gap: "0.4rem", textAlign: "left" }}>
            {config.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        ) : null}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", paddingTop: "0.35rem" }}>
          <WebsiteButton
            href={config.href || "/admissions"}
            label={config.label || "View Admissions Info"}
            variant="secondary"
          />
          {config.secondaryLabel && config.secondaryHref ? (
            <WebsiteButton
              href={config.secondaryHref}
              label={config.secondaryLabel}
              variant="secondary"
            />
          ) : null}
        </div>
      </div>
    </WebsiteSection>
  );
}
