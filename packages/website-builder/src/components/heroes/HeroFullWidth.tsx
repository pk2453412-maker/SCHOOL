import { resolveWebsiteMediaAsset } from "../../media/media-resolver";
import type { WebsiteSectionRenderProps } from "../../types";
import { WebsiteButton } from "../common/WebsiteButton";
import { WebsiteContainer } from "../common/WebsiteContainer";

export interface HeroFullWidthProps {
  eyebrow?: string;
  heading: string;
  description?: string;
  imageAssetId?: string;
  imageAlt?: string;
  overlayStrength?: "light" | "medium" | "dark";
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  primaryButton?: { label: string; href: string };
  secondaryButton?: { label: string; href: string };
}

export function HeroFullWidth({ config, media, school }: WebsiteSectionRenderProps<HeroFullWidthProps>) {
  const image = resolveWebsiteMediaAsset(media, config.imageAssetId, {
    variant: "hero",
    fallbackAlt: config.imageAlt || `${school.schoolName} campus`,
  });
  const primaryLabel = config.primaryButton?.label ?? config.primaryLabel ?? "Explore Admissions";
  const primaryHref = config.primaryButton?.href ?? config.primaryHref ?? "/admissions";
  const secondaryLabel = config.secondaryButton?.label ?? config.secondaryLabel;
  const secondaryHref = config.secondaryButton?.href ?? config.secondaryHref;

  const scrimOpacity =
    config.overlayStrength === "light"
      ? "rgba(15, 23, 42, 0.58)"
      : config.overlayStrength === "dark"
        ? "rgba(15, 23, 42, 0.88)"
        : "rgba(15, 23, 42, 0.74)";

  return (
    <section className="ws-hero ws-hero-fullwidth" data-component="hero.full-width">
      {image ? (
        <img
          src={image.url}
          alt={config.imageAlt || image.alt}
          width={image.width ?? 1600}
          height={image.height ?? 900}
          loading="eager"
          decoding="sync"
          fetchPriority="high"
          className="ws-hero-fullwidth-bg"
        />
      ) : null}
      <div
        className="ws-hero-fullwidth-scrim"
        aria-hidden="true"
        style={{
          background: image
            ? `linear-gradient(95deg, ${scrimOpacity} 0%, rgba(15, 23, 42, 0.42) 100%)`
            : `linear-gradient(135deg, var(--website-primary, #172554) 0%, color-mix(in srgb, var(--website-primary, #172554) 72%, #0F172A) 100%)`,
        }}
      />
      <WebsiteContainer width="wide">
        <div className="ws-hero-fullwidth-content">
          {config.eyebrow ? (
            <p
              style={{
                margin: "0 0 0.75rem",
                fontSize: "0.8125rem",
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "var(--website-accent, #d4a72c)",
              }}
            >
              {config.eyebrow}
            </p>
          ) : null}
          <h1>{config.heading}</h1>
          {config.description ? (
            <p style={{ margin: "0 0 1.75rem", fontSize: "1.125rem", color: "rgba(255,255,255,0.92)", maxWidth: "56ch" }}>
              {config.description}
            </p>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.85rem" }}>
            <WebsiteButton href={primaryHref} label={primaryLabel} variant="primary" />
            {secondaryLabel && secondaryHref ? (
              <WebsiteButton href={secondaryHref} label={secondaryLabel} variant="secondary" />
            ) : null}
          </div>
        </div>
      </WebsiteContainer>
    </section>
  );
}
