"use client";

import { useEffect, useState } from "react";
import type { z } from "zod";
import {
  admissionCtaConfigSchema,
  cardItemListConfigSchema,
  faqConfigSchema,
} from "../../schemas/components.schema";
import {
  checklistConfigSchema,
  deadlinePanelConfigSchema,
  timelineConfigSchema,
} from "../../schemas/expanded-components.schema";
import type { WebsiteSectionRenderProps } from "../../types";
import { FaqAccordionClient } from "../academics/FaqAccordionClient";
import {
  ContentCard,
  IconRenderer,
  SectionHeading,
  Timeline,
  WebsiteButton,
  WebsiteSection,
} from "../common";

type AdmissionBannerCfg = z.infer<typeof admissionCtaConfigSchema>;
type TimelineCfg = z.infer<typeof timelineConfigSchema>;
type ChecklistCfg = z.infer<typeof checklistConfigSchema>;

function useCurrentTime() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    const firstTick = window.setTimeout(() => setNow(Date.now()), 0);
    return () => { window.clearInterval(timer); window.clearTimeout(firstTick); };
  }, []);
  return now;
}
type CardListCfg = z.infer<typeof cardItemListConfigSchema>;
type FaqCfg = z.infer<typeof faqConfigSchema>;
type DeadlineCfg = z.infer<typeof deadlinePanelConfigSchema>;

export function AdmissionsAnnouncementBanner({
  config,
  style,
}: WebsiteSectionRenderProps<AdmissionBannerCfg>) {
  return (
    <WebsiteSection style={{ ...style, background: "primary", spacing: "standard" }} ariaLabel={config.heading}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1.25rem" }}>
        <div style={{ maxWidth: "68ch" }}>
          {config.eyebrow ? <span className="ws-eyebrow" style={{ color: "#ffffff" }}>{config.eyebrow}</span> : null}
          <h2 className="ws-section-heading">{config.heading}</h2>
          {config.body || config.description ? <p style={{ margin: 0, opacity: 0.9 }}>{config.body || config.description}</p> : null}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
          {config.label && config.href ? <WebsiteButton href={config.href} label={config.label} variant="secondary" /> : null}
          {config.secondaryLabel && config.secondaryHref ? (
            <WebsiteButton href={config.secondaryHref} label={config.secondaryLabel} variant="primary" />
          ) : null}
        </div>
      </div>
    </WebsiteSection>
  );
}

export function AdmissionsProcessTimeline({
  config,
  style,
}: WebsiteSectionRenderProps<TimelineCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow={config.eyebrow || "Admissions Steps"} heading={config.heading} description={config.description} align={style.alignment} />
      <Timeline steps={config.steps} orientation={config.orientation ?? "grid"} />
      {config.ctaLabel && config.ctaHref ? (
        <div style={{ marginTop: "1.5rem" }}>
          <WebsiteButton href={config.ctaHref} label={config.ctaLabel} variant="primary" />
        </div>
      ) : null}
    </WebsiteSection>
  );
}

export function AdmissionsEligibility({ config, style }: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Age & Eligibility Criteria" heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((item) => (
          <ContentCard key={item.title} style={{ display: "grid", gap: "0.45rem" }}>
            {item.badge ? <span className="ws-eyebrow" style={{ marginBottom: 0 }}>{item.badge}</span> : null}
            <h3 style={{ fontSize: "1.1rem" }}>{item.title}</h3>
            {item.subtitle ? <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{item.subtitle}</div> : null}
            {item.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{item.description}</p> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AdmissionsDocumentsChecklist({
  config,
  style,
}: WebsiteSectionRenderProps<ChecklistCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow={config.eyebrow || "Document Preparation"} heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-2">
        {config.items.map((item) => (
          <ContentCard key={item.title} style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
            <div style={{ color: "var(--website-primary)", paddingTop: "0.15rem" }}>
              <IconRenderer name="check" size={18} />
            </div>
            <div>
              <strong>{item.title}</strong>
              {item.required ? <span style={{ fontSize: "0.75rem", marginLeft: "0.45rem", color: "var(--website-primary)" }}>Required</span> : null}
              {item.detail ? <p style={{ margin: "0.25rem 0 0", fontSize: "0.9rem", color: "var(--website-muted)" }}>{item.detail}</p> : null}
            </div>
          </ContentCard>
        ))}
      </div>
      {config.note ? <p style={{ marginTop: "1rem", fontSize: "0.875rem", color: "var(--website-muted)" }}>{config.note}</p> : null}
    </WebsiteSection>
  );
}

export function AdmissionsInquiryLayout({
  config,
  style,
  school,
}: WebsiteSectionRenderProps<AdmissionBannerCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <ContentCard style={{ display: "grid", gap: "1rem" }}>
        <SectionHeading eyebrow={config.eyebrow || "Admissions Desk"} heading={config.heading} description={config.body || config.description} />
        <div className="ws-grid ws-grid-3">
          {school.email ? (
            <div>
              <strong>Official Admissions Email</strong>
              <p style={{ margin: "0.25rem 0 0", color: "var(--website-muted)" }}>{school.email}</p>
            </div>
          ) : null}
          {school.phone ? (
            <div>
              <strong>Campus Helpline</strong>
              <p style={{ margin: "0.25rem 0 0", color: "var(--website-muted)" }}>{school.phone}</p>
            </div>
          ) : null}
          {school.officeHours ? (
            <div>
              <strong>Office Visiting Hours</strong>
              <p style={{ margin: "0.25rem 0 0", color: "var(--website-muted)" }}>{school.officeHours}</p>
            </div>
          ) : null}
        </div>
        <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--website-muted)" }}>
          Online admission form submission activates when Phase 14 admissions workflows are enabled; families may use verified office contacts above in the meantime.
        </p>
        {config.label && config.href ? (
          <div><WebsiteButton href={config.href} label={config.label} variant="primary" /></div>
        ) : null}
      </ContentCard>
    </WebsiteSection>
  );
}

export function AdmissionsFeeInformation({ config, style }: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Transparent Fee Schedule" heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((fee) => (
          <ContentCard key={fee.title} style={{ display: "grid", gap: "0.45rem" }}>
            <h3 style={{ fontSize: "1.1rem" }}>{fee.title}</h3>
            {fee.subtitle ? <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--website-primary)" }}>{fee.subtitle}</div> : null}
            {fee.badge ? <span style={{ fontSize: "0.75rem", color: "var(--website-muted)" }}>{fee.badge}</span> : null}
            {fee.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{fee.description}</p> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AdmissionsFaq({ config, style }: WebsiteSectionRenderProps<FaqCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Admissions Questions" heading={config.heading} description={config.description} align={style.alignment} />
      <FaqAccordionClient items={config.items} />
    </WebsiteSection>
  );
}

export function AdmissionsBenefits({ config, style }: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Why Apply" heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((item) => (
          <ContentCard key={item.title} style={{ display: "grid", gap: "0.5rem" }}>
            <div style={{ color: "var(--website-primary)" }}><IconRenderer name={item.icon || "star"} size={20} /></div>
            <h3 style={{ fontSize: "1.08rem" }}>{item.title}</h3>
            {item.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{item.description}</p> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function AdmissionsDeadlinePanel({ config, style }: WebsiteSectionRenderProps<DeadlineCfg>) {
  const now = useCurrentTime();
  const targetMs = config.targetDateIso ? Date.parse(config.targetDateIso) : Number.NaN;
  const expired = now !== null && Number.isFinite(targetMs) && targetMs < now;

  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <ContentCard style={{ display: "grid", gap: "1rem", borderTop: "4px solid var(--website-primary)" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
          <div>
            {config.eyebrow ? <span className="ws-eyebrow">{config.eyebrow}</span> : null}
            <h2 className="ws-section-heading" style={{ marginBottom: 0 }}>{config.heading}</h2>
          </div>
          <span
            style={{
              padding: "0.35rem 0.75rem",
              borderRadius: "9999px",
              background: expired ? "var(--website-surface)" : "var(--website-primary)",
              color: expired ? "var(--website-muted)" : "var(--website-primary-fg)",
              fontWeight: 700,
              fontSize: "0.8125rem",
            }}
          >
            {expired
              ? config.closedMessage || "Application Window Closed"
              : config.windowLabel || "Published Admissions Dates"}
          </span>
        </div>
        {config.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{config.description}</p> : null}
        {config.milestones.length > 0 ? (
          <div className="ws-grid ws-grid-3">
            {config.milestones.map((m) => (
              <div key={m.label} style={{ padding: "0.75rem", borderRadius: "var(--website-radius, 0.5rem)", border: "1px solid var(--website-border)" }}>
                <div style={{ fontSize: "0.8125rem", color: "var(--website-muted)" }}>{m.label}</div>
                <strong style={{ fontSize: "1rem" }}>{m.dateText}</strong>
              </div>
            ))}
          </div>
        ) : null}
        {config.primaryLabel && config.primaryHref ? (
          <div><WebsiteButton href={config.primaryHref} label={config.primaryLabel} variant="primary" /></div>
        ) : null}
      </ContentCard>
    </WebsiteSection>
  );
}
