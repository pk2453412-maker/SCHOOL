import { Check } from "lucide-react";
import type { WebsiteSectionRenderProps } from "../../types";
import { ResponsiveImage } from "../common/ResponsiveImage";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteButton } from "../common/WebsiteButton";
import { WebsiteSection } from "../common/WebsiteSection";

export interface AboutSectionProps {
  eyebrow?: string;
  heading: string;
  body?: string;
  description?: string;
  highlights?: string[];
  imageAssetId?: string;
  imageAlt?: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export function AboutSection({ config, style, media, school }: WebsiteSectionRenderProps<AboutSectionProps>) {
  const body = config.body || config.description || "";
  const hasImage = Boolean(config.imageAssetId || (config.highlights && config.highlights.length > 0));

  return (
    <WebsiteSection style={style}>
      <div className={hasImage ? "ws-hero-split-grid" : undefined}>
        <div>
          <SectionHeading eyebrow={config.eyebrow || "About our school"} heading={config.heading} />
          {body ? (
            <p style={{ margin: "0 0 1.25rem", maxWidth: "66ch" }}>{body}</p>
          ) : null}
          {config.highlights && config.highlights.length > 0 ? (
            <ul style={{ listStyle: "none", margin: "0 0 1.5rem", padding: 0, display: "grid", gap: "0.55rem" }}>
              {config.highlights.map((item) => (
                <li key={item} style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                  <Check aria-hidden="true" size={18} style={{ color: "var(--website-primary, #172554)", flexShrink: 0 }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {config.ctaLabel && config.ctaHref ? (
            <WebsiteButton href={config.ctaHref} label={config.ctaLabel} variant="secondary" />
          ) : null}
        </div>
        {hasImage ? (
          <ResponsiveImage
            media={media}
            assetId={config.imageAssetId}
            alt={config.imageAlt || `${school.schoolName} campus life`}
            fallbackTitle={`${school.schoolName} Story`}
            variant="medium"
            aspectRatio="4 / 3"
          />
        ) : null}
      </div>
    </WebsiteSection>
  );
}
