import type { WebsiteSectionRenderProps } from "../../types";
import { WebsiteButton } from "../common/WebsiteButton";
import { WebsiteContainer } from "../common/WebsiteContainer";

export interface HeroMinimalProps {
  eyebrow?: string;
  heading: string;
  description?: string;
  establishedLabel?: string;
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}

export function HeroMinimal({ config, school }: WebsiteSectionRenderProps<HeroMinimalProps>) {
  return (
    <section className="ws-hero ws-hero-minimal" data-component="hero.minimal">
      <WebsiteContainer width="standard">
        <div style={{ maxWidth: "780px", display: "grid", gap: "1.15rem" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
            {config.eyebrow ? <span className="ws-eyebrow" style={{ margin: 0 }}>{config.eyebrow}</span> : null}
            {config.establishedLabel ? (
              <span
                style={{
                  fontSize: "0.8125rem",
                  color: "var(--website-muted, #64748b)",
                  borderLeft: "1px solid var(--website-border, #cbd5e1)",
                  paddingLeft: "0.75rem",
                }}
              >
                {config.establishedLabel}
              </span>
            ) : null}
          </div>
          <h1>{config.heading}</h1>
          {config.description ? (
            <p style={{ margin: 0, fontSize: "1.125rem", color: "var(--website-muted, #64748b)", maxWidth: "60ch" }}>
              {config.description}
            </p>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.85rem", paddingTop: "0.35rem" }}>
            <WebsiteButton
              href={config.primaryHref || "/academics"}
              label={config.primaryLabel || `Explore ${school.schoolName}`}
              variant="primary"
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
      </WebsiteContainer>
    </section>
  );
}
