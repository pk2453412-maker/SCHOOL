"use client";

import { useEffect, useState } from "react";
import type { z } from "zod";
import { eventsAndAnnouncementsConfigSchema } from "../../schemas/components.schema";
import { featuredAnnouncementConfigSchema } from "../../schemas/expanded-components.schema";
import type { WebsiteSectionRenderProps } from "../../types";
import { ContentCard, SectionHeading, WebsiteButton, WebsiteSection } from "../common";

type NoticesCfg = z.infer<typeof eventsAndAnnouncementsConfigSchema>;
type FeaturedNoticeCfg = z.infer<typeof featuredAnnouncementConfigSchema>;

function useCurrentTime() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    const firstTick = window.setTimeout(() => setNow(Date.now()), 0);
    return () => { window.clearInterval(timer); window.clearTimeout(firstTick); };
  }, []);
  return now;
}

export function AnnouncementsTicker({ config, style }: WebsiteSectionRenderProps<NoticesCfg>) {
  const [paused, setPaused] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const items = config.items;
  const current = items[activeIdx % Math.max(1, items.length)];

  return (
    <WebsiteSection style={{ ...style, spacing: "compact", background: "surface" }} ariaLabel={config.heading}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem" }}>
          <strong style={{ color: "var(--website-primary)", fontSize: "0.875rem", textTransform: "uppercase" }}>
            {config.heading}
          </strong>
          {current ? (
            <span aria-live={paused ? "off" : "polite"}>
              {current.dateLabel ? `[${current.dateLabel}] ` : ""}
              {current.title}
            </span>
          ) : (
            <span style={{ color: "var(--website-muted)" }}>No active bulletins.</span>
          )}
        </div>
        {items.length > 1 ? (
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="button"
              className="ws-btn ws-btn-secondary"
              style={{ minHeight: "34px", padding: "0.25rem 0.65rem" }}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? "Resume Notices" : "Pause Ticker"}
            </button>
            <button
              type="button"
              className="ws-btn ws-btn-secondary"
              style={{ minHeight: "34px", padding: "0.25rem 0.65rem" }}
              onClick={() => setActiveIdx((i) => (i + 1) % items.length)}
            >
              Next Notice
            </button>
          </div>
        ) : null}
      </div>
    </WebsiteSection>
  );
}

export function AnnouncementsNoticeGrid({ config, style }: WebsiteSectionRenderProps<NoticesCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Official Notice Board" heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-3">
        {config.items.map((item) => (
          <ContentCard key={item.title} style={{ display: "grid", gap: "0.45rem", alignContent: "start" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--website-primary)", fontWeight: 700 }}>
              <span>{item.category || "Notice"}</span>
              {item.dateLabel ? <span>{item.dateLabel}</span> : null}
            </div>
            <h3 style={{ fontSize: "1.08rem" }}>{item.title}</h3>
            {item.summary ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{item.summary}</p> : null}
            {item.href ? <WebsiteButton href={item.href} label="Read Circular" variant="secondary" /> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AnnouncementsImportantBanner({ config, style }: WebsiteSectionRenderProps<FeaturedNoticeCfg>) {
  const now = useCurrentTime();
  const expired = Boolean(config.expiresAtIso && now !== null && Date.parse(config.expiresAtIso) < now);
  if (expired && config.hideWhenExpired !== false) return null;

  return (
    <WebsiteSection style={{ ...style, background: "accent", spacing: "compact" }} ariaLabel={config.heading}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
        <div>
          {config.badge ? <strong style={{ fontSize: "0.8rem", textTransform: "uppercase", marginRight: "0.65rem" }}>{config.badge}:</strong> : null}
          <strong>{config.heading}</strong>
          {config.summary ? <span style={{ marginLeft: "0.5rem" }}>{config.summary}</span> : null}
        </div>
        {config.ctaLabel && config.ctaHref ? <WebsiteButton href={config.ctaHref} label={config.ctaLabel} variant="primary" /> : null}
      </div>
    </WebsiteSection>
  );
}

export function AnnouncementsFeatured({ config, style }: WebsiteSectionRenderProps<FeaturedNoticeCfg>) {
  const now = useCurrentTime();
  const expired = Boolean(config.expiresAtIso && now !== null && Date.parse(config.expiresAtIso) < now);
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <ContentCard style={{ borderLeft: "4px solid var(--website-primary)", display: "grid", gap: "0.65rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", fontSize: "0.8125rem", color: "var(--website-primary)", fontWeight: 700 }}>
          <span>{config.badge || "Featured Announcement"}</span>
          {config.publishedDate ? <span>· {config.publishedDate}</span> : null}
          {expired ? <span style={{ color: "var(--website-muted)" }}>(Archived Notice)</span> : null}
        </div>
        <h2 className="ws-section-heading" style={{ marginBottom: 0 }}>{config.heading}</h2>
        {config.summary ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{config.summary}</p> : null}
        {config.ctaLabel && config.ctaHref ? (
          <div><WebsiteButton href={config.ctaHref} label={config.ctaLabel} variant="secondary" /></div>
        ) : null}
      </ContentCard>
    </WebsiteSection>
  );
}
