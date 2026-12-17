import type { z } from "zod";
import { testimonialsConfigSchema } from "../../schemas/components.schema";
import {
  minimalQuoteConfigSchema,
  profileListConfigSchema,
} from "../../schemas/expanded-components.schema";
import type { WebsiteSectionRenderProps } from "../../types";
import {
  AccessibleCarousel,
  ContentCard,
  ProfileCard,
  ResponsiveImage,
  SectionHeading,
  WebsiteSection,
} from "../common";

type TestimonialsCfg = z.infer<typeof testimonialsConfigSchema>;
type MinimalQuoteCfg = z.infer<typeof minimalQuoteConfigSchema>;
type ProfileListCfg = z.infer<typeof profileListConfigSchema>;

export function TestimonialsCarousel({ config, style }: WebsiteSectionRenderProps<TestimonialsCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Approved Stories" heading={config.heading} description={config.description} align={style.alignment} />
      <AccessibleCarousel
        items={config.items}
        label={config.heading}
        renderSlide={(item) => (
          <ContentCard style={{ padding: "2rem" }}>
            <blockquote style={{ margin: 0, fontSize: "1.2rem", lineHeight: 1.6 }}>
              &ldquo;{item.quote}&rdquo;
            </blockquote>
            <footer style={{ marginTop: "1rem" }}>
              <strong>{item.author}</strong>
              {item.role ? <span style={{ color: "var(--website-muted)" }}> · {item.role}</span> : null}
            </footer>
          </ContentCard>
        )}
      />
    </WebsiteSection>
  );
}

export function TestimonialsFeaturedParent({ config, style, media }: WebsiteSectionRenderProps<MinimalQuoteCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.quote}>
      <ContentCard style={{ padding: "2rem" }}>
        <div className="ws-hero-split-grid">
          <div style={{ display: "grid", gap: "0.85rem", alignContent: "center" }}>
            {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
            <blockquote style={{ margin: 0, fontSize: "1.35rem", fontWeight: 500, lineHeight: 1.55 }}>
              &ldquo;{config.quote}&rdquo;
            </blockquote>
            <div>
              <strong>{config.author}</strong>
              {config.role ? <div style={{ fontSize: "0.875rem", color: "var(--website-muted)" }}>{config.role}</div> : null}
            </div>
          </div>
          {config.portraitAssetId ? (
            <ResponsiveImage media={media} assetId={config.portraitAssetId} alt={config.author} variant="medium" aspectRatio="4 / 3" />
          ) : null}
        </div>
      </ContentCard>
    </WebsiteSection>
  );
}

export function TestimonialsMinimalQuote({ config, style }: WebsiteSectionRenderProps<MinimalQuoteCfg>) {
  return (
    <WebsiteSection style={{ ...style, containerWidth: "narrow", alignment: "center" }} ariaLabel={config.author}>
      {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
      <blockquote style={{ margin: "0.5rem 0 1rem", fontSize: "clamp(1.15rem, 2.6cqi, 1.95rem)", fontWeight: 600, lineHeight: 1.45, color: "var(--website-heading)" }}>
        &ldquo;{config.quote}&rdquo;
      </blockquote>
      <div style={{ fontSize: "0.95rem" }}>
        <strong>{config.author}</strong>
        {config.role ? <span style={{ color: "var(--website-muted)" }}> — {config.role}</span> : null}
      </div>
    </WebsiteSection>
  );
}

export function TestimonialsAlumniStories({ config, style, media }: WebsiteSectionRenderProps<ProfileListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow={config.eyebrow || "Alumni Voices"} heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((person) => (
          <ProfileCard
            key={person.name}
            name={person.name}
            role={person.role}
            quote={person.quote}
            summary={person.summary}
            assetId={person.imageAssetId}
            alt={person.alt}
            media={media}
          />
        ))}
      </div>
    </WebsiteSection>
  );
}
