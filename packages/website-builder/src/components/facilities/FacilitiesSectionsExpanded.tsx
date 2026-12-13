import type { z } from "zod";
import { cardItemListConfigSchema } from "../../schemas/components.schema";
import { facilityShowcaseConfigSchema } from "../../schemas/expanded-components.schema";
import type { WebsiteSectionRenderProps } from "../../types";
import {
  AccessibleCarousel,
  ContentCard,
  IconRenderer,
  ResponsiveImage,
  SectionHeading,
  WebsiteButton,
  WebsiteSection,
} from "../common";

type CardListCfg = z.infer<typeof cardItemListConfigSchema>;
type FacilityShowcaseCfg = z.infer<typeof facilityShowcaseConfigSchema>;

function DedicatedFacilityBlock({
  config,
  style,
  media,
  school,
  eyebrow,
  iconName,
}: WebsiteSectionRenderProps<FacilityShowcaseCfg> & { eyebrow: string; iconName: string }) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <div className="ws-hero-split-grid">
        <div style={{ display: "grid", gap: "0.9rem", alignContent: "center" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", color: "var(--website-primary)", fontWeight: 700, fontSize: "0.8125rem", textTransform: "uppercase" }}>
            <IconRenderer name={iconName} size={18} />
            <span>{config.eyebrow || eyebrow}</span>
          </div>
          <h2 className="ws-section-heading">{config.heading}</h2>
          {config.description ? <p style={{ color: "var(--website-muted)", margin: 0 }}>{config.description}</p> : null}
          {config.features && config.features.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: "1.15rem", display: "grid", gap: "0.4rem" }}>
              {config.features.map((feat) => (
                <li key={feat}>{feat}</li>
              ))}
            </ul>
          ) : null}
          {config.ctaLabel && config.ctaHref ? (
            <div style={{ marginTop: "0.5rem" }}>
              <WebsiteButton href={config.ctaHref} label={config.ctaLabel} variant="secondary" />
            </div>
          ) : null}
        </div>
        <ResponsiveImage
          media={media}
          assetId={config.imageAssetId}
          alt={config.imageAlt || `${school.schoolName} — ${config.heading}`}
          variant="large"
          aspectRatio="16 / 10"
        />
      </div>
    </WebsiteSection>
  );
}

export function FacilitiesCarousel({ config, style, media, school }: WebsiteSectionRenderProps<CardListCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Campus Infrastructure" heading={config.heading} description={config.description} align={style.alignment} />
      <AccessibleCarousel
        items={config.items}
        label={config.heading}
        renderSlide={(item) => (
          <ContentCard>
            <div className="ws-hero-split-grid">
              <ResponsiveImage media={media} assetId={item.imageAssetId} alt={item.imageAlt || item.title || school.schoolName} variant="large" aspectRatio="16 / 10" />
              <div style={{ display: "grid", gap: "0.65rem", alignContent: "center" }}>
                {item.badge ? <span className="ws-eyebrow">{item.badge}</span> : null}
                <h3 style={{ fontSize: "1.45rem" }}>{item.title}</h3>
                {item.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{item.description}</p> : null}
                {item.href ? <div><WebsiteButton href={item.href} label="View Details" variant="secondary" /></div> : null}
              </div>
            </div>
          </ContentCard>
        )}
      />
    </WebsiteSection>
  );
}

export function FacilitiesScienceLabs(props: WebsiteSectionRenderProps<FacilityShowcaseCfg>) {
  return <DedicatedFacilityBlock {...props} eyebrow="Science Laboratories" iconName="microscope" />;
}

export function FacilitiesComputerLabs(props: WebsiteSectionRenderProps<FacilityShowcaseCfg>) {
  return <DedicatedFacilityBlock {...props} eyebrow="Computing & Digital Labs" iconName="cpu" />;
}

export function FacilitiesLibrary(props: WebsiteSectionRenderProps<FacilityShowcaseCfg>) {
  return <DedicatedFacilityBlock {...props} eyebrow="Central Library & Reading Room" iconName="library" />;
}

export function FacilitiesSports(props: WebsiteSectionRenderProps<FacilityShowcaseCfg>) {
  return <DedicatedFacilityBlock {...props} eyebrow="Athletics & Sports Grounds" iconName="trophy" />;
}

export function FacilitiesTransport(props: WebsiteSectionRenderProps<FacilityShowcaseCfg>) {
  return <DedicatedFacilityBlock {...props} eyebrow="School Transport Network" iconName="bus" />;
}

export function FacilitiesHostel(props: WebsiteSectionRenderProps<FacilityShowcaseCfg>) {
  return <DedicatedFacilityBlock {...props} eyebrow="Residential Hostel & Dining" iconName="home" />;
}

export function FacilitiesSafety(props: WebsiteSectionRenderProps<FacilityShowcaseCfg>) {
  return <DedicatedFacilityBlock {...props} eyebrow="Campus Safety & Health" iconName="shield" />;
}

export function FacilitiesInfrastructureBento({ config, style, media, school }: WebsiteSectionRenderProps<CardListCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Infrastructure Highlights" heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-3">
        {config.items.map((item, idx) => (
          <ContentCard
            key={item.title}
            style={{
              gridColumn: idx === 0 ? "span 2" : undefined,
              display: "grid",
              gap: "0.75rem",
            }}
          >
            {item.imageAssetId ? (
              <ResponsiveImage media={media} assetId={item.imageAssetId} alt={item.imageAlt || `${school.schoolName} ${item.title}`} variant="medium" aspectRatio="16 / 9" />
            ) : (
              <div style={{ color: "var(--website-primary)" }}>
                <IconRenderer name={item.icon || "building"} size={22} />
              </div>
            )}
            <h3 style={{ fontSize: "1.15rem" }}>{item.title}</h3>
            {item.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{item.description}</p> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}
