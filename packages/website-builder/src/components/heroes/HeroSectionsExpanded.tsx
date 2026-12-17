"use client";

import { useState } from "react";
import type { z } from "zod";
import {
  heroCreativeConfigSchema,
  heroFullWidthConfigSchema,
  heroMinimalConfigSchema,
  heroSplitImageConfigSchema,
} from "../../schemas/components.schema";
import {
  bentoHeroConfigSchema,
  collageHeroConfigSchema,
  statsHeroConfigSchema,
  videoPosterHeroConfigSchema,
} from "../../schemas/expanded-components.schema";
import type { WebsiteSectionRenderProps } from "../../types";
import { sanitizeHref } from "../../utils/safety";
import {
  ContentCard,
  IconRenderer,
  ResponsiveImage,
  StatisticCard,
  WebsiteButton,
  WebsiteSection,
} from "../common";

type FullWidthCfg = z.infer<typeof heroFullWidthConfigSchema>;
type SplitCfg = z.infer<typeof heroSplitImageConfigSchema>;
type CreativeCfg = z.infer<typeof heroCreativeConfigSchema>;
type MinimalCfg = z.infer<typeof heroMinimalConfigSchema>;
type VideoCfg = z.infer<typeof videoPosterHeroConfigSchema>;
type BentoCfg = z.infer<typeof bentoHeroConfigSchema>;
type CollageCfg = z.infer<typeof collageHeroConfigSchema>;
type StatsHeroCfg = z.infer<typeof statsHeroConfigSchema>;

export function HeroSplitImageLeft({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<SplitCfg>) {
  return (
    <section className="ws-hero ws-hero-split" aria-label={config.heading}>
      <div className="ws-container ws-hero-split-grid">
        <ResponsiveImage
          media={media}
          assetId={config.imageAssetId}
          alt={config.imageAlt || `${school.schoolName} campus`}
          variant="large"
          aspectRatio="4 / 3"
          priority
          fallbackTitle={`${school.schoolName} campus`}
        />
        <div>
          {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
          <h1>{config.heading}</h1>
          {config.description ? (
            <p style={{ fontSize: "1.0625rem", color: "var(--website-muted)", marginBottom: "1.25rem" }}>
              {config.description}
            </p>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
            {config.primaryLabel && config.primaryHref ? (
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            ) : null}
            {config.secondaryLabel && config.secondaryHref ? (
              <WebsiteButton href={config.secondaryHref} label={config.secondaryLabel} variant="secondary" />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HeroInternationalPremium({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<SplitCfg>) {
  return (
    <section
      className="ws-hero"
      aria-label={config.heading}
      style={{
        backgroundColor: "var(--website-primary, #172554)",
        color: "var(--website-primary-fg, #ffffff)",
        paddingBlock: "4rem",
      }}
    >
      <div className="ws-container ws-hero-split-grid">
        <div>
          <span
            style={{
              display: "inline-block",
              padding: "0.25rem 0.75rem",
              borderRadius: "9999px",
              backgroundColor: "var(--website-accent, #d4a72c)",
              color: "var(--website-accent-fg, #0f172a)",
              fontSize: "0.75rem",
              fontWeight: 700,
              marginBottom: "1rem",
            }}
          >
            {config.eyebrow || school.schoolName}
          </span>
          <h1 style={{ color: "#ffffff", fontSize: "clamp(1.7rem, 4.5cqi, 3.25rem)", marginBottom: "1rem" }}>
            {config.heading}
          </h1>
          {config.description ? (
            <p style={{ color: "rgba(255, 255, 255, 0.88)", fontSize: "1.0625rem", marginBottom: "1.25rem" }}>
              {config.description}
            </p>
          ) : null}
          {config.highlights && config.highlights.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem 1.25rem", marginBottom: "1.5rem", fontSize: "0.875rem", opacity: 0.92 }}>
              {config.highlights.map((h) => (
                <span key={h}>• {h}</span>
              ))}
            </div>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
            {config.primaryLabel && config.primaryHref ? (
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="secondary" />
            ) : null}
            {config.secondaryLabel && config.secondaryHref ? (
              <WebsiteButton href={config.secondaryHref} label={config.secondaryLabel} variant="primary" />
            ) : null}
          </div>
        </div>
        <ResponsiveImage
          media={media}
          assetId={config.imageAssetId}
          alt={config.imageAlt || `${school.schoolName} campus`}
          variant="large"
          aspectRatio="4 / 3"
          priority
        />
      </div>
    </section>
  );
}

export function HeroClassicAcademic({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<SplitCfg>) {
  return (
    <section
      className="ws-hero"
      aria-label={config.heading}
      style={{
        backgroundColor: "var(--website-surface, #f8fafc)",
        paddingBlock: "3.75rem",
      }}
    >
      <div className="ws-container" style={{ display: "grid", gap: "2.25rem" }}>
        <div style={{ textAlign: "center", maxWidth: "780px", marginInline: "auto" }}>
          <span className="ws-eyebrow">{config.eyebrow || school.schoolName}</span>
          <h1 style={{ fontSize: "clamp(1.65rem, 4.4cqi, 3.15rem)", marginBottom: "1rem" }}>{config.heading}</h1>
          {config.description ? (
            <p style={{ color: "var(--website-muted)", fontSize: "1.0625rem", marginBottom: "1.5rem" }}>
              {config.description}
            </p>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.75rem" }}>
            {config.primaryLabel && config.primaryHref ? (
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            ) : null}
            {config.secondaryLabel && config.secondaryHref ? (
              <WebsiteButton href={config.secondaryHref} label={config.secondaryLabel} variant="secondary" />
            ) : null}
          </div>
        </div>
        <ResponsiveImage
          media={media}
          assetId={config.imageAssetId}
          alt={config.imageAlt || `${school.schoolName} heritage building`}
          variant="hero"
          aspectRatio="21 / 9"
          priority
        />
      </div>
    </section>
  );
}

export function HeroVideoPoster({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<VideoCfg>) {
  const [videoActivated, setVideoActivated] = useState(false);
  const safeVideo = config.videoUrl ? sanitizeHref(config.videoUrl, "") : "";

  return (
    <section className="ws-hero ws-hero-split" aria-label={config.heading}>
      <div className="ws-container ws-hero-split-grid">
        <div>
          {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
          <h1>{config.heading}</h1>
          {config.description ? (
            <p style={{ color: "var(--website-muted)", marginBottom: "1.5rem" }}>{config.description}</p>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
            {config.primaryLabel && config.primaryHref ? (
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            ) : null}
            {safeVideo ? (
              <button
                type="button"
                className="ws-btn ws-btn-secondary"
                onClick={() => setVideoActivated((v) => !v)}
              >
                {videoActivated ? "Show Poster Preview" : "Load Campus Video Tour"}
              </button>
            ) : null}
          </div>
          {config.videoCaption ? (
            <p style={{ margin: "0.75rem 0 0", fontSize: "0.85rem", color: "var(--website-muted)" }}>
              {config.videoCaption}
            </p>
          ) : null}
        </div>
        <div>
          {videoActivated && safeVideo ? (
            <div style={{ borderRadius: "var(--website-radius, 0.75rem)", overflow: "hidden", backgroundColor: "#0f172a" }}>
              <video controls preload="metadata" style={{ width: "100%", display: "block" }}>
                <source src={safeVideo} />
              </video>
            </div>
          ) : (
            <ResponsiveImage
              media={media}
              assetId={config.posterAssetId}
              alt={config.posterAlt || `${school.schoolName} video poster`}
              variant="large"
              aspectRatio="16 / 9"
              priority
              fallbackTitle="Campus Video Poster (click to load when configured)"
            />
          )}
        </div>
      </div>
    </section>
  );
}

export function HeroBentoGrid({
  config,
  media,
  school,
  mode,
}: WebsiteSectionRenderProps<BentoCfg>) {
  const mainImageAlt = mode === "preview" && config.mainImageAssetId
    ? media[config.mainImageAssetId]?.alt || school.schoolName
    : school.schoolName;

  return (
    <section className="ws-hero ws-hero-split" aria-label={config.heading}>
      <div className="ws-container" style={{ display: "grid", gap: "1.5rem" }}>
        <div className="ws-hero-split-grid">
          <div className="ws-card" style={{ padding: "2rem" }}>
            {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
            <h1 style={{ fontSize: "clamp(1.55rem, 3.8cqi, 2.8rem)", marginBottom: "0.85rem" }}>{config.heading}</h1>
            {config.description ? (
              <p style={{ color: "var(--website-muted)", marginBottom: "1.25rem" }}>{config.description}</p>
            ) : null}
            {config.primaryLabel && config.primaryHref ? (
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            ) : null}
          </div>
          <div className="ws-grid ws-grid-2">
            <ResponsiveImage media={media} assetId={config.mainImageAssetId} alt={mainImageAlt} variant="medium" aspectRatio="1 / 1" priority />
            <ResponsiveImage media={media} assetId={config.secondaryImageAssetId} alt={`${school.schoolName} students & classrooms`} variant="medium" aspectRatio="1 / 1" />
          </div>
        </div>
        {config.tiles.length > 0 ? (
          <div className="ws-grid ws-grid-4">
            {config.tiles.map((tile) => (
              <ContentCard key={tile.label} style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <IconRenderer name={tile.icon} size={20} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>{tile.value}</div>
                  <div style={{ fontSize: "0.8125rem", color: "var(--website-muted)" }}>{tile.label}</div>
                </div>
              </ContentCard>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function HeroFullscreenBanner({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<FullWidthCfg>) {
  return (
    <section
      className="ws-hero ws-hero-fullwidth"
      style={{ minHeight: "clamp(380px, 56cqi, 640px)" }}
      aria-label={config.heading}
    >
      <ResponsiveImage
        media={media}
        assetId={config.imageAssetId}
        alt={config.imageAlt || school.schoolName}
        variant="hero"
        priority
        className="ws-hero-fullwidth-bg"
      />
      <div className="ws-hero-fullwidth-scrim" aria-hidden="true" />
      <div className="ws-container">
        <div className="ws-hero-fullwidth-content" style={{ maxWidth: "760px" }}>
          {config.eyebrow ? <span className="ws-eyebrow" style={{ color: "#ffffff" }}>{config.eyebrow}</span> : null}
          <h1>{config.heading}</h1>
          {config.description ? <p style={{ fontSize: "1.125rem", color: "rgba(255,255,255,0.92)" }}>{config.description}</p> : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1.5rem" }}>
            {config.primaryLabel && config.primaryHref ? (
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            ) : null}
            {config.secondaryLabel && config.secondaryHref ? (
              <WebsiteButton href={config.secondaryHref} label={config.secondaryLabel} variant="secondary" />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HeroAdmissionFocused({
  config,
  school,
}: WebsiteSectionRenderProps<SplitCfg>) {
  return (
    <section className="ws-hero ws-hero-split" aria-label={config.heading}>
      <div className="ws-container ws-hero-split-grid">
        <div>
          <span className="ws-eyebrow">{config.eyebrow || "Admissions Open"}</span>
          <h1>{config.heading}</h1>
          {config.description ? <p style={{ color: "var(--website-muted)" }}>{config.description}</p> : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1.25rem" }}>
            {config.primaryLabel && config.primaryHref ? (
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            ) : null}
            {config.secondaryLabel && config.secondaryHref ? (
              <WebsiteButton href={config.secondaryHref} label={config.secondaryLabel} variant="secondary" />
            ) : null}
          </div>
        </div>
        <ContentCard style={{ borderLeft: "4px solid var(--website-primary)", display: "grid", gap: "0.75rem" }}>
          <strong style={{ fontSize: "1.15rem" }}>Admissions Guidance Desk</strong>
          <p style={{ margin: 0, color: "var(--website-muted)", fontSize: "0.9375rem" }}>
            Official application forms are coordinated during published term windows via {school.schoolName}.
          </p>
          {config.highlights && config.highlights.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: "1.1rem", display: "grid", gap: "0.35rem" }}>
              {config.highlights.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          ) : null}
          {school.officeHours ? (
            <div style={{ fontSize: "0.85rem", color: "var(--website-muted)" }}>
              Visiting Hours: {school.officeHours}
            </div>
          ) : null}
        </ContentCard>
      </div>
    </section>
  );
}

export function HeroEditorialMagazine({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<SplitCfg>) {
  return (
    <WebsiteSection style={{ background: "light", spacing: "large" }} ariaLabel={config.heading}>
      <div style={{ display: "grid", gap: "1.75rem" }}>
        <div style={{ borderBottom: "2px solid var(--website-heading)", paddingBottom: "1.25rem" }}>
          {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
          <h1 style={{ fontSize: "clamp(1.75rem, 5cqi, 3.65rem)" }}>{config.heading}</h1>
        </div>
        <div className="ws-hero-split-grid">
          <div style={{ display: "grid", gap: "1rem", alignContent: "start" }}>
            {config.description ? <p style={{ fontSize: "1.125rem", margin: 0 }}>{config.description}</p> : null}
            {config.primaryLabel && config.primaryHref ? (
              <div><WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" /></div>
            ) : null}
          </div>
          <ResponsiveImage media={media} assetId={config.imageAssetId} alt={config.imageAlt || school.schoolName} variant="large" aspectRatio="16 / 10" priority />
        </div>
      </div>
    </WebsiteSection>
  );
}

export function HeroPrincipalWelcome({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<SplitCfg>) {
  return (
    <section className="ws-hero ws-hero-split" aria-label={config.heading}>
      <div className="ws-container ws-hero-split-grid">
        <ContentCard style={{ display: "grid", gap: "0.75rem" }}>
          <ResponsiveImage media={media} assetId={config.imageAssetId} alt={config.imageAlt || `${school.schoolName} Principal`} variant="medium" aspectRatio="4 / 3" priority />
          <div style={{ fontSize: "0.875rem", color: "var(--website-muted)" }}>
            School Leadership Welcome · {school.schoolName}
          </div>
        </ContentCard>
        <div>
          {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
          <h1>{config.heading}</h1>
          {config.description ? <p style={{ fontSize: "1.0625rem", color: "var(--website-muted)" }}>{config.description}</p> : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1.25rem" }}>
            {config.primaryLabel && config.primaryHref ? (
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            ) : null}
            {config.secondaryLabel && config.secondaryHref ? (
              <WebsiteButton href={config.secondaryHref} label={config.secondaryLabel} variant="secondary" />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HeroStatisticsIntegrated({
  config,
}: WebsiteSectionRenderProps<StatsHeroCfg>) {
  return (
    <section className="ws-hero ws-hero-split" aria-label={config.heading}>
      <div className="ws-container ws-hero-split-grid">
        <div>
          {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
          <h1>{config.heading}</h1>
          {config.description ? <p style={{ color: "var(--website-muted)" }}>{config.description}</p> : null}
          {config.primaryLabel && config.primaryHref ? (
            <div style={{ marginTop: "1.25rem" }}>
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            </div>
          ) : null}
        </div>
        <div className="ws-grid ws-grid-2">
          {config.stats.map((stat) => (
            <StatisticCard key={stat.label} value={stat.value} label={stat.label} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function HeroImageCollage({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<CollageCfg>) {
  return (
    <section className="ws-hero ws-hero-split" aria-label={config.heading}>
      <div className="ws-container ws-hero-split-grid">
        <div>
          {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
          <h1>{config.heading}</h1>
          {config.description ? <p style={{ color: "var(--website-muted)" }}>{config.description}</p> : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1.25rem" }}>
            {config.primaryLabel && config.primaryHref ? (
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            ) : null}
            {config.secondaryLabel && config.secondaryHref ? (
              <WebsiteButton href={config.secondaryHref} label={config.secondaryLabel} variant="secondary" />
            ) : null}
          </div>
        </div>
        <div className="ws-grid ws-grid-2">
          {(config.images.length > 0 ? config.images : [{ caption: school.schoolName }, { caption: "Campus Learning" }]).map((img, idx) => (
            <ResponsiveImage
              key={idx}
              media={media}
              assetId={img.imageAssetId}
              alt={img.alt || img.caption || school.schoolName}
              variant="medium"
              aspectRatio="4 / 3"
              priority={idx === 0}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export function HeroIllustratedLearning({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<CreativeCfg>) {
  return (
    <section className="ws-hero ws-hero-creative" aria-label={config.heading}>
      <div className="ws-container ws-hero-split-grid">
        <div>
          {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
          <h1>{config.heading}</h1>
          {config.description ? <p style={{ color: "var(--website-muted)" }}>{config.description}</p> : null}
          {config.badges && config.badges.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBlock: "1rem" }}>
              {config.badges.map((badge) => (
                <span
                  key={badge}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    padding: "0.4rem 0.85rem",
                    borderRadius: "9999px",
                    background: "var(--website-background)",
                    border: "1px solid var(--website-border)",
                    fontSize: "0.85rem",
                    fontWeight: 600,
                  }}
                >
                  <IconRenderer name="sparkles" size={14} />
                  {badge}
                </span>
              ))}
            </div>
          ) : null}
          {config.primaryLabel && config.primaryHref ? (
            <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
          ) : null}
        </div>
        <ResponsiveImage
          media={media}
          assetId={config.imageAssetId}
          alt={config.imageAlt || `${school.schoolName} early learning`}
          variant="large"
          aspectRatio="4 / 3"
          priority
        />
      </div>
    </section>
  );
}

export function HeroBoardingCampus({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<SplitCfg>) {
  return (
    <section
      className="ws-hero"
      aria-label={config.heading}
      style={{
        backgroundColor: "var(--website-surface, #f8fafc)",
        borderTop: "4px solid var(--website-primary, #172554)",
        paddingBlock: "4rem",
      }}
    >
      <div className="ws-container ws-hero-split-grid">
        <div>
          <span className="ws-eyebrow">{config.eyebrow || "Residential Campus Life"}</span>
          <h1>{config.heading}</h1>
          {config.description ? <p style={{ color: "var(--website-muted)" }}>{config.description}</p> : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1.25rem" }}>
            {config.primaryLabel && config.primaryHref ? (
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            ) : null}
            {config.secondaryLabel && config.secondaryHref ? (
              <WebsiteButton href={config.secondaryHref} label={config.secondaryLabel} variant="secondary" />
            ) : null}
          </div>
        </div>
        <ResponsiveImage media={media} assetId={config.imageAssetId} alt={config.imageAlt || school.schoolName} variant="large" aspectRatio="16 / 10" priority />
      </div>
    </section>
  );
}

export function HeroScienceTech({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<SplitCfg>) {
  return (
    <section
      className="ws-hero"
      aria-label={config.heading}
      style={{
        backgroundColor: "#0f172a",
        color: "#f8fafc",
        paddingBlock: "4.25rem",
      }}
    >
      <div className="ws-container ws-hero-split-grid">
        <div>
          <span className="ws-eyebrow" style={{ color: "var(--website-accent, #38bdf8)" }}>
            {config.eyebrow || "STEM & Innovation"}
          </span>
          <h1 style={{ color: "#ffffff" }}>{config.heading}</h1>
          {config.description ? <p style={{ color: "rgba(248, 250, 252, 0.86)" }}>{config.description}</p> : null}
          {config.primaryLabel && config.primaryHref ? (
            <div style={{ marginTop: "1.25rem" }}>
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            </div>
          ) : null}
        </div>
        <ResponsiveImage media={media} assetId={config.imageAssetId} alt={config.imageAlt || `${school.schoolName} laboratories`} variant="large" aspectRatio="16 / 10" priority />
      </div>
    </section>
  );
}

export function HeroModernAsymmetric({
  config,
  media,
  school,
}: WebsiteSectionRenderProps<MinimalCfg & { imageAssetId?: string }>) {
  return (
    <WebsiteSection style={{ spacing: "large" }} ariaLabel={config.heading}>
      <div className="ws-hero-split-grid" style={{ alignItems: "end" }}>
        <div style={{ display: "grid", gap: "1.15rem" }}>
          {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
          <h1 style={{ fontSize: "clamp(1.75rem, 4.8cqi, 3.4rem)" }}>{config.heading}</h1>
          {config.description ? <p style={{ fontSize: "1.0625rem", color: "var(--website-muted)", maxWidth: "56ch" }}>{config.description}</p> : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
            {config.primaryLabel && config.primaryHref ? (
              <WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" />
            ) : null}
            {config.secondaryLabel && config.secondaryHref ? (
              <WebsiteButton href={config.secondaryHref} label={config.secondaryLabel} variant="secondary" />
            ) : null}
          </div>
        </div>
        <ResponsiveImage media={media} assetId={config.imageAssetId} alt={school.schoolName} variant="large" aspectRatio="3 / 4" priority />
      </div>
    </WebsiteSection>
  );
}
