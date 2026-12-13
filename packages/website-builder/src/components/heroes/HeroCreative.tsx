import { Sparkles } from "lucide-react";
import type { WebsiteSectionRenderProps } from "../../types";
import { ResponsiveImage } from "../common/ResponsiveImage";
import { WebsiteButton } from "../common/WebsiteButton";
import { WebsiteContainer } from "../common/WebsiteContainer";

export interface HeroCreativeProps {
  eyebrow?: string;
  heading: string;
  description?: string;
  badges?: string[];
  imageAssetId?: string;
  imageAlt?: string;
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}

export function HeroCreative({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<HeroCreativeProps>) {
  const badges = config.badges ?? ["Play-Based Discovery", "Caring Educators", "Safe Campus"];
  return (
    <section className="ws-hero ws-hero-creative" data-component="hero.creative">
      <WebsiteContainer width="wide">
        <div className="ws-hero-split-grid">
          <div style={{ display: "grid", gap: "1rem", alignContent: "center" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                justifySelf: "start",
                padding: "0.35rem 0.9rem",
                borderRadius: "9999px",
                backgroundColor: "var(--website-accent, #f59e0b)",
                color: "var(--website-accent-fg, #0f172a)",
                fontSize: "0.8125rem",
                fontWeight: 700,
              }}
            >
              <Sparkles aria-hidden="true" size={15} />
              {config.eyebrow || `Joyful Early Years at ${school.schoolName}`}
            </span>
            <h1>{config.heading}</h1>
            {config.description ? (
              <p style={{ margin: 0, fontSize: "1.0625rem", maxWidth: "52ch" }}>{config.description}</p>
            ) : null}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              {badges.map((badge) => (
                <span
                  key={badge}
                  style={{
                    fontSize: "0.8125rem",
                    fontWeight: 600,
                    padding: "0.3rem 0.75rem",
                    borderRadius: "9999px",
                    backgroundColor: "var(--website-background, #ffffff)",
                    border: "1px solid var(--website-border, #e9d5ff)",
                    color: "var(--website-primary, #7c3aed)",
                  }}
                >
                  {badge}
                </span>
              ))}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", paddingTop: "0.35rem" }}>
              <WebsiteButton
                href={config.primaryHref || "/admissions"}
                label={config.primaryLabel || "Book a Campus Visit"}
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
          <div
            style={{
              padding: "0.75rem",
              borderRadius: "1.5rem",
              backgroundColor: "var(--website-background, #ffffff)",
              border: "2px solid var(--website-accent, #f59e0b)",
            }}
          >
            <ResponsiveImage
              media={media}
              assetId={config.imageAssetId}
              alt={config.imageAlt || `${school.schoolName} early years learning`}
              fallbackTitle={`${school.schoolName} Early Learning`}
              variant="hero"
              aspectRatio="4 / 3"
              priority
            />
          </div>
        </div>
      </WebsiteContainer>
    </section>
  );
}
