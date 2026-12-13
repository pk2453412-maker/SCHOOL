import { CheckCircle2 } from "lucide-react";
import type { WebsiteSectionRenderProps } from "../../types";
import { ResponsiveImage } from "../common/ResponsiveImage";
import { WebsiteButton } from "../common/WebsiteButton";
import { WebsiteContainer } from "../common/WebsiteContainer";

export interface HeroSplitImageProps {
  eyebrow?: string;
  heading: string;
  description?: string;
  highlights?: string[];
  imageAssetId?: string;
  imageAlt?: string;
  imagePosition?: "right" | "left";
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  primaryButton?: { label: string; href: string };
  secondaryButton?: { label: string; href: string };
}

export function HeroSplitImage({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<HeroSplitImageProps>) {
  const primaryLabel = config.primaryButton?.label ?? config.primaryLabel ?? "Learn more";
  const primaryHref = config.primaryButton?.href ?? config.primaryHref ?? "/about";
  const secondaryLabel = config.secondaryButton?.label ?? config.secondaryLabel;
  const secondaryHref = config.secondaryButton?.href ?? config.secondaryHref;
  const imageFirst = config.imagePosition === "left";

  const copyColumn = (
    <div style={{ display: "grid", gap: "1rem", alignContent: "center" }}>
      {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
      <h1>{config.heading}</h1>
      {config.description ? (
        <p style={{ margin: 0, fontSize: "1.0625rem", maxWidth: "54ch" }}>{config.description}</p>
      ) : null}
      {config.highlights && config.highlights.length > 0 ? (
        <ul style={{ listStyle: "none", margin: "0.25rem 0", padding: 0, display: "grid", gap: "0.5rem" }}>
          {config.highlights.map((item) => (
            <li key={item} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.95rem" }}>
              <CheckCircle2 aria-hidden="true" size={18} style={{ color: "var(--website-primary, #172554)", flexShrink: 0 }} />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", paddingTop: "0.5rem" }}>
        <WebsiteButton href={primaryHref} label={primaryLabel} variant="primary" />
        {secondaryLabel && secondaryHref ? (
          <WebsiteButton href={secondaryHref} label={secondaryLabel} variant="secondary" />
        ) : null}
      </div>
    </div>
  );

  const imageColumn = (
    <div>
      <ResponsiveImage
        media={media}
        assetId={config.imageAssetId}
        alt={config.imageAlt || `${school.schoolName} campus overview`}
        fallbackTitle={`${school.schoolName} Campus`}
        variant="hero"
        aspectRatio="4 / 3"
        priority
      />
    </div>
  );

  return (
    <section className="ws-hero ws-hero-split" data-component="hero.split-image">
      <WebsiteContainer width="wide">
        <div className="ws-hero-split-grid">
          {imageFirst ? (
            <>
              {imageColumn}
              {copyColumn}
            </>
          ) : (
            <>
              {copyColumn}
              {imageColumn}
            </>
          )}
        </div>
      </WebsiteContainer>
    </section>
  );
}
