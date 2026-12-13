import type { z } from "zod";
import { cardItemListConfigSchema } from "../../schemas/components.schema";
import {
  facilityShowcaseConfigSchema,
  timelineConfigSchema,
} from "../../schemas/expanded-components.schema";
import type { WebsiteSectionRenderProps } from "../../types";
import {
  ContentCard,
  IconRenderer,
  ResponsiveImage,
  SectionHeading,
  Timeline,
  WebsiteButton,
  WebsiteSection,
} from "../common";

type CardListCfg = z.infer<typeof cardItemListConfigSchema>;
type StageCfg = z.infer<typeof facilityShowcaseConfigSchema>;
type TimelineCfg = z.infer<typeof timelineConfigSchema>;

function StageShowcase({
  config,
  style,
  media,
  school,
  fallbackEyebrow,
  reverse = false,
}: WebsiteSectionRenderProps<StageCfg> & { fallbackEyebrow: string; reverse?: boolean }) {
  const visual = (
    <ResponsiveImage
      media={media}
      assetId={config.imageAssetId}
      alt={config.imageAlt || `${school.schoolName} — ${config.heading}`}
      variant="large"
      aspectRatio="4 / 3"
    />
  );
  const copy = (
    <div style={{ display: "grid", gap: "0.9rem", alignContent: "center" }}>
      <SectionHeading
        eyebrow={config.eyebrow || fallbackEyebrow}
        heading={config.heading}
        description={config.description}
      />
      {config.features && config.features.length > 0 ? (
        <ul style={{ margin: 0, paddingLeft: "1.15rem", display: "grid", gap: "0.45rem" }}>
          {config.features.map((feat) => (
            <li key={feat}>{feat}</li>
          ))}
        </ul>
      ) : null}
      {config.ctaLabel && config.ctaHref ? (
        <div style={{ marginTop: "0.5rem" }}>
          <WebsiteButton href={config.ctaHref} label={config.ctaLabel} variant="primary" />
        </div>
      ) : null}
    </div>
  );

  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <div className="ws-hero-split-grid">
        {reverse ? (
          <>
            {visual}
            {copy}
          </>
        ) : (
          <>
            {copy}
            {visual}
          </>
        )}
      </div>
    </WebsiteSection>
  );
}

export function AcademicsGradeLevels({ config, style }: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Classes & Stages" heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((item) => (
          <ContentCard key={item.title} style={{ display: "grid", gap: "0.45rem" }}>
            {item.badge ? (
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--website-primary)" }}>{item.badge}</span>
            ) : null}
            <h3 style={{ fontSize: "1.125rem" }}>{item.title}</h3>
            {item.subtitle ? <div style={{ fontSize: "0.875rem", fontWeight: 600 }}>{item.subtitle}</div> : null}
            {item.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{item.description}</p> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AcademicsCurriculumOverview({ config, style }: WebsiteSectionRenderProps<CardListCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Curriculum Framework" heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-2">
        {config.items.map((item) => (
          <ContentCard key={item.title} style={{ display: "flex", gap: "0.85rem", alignItems: "flex-start" }}>
            <div style={{ color: "var(--website-primary)", paddingTop: "0.15rem" }}>
              <IconRenderer name={item.icon || "book"} size={22} />
            </div>
            <div>
              <h3 style={{ fontSize: "1.1rem" }}>{item.title}</h3>
              {item.description ? <p style={{ margin: "0.35rem 0 0", color: "var(--website-muted)" }}>{item.description}</p> : null}
            </div>
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AcademicsEarlyChildhood(props: WebsiteSectionRenderProps<StageCfg>) {
  return <StageShowcase {...props} fallbackEyebrow="Early Childhood Education" />;
}

export function AcademicsPrimaryEducation(props: WebsiteSectionRenderProps<StageCfg>) {
  return <StageShowcase {...props} fallbackEyebrow="Primary Wing" reverse />;
}

export function AcademicsSecondaryEducation(props: WebsiteSectionRenderProps<StageCfg>) {
  return <StageShowcase {...props} fallbackEyebrow="Secondary School" />;
}

export function AcademicsSeniorSecondary({ config, style }: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Senior Secondary Streams" heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((stream) => (
          <ContentCard key={stream.title} style={{ borderTop: "3px solid var(--website-primary)", display: "grid", gap: "0.45rem" }}>
            <h3 style={{ fontSize: "1.15rem" }}>{stream.title}</h3>
            {stream.badge ? <span style={{ fontSize: "0.8125rem", color: "var(--website-primary)", fontWeight: 600 }}>{stream.badge}</span> : null}
            {stream.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{stream.description}</p> : null}
            {stream.href ? <WebsiteButton href={stream.href} label="Explore Stream" variant="secondary" /> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AcademicsSubjectHighlights({ config, style }: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 4;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Subject Departments" heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((subj) => (
          <ContentCard key={subj.title} style={{ textAlign: "center", display: "grid", gap: "0.5rem", justifyItems: "center" }}>
            <IconRenderer name={subj.icon || "graduation"} size={24} />
            <h3 style={{ fontSize: "1.05rem" }}>{subj.title}</h3>
            {subj.description ? <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--website-muted)" }}>{subj.description}</p> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AcademicsLearningMethodology({ config, style }: WebsiteSectionRenderProps<TimelineCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow={config.eyebrow || "Learning Methodology"} heading={config.heading} description={config.description} align={style.alignment} />
      <Timeline steps={config.steps} orientation="grid" />
    </WebsiteSection>
  );
}

export function AcademicsJourneyTimeline({ config, style }: WebsiteSectionRenderProps<TimelineCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow={config.eyebrow || "Academic Pathway"} heading={config.heading} description={config.description} align={style.alignment} />
      <Timeline steps={config.steps} orientation={config.orientation ?? "vertical"} />
    </WebsiteSection>
  );
}
