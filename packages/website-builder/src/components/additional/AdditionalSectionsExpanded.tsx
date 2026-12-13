import type { z } from "zod";
import {
  cardItemListConfigSchema,
  eventsAndAnnouncementsConfigSchema,
} from "../../schemas/components.schema";
import {
  downloadCenterConfigSchema,
  profileListConfigSchema,
} from "../../schemas/expanded-components.schema";
import type { WebsiteSectionRenderProps } from "../../types";
import {
  ContentCard,
  IconRenderer,
  ProfileCard,
  PublicDocumentLink,
  ResponsiveImage,
  SectionHeading,
  WebsiteButton,
  WebsiteSection,
} from "../common";

type ProfileListCfg = z.infer<typeof profileListConfigSchema>;
type CardListCfg = z.infer<typeof cardItemListConfigSchema>;
type EventsCfg = z.infer<typeof eventsAndAnnouncementsConfigSchema>;
type DownloadsCfg = z.infer<typeof downloadCenterConfigSchema>;

export function AdditionalManagementProfiles({ config, style, media }: WebsiteSectionRenderProps<ProfileListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow={config.eyebrow || "Governance & Leadership"} heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((person) => (
          <ProfileCard key={person.name} {...person} assetId={person.imageAssetId} media={media} />
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AdditionalAwardsRecognition({ config, style }: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Verified Recognitions" heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((item) => (
          <ContentCard key={item.title} style={{ display: "grid", gap: "0.45rem" }}>
            <div style={{ color: "var(--website-primary)" }}><IconRenderer name={item.icon || "trophy"} size={22} /></div>
            {item.badge ? <span className="ws-eyebrow" style={{ marginBottom: 0 }}>{item.badge}</span> : null}
            <h3 style={{ fontSize: "1.1rem" }}>{item.title}</h3>
            {item.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{item.description}</p> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AdditionalEventsCalendar({ config, style }: WebsiteSectionRenderProps<EventsCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="School Calendar Preview" heading={config.heading} description={config.description} align={style.alignment} />
      <div style={{ display: "grid", gap: "0.75rem" }}>
        {config.items.map((ev) => (
          <ContentCard key={ev.title} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
            <div style={{ display: "flex", gap: "0.85rem", alignItems: "center" }}>
              <div style={{ color: "var(--website-primary)" }}><IconRenderer name="calendar" size={20} /></div>
              <div>
                <strong>{ev.title}</strong>
                {ev.summary ? <div style={{ fontSize: "0.875rem", color: "var(--website-muted)" }}>{ev.summary}</div> : null}
              </div>
            </div>
            <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--website-primary)" }}>
              {ev.dateLabel || "Scheduled Term"}
            </div>
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AdditionalDownloadCenter({ config, style }: WebsiteSectionRenderProps<DownloadsCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Approved Public Documents" heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-2">
        {config.items.map((doc) => (
          <PublicDocumentLink key={doc.title} {...doc} />
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AdditionalSchoolNewsletter({ config, style }: WebsiteSectionRenderProps<DownloadsCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Campus Bulletins & Issues" heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-3">
        {config.items.map((issue) => (
          <PublicDocumentLink key={issue.title} {...issue} />
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AdditionalAlumniHighlights({ config, style, media }: WebsiteSectionRenderProps<ProfileListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow={config.eyebrow || "Alumni Community"} heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((alum) => (
          <ProfileCard key={alum.name} {...alum} assetId={alum.imageAssetId} media={media} />
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AdditionalStudentClubs({ config, style }: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Student Societies & Clubs" heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((club) => (
          <ContentCard key={club.title} style={{ display: "grid", gap: "0.45rem" }}>
            <div style={{ color: "var(--website-primary)" }}><IconRenderer name={club.icon || "users"} size={20} /></div>
            <h3 style={{ fontSize: "1.1rem" }}>{club.title}</h3>
            {club.subtitle ? <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>{club.subtitle}</span> : null}
            {club.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{club.description}</p> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AdditionalExtracurriculars({ config, style, media, school }: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Co-Curricular Programs" heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((act) => (
          <ContentCard key={act.title} style={{ display: "grid", gap: "0.65rem" }}>
            {act.imageAssetId ? (
              <ResponsiveImage media={media} assetId={act.imageAssetId} alt={act.imageAlt || `${school.schoolName} ${act.title}`} variant="small" aspectRatio="16 / 9" />
            ) : null}
            <h3 style={{ fontSize: "1.1rem" }}>{act.title}</h3>
            {act.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{act.description}</p> : null}
            {act.href ? <WebsiteButton href={act.href} label="Learn More" variant="secondary" /> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AdditionalPartnerLogos({ config, style, media }: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 4;
  return (
    <WebsiteSection style={{ ...style, spacing: "standard" }} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Public Recognitions & Community" heading={config.heading} description={config.description} align="center" />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((partner) => (
          <ContentCard key={partner.title} style={{ textAlign: "center", display: "grid", gap: "0.45rem", justifyItems: "center" }}>
            {partner.imageAssetId ? (
              <ResponsiveImage media={media} assetId={partner.imageAssetId} alt={partner.imageAlt || partner.title} variant="thumb" aspectRatio="16 / 9" />
            ) : (
              <IconRenderer name={partner.icon || "award"} size={22} />
            )}
            <strong>{partner.title}</strong>
            {partner.subtitle ? <span style={{ fontSize: "0.8rem", color: "var(--website-muted)" }}>{partner.subtitle}</span> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}
