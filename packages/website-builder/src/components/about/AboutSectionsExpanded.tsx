import type { z } from "zod";
import {
  aboutConfigSchema,
  cardItemListConfigSchema,
  principalMessageConfigSchema,
} from "../../schemas/components.schema";
import {
  collageHeroConfigSchema,
  richSplitAboutConfigSchema,
  timelineConfigSchema,
} from "../../schemas/expanded-components.schema";
import type { WebsiteSectionRenderProps } from "../../types";
import {
  ContentCard,
  IconRenderer,
  ResponsiveImage,
  RichTextRenderer,
  SectionHeading,
  Timeline,
  WebsiteButton,
  WebsiteSection,
} from "../common";

type AboutCfg = z.infer<typeof aboutConfigSchema>;
type TimelineCfg = z.infer<typeof timelineConfigSchema>;
type CardListCfg = z.infer<typeof cardItemListConfigSchema>;
type CollageCfg = z.infer<typeof collageHeroConfigSchema>;
type RichSplitCfg = z.infer<typeof richSplitAboutConfigSchema>;
type PrincipalCfg = z.infer<typeof principalMessageConfigSchema>;

export function AboutReverseSplit({
  config,
  style,
  media,
  school,
}: WebsiteSectionRenderProps<AboutCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <div className="ws-hero-split-grid">
        <ResponsiveImage
          media={media}
          assetId={config.imageAssetId}
          alt={config.imageAlt || `${school.schoolName} learning space`}
          variant="large"
          aspectRatio="4 / 3"
        />
        <div>
          <SectionHeading eyebrow={config.eyebrow} heading={config.heading} align={style.alignment} />
          <p style={{ color: "var(--website-text)" }}>{config.body ?? config.description}</p>
          {config.ctaLabel && config.ctaHref ? (
            <div style={{ marginTop: "1.25rem" }}>
              <WebsiteButton href={config.ctaHref} label={config.ctaLabel} variant="primary" />
            </div>
          ) : null}
        </div>
      </div>
    </WebsiteSection>
  );
}

export function AboutFullwidthIntro({
  config,
  style,
}: WebsiteSectionRenderProps<AboutCfg>) {
  return (
    <WebsiteSection style={{ ...style, containerWidth: "standard" }} ariaLabel={config.heading}>
      <SectionHeading eyebrow={config.eyebrow} heading={config.heading} description={config.description} align={style.alignment} />
      {config.body ? (
        <p style={{ fontSize: "1.0625rem", lineHeight: 1.75, maxWidth: "74ch" }}>{config.body}</p>
      ) : null}
      {config.highlights && config.highlights.length > 0 ? (
        <div className="ws-grid ws-grid-3" style={{ marginTop: "1.5rem" }}>
          {config.highlights.map((item) => (
            <ContentCard key={item}>
              <strong>{item}</strong>
            </ContentCard>
          ))}
        </div>
      ) : null}
    </WebsiteSection>
  );
}

export function AboutHistoryTimeline({
  config,
  style,
}: WebsiteSectionRenderProps<TimelineCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow={config.eyebrow} heading={config.heading} description={config.description} align={style.alignment} />
      <Timeline steps={config.steps} orientation={config.orientation ?? "vertical"} />
    </WebsiteSection>
  );
}

export function AboutFounderMessage({
  config,
  style,
  media,
  school,
}: WebsiteSectionRenderProps<PrincipalCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <div className="ws-hero-split-grid">
        <div style={{ display: "grid", gap: "1rem" }}>
          <SectionHeading eyebrow="Founder Perspective" heading={config.heading} />
          {config.quote ? (
            <blockquote
              style={{
                margin: 0,
                padding: "1rem 1.25rem",
                borderLeft: "4px solid var(--website-accent, #d4a72c)",
                background: "var(--website-surface)",
                fontSize: "1.05rem",
                fontStyle: "italic",
              }}
            >
              &ldquo;{config.quote}&rdquo;
            </blockquote>
          ) : null}
          {config.body ? <p style={{ margin: 0 }}>{config.body}</p> : null}
          {config.name ? (
            <div>
              <strong>{config.name}</strong>
              {config.roleTitle ? (
                <div style={{ fontSize: "0.875rem", color: "var(--website-muted)" }}>{config.roleTitle}</div>
              ) : null}
            </div>
          ) : null}
        </div>
        <ResponsiveImage
          media={media}
          assetId={config.portraitAssetId}
          alt={config.portraitAlt || `${config.name || school.schoolName} Founder`}
          variant="medium"
          aspectRatio="4 / 5"
        />
      </div>
    </WebsiteSection>
  );
}

export function AboutValuesGrid({
  config,
  style,
}: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((item) => (
          <ContentCard key={item.title} style={{ display: "grid", gap: "0.55rem", alignContent: "start" }}>
            <div style={{ color: "var(--website-primary)" }}>
              <IconRenderer name={item.icon || "heart"} size={22} />
            </div>
            <h3 style={{ fontSize: "1.1rem" }}>{item.title}</h3>
            {item.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{item.description}</p> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AboutCampusCollage({
  config,
  style,
  media,
  school,
}: WebsiteSectionRenderProps<CollageCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow={config.eyebrow} heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-3">
        {(config.images.length > 0 ? config.images : [{ caption: "Main Academic Wing" }, { caption: "Learning Courtyard" }, { caption: "Library Commons" }]).map((item, idx) => (
          <ContentCard key={idx} style={{ padding: "0.75rem", display: "grid", gap: "0.5rem" }}>
            <ResponsiveImage media={media} assetId={item.imageAssetId} alt={item.alt || item.caption || school.schoolName} variant="medium" aspectRatio="4 / 3" />
            {item.caption ? <span style={{ fontSize: "0.875rem", color: "var(--website-muted)" }}>{item.caption}</span> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AboutEditorialIntro({
  config,
  style,
  media,
}: WebsiteSectionRenderProps<RichSplitCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <div className="ws-hero-split-grid">
        <div style={{ display: "grid", gap: "1rem", alignContent: "start" }}>
          <SectionHeading eyebrow={config.eyebrow} heading={config.heading} />
          {config.quote ? (
            <p style={{ fontSize: "1.2rem", fontWeight: 600, color: "var(--website-primary)", margin: 0 }}>
              {config.quote}
            </p>
          ) : null}
          {config.ctaLabel && config.ctaHref ? (
            <div><WebsiteButton href={config.ctaHref} label={config.ctaLabel} variant="secondary" /></div>
          ) : null}
        </div>
        <div style={{ display: "grid", gap: "1.25rem" }}>
          <RichTextRenderer content={config.body} />
          {config.imageAssetId ? (
            <ResponsiveImage media={media} assetId={config.imageAssetId} alt={config.imageAlt || config.heading} variant="medium" aspectRatio="16 / 9" />
          ) : null}
        </div>
      </div>
    </WebsiteSection>
  );
}
