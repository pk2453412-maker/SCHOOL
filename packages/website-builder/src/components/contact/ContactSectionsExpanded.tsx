import type { z } from "zod";
import {
  admissionCtaConfigSchema,
  cardItemListConfigSchema,
  contactConfigSchema,
} from "../../schemas/components.schema";
import {
  branchDirectoryConfigSchema,
  mapContactConfigSchema,
} from "../../schemas/expanded-components.schema";
import type { WebsiteSectionRenderProps } from "../../types";
import {
  ContentCard,
  IconRenderer,
  SafeMapEmbed,
  SectionHeading,
  WebsiteButton,
  WebsiteSection,
} from "../common";

type ContactCfg = z.infer<typeof contactConfigSchema>;
type MapContactCfg = z.infer<typeof mapContactConfigSchema>;
type BranchDirCfg = z.infer<typeof branchDirectoryConfigSchema>;
type CardListCfg = z.infer<typeof cardItemListConfigSchema>;
type MinimalCtaCfg = z.infer<typeof admissionCtaConfigSchema>;

export function ContactCardsGrid({ config, style, school }: WebsiteSectionRenderProps<ContactCfg>) {
  const address = config.address || school.address || "Verified campus address pending";
  const phone = config.phone || school.phone || "Contact office for helpline";
  const email = config.email || school.email || "Contact office email";
  const hours = config.officeHours || school.officeHours || "Weekdays during school hours";

  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-4">
        {[
          { icon: "map-pin", title: "Campus Address", detail: address },
          { icon: "phone", title: "Phone Helpline", detail: phone },
          { icon: "globe", title: "Official Email", detail: email },
          { icon: "clock", title: "Office Hours", detail: hours },
        ].map((card) => (
          <ContentCard key={card.title} style={{ display: "grid", gap: "0.45rem", alignContent: "start" }}>
            <div style={{ color: "var(--website-primary)" }}><IconRenderer name={card.icon} size={20} /></div>
            <strong>{card.title}</strong>
            <p style={{ margin: 0, color: "var(--website-muted)", fontSize: "0.9375rem" }}>{card.detail}</p>
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function ContactSplitMap({ config, style, school }: WebsiteSectionRenderProps<MapContactCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <div className="ws-hero-split-grid">
        <div style={{ display: "grid", gap: "0.85rem", alignContent: "start" }}>
          <SectionHeading heading={config.heading} description={config.description} />
          <p style={{ margin: 0 }}><strong>Address:</strong> {config.address || school.address || "Campus Address"}</p>
          {(config.phone || school.phone) ? <p style={{ margin: 0 }}><strong>Phone:</strong> {config.phone || school.phone}</p> : null}
          {(config.email || school.email) ? <p style={{ margin: 0 }}><strong>Email:</strong> {config.email || school.email}</p> : null}
          {(config.officeHours || school.officeHours) ? <p style={{ margin: 0 }}><strong>Hours:</strong> {config.officeHours || school.officeHours}</p> : null}
        </div>
        <SafeMapEmbed
          title={`${school.schoolName} Location Map`}
          embedUrl={config.mapEmbedUrl}
          directionsHref={config.directionsHref}
          address={config.address || school.address}
        />
      </div>
    </WebsiteSection>
  );
}

export function ContactFullwidthMap({ config, style, school }: WebsiteSectionRenderProps<MapContactCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading heading={config.heading} description={config.description} align={style.alignment} />
      <SafeMapEmbed
        title={`${school.schoolName} Full Campus Map`}
        embedUrl={config.mapEmbedUrl}
        directionsHref={config.directionsHref}
        address={config.address || school.address}
        height={380}
      />
    </WebsiteSection>
  );
}

export function ContactOfficeHours({ config, style, school }: WebsiteSectionRenderProps<ContactCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <ContentCard style={{ display: "grid", gap: "0.75rem" }}>
        <SectionHeading heading={config.heading} description={config.description} />
        <div className="ws-grid ws-grid-3">
          <div>
            <strong>Regular Office Hours</strong>
            <p style={{ margin: "0.25rem 0 0", color: "var(--website-muted)" }}>{config.officeHours || school.officeHours || "Monday – Friday"}</p>
          </div>
          <div>
            <strong>Phone</strong>
            <p style={{ margin: "0.25rem 0 0", color: "var(--website-muted)" }}>{config.phone || school.phone || "Configured in school directory"}</p>
          </div>
          <div>
            <strong>Admissions Desk</strong>
            <p style={{ margin: "0.25rem 0 0", color: "var(--website-muted)" }}>{config.admissionsEmail || config.email || school.email || "Configured in school directory"}</p>
          </div>
        </div>
      </ContentCard>
    </WebsiteSection>
  );
}

export function ContactDepartmentDirectory({ config, style }: WebsiteSectionRenderProps<CardListCfg>) {
  const cols = config.columns ?? 3;
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Department Desk Directory" heading={config.heading} description={config.description} align={style.alignment} />
      <div className={`ws-grid ws-grid-${cols}`}>
        {config.items.map((dept) => (
          <ContentCard key={dept.title} style={{ display: "grid", gap: "0.4rem" }}>
            <h3 style={{ fontSize: "1.08rem" }}>{dept.title}</h3>
            {dept.subtitle ? <div style={{ fontWeight: 600, fontSize: "0.9rem", color: "var(--website-primary)" }}>{dept.subtitle}</div> : null}
            {dept.description ? <p style={{ margin: 0, color: "var(--website-muted)", fontSize: "0.9rem" }}>{dept.description}</p> : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function ContactBranchDirectory({ config, style }: WebsiteSectionRenderProps<BranchDirCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="School Campuses" heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-3">
        {config.branches.map((branch) => (
          <ContentCard key={branch.name} style={{ display: "grid", gap: "0.45rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "1.125rem" }}>{branch.name}</h3>
              {branch.campusCode ? <span style={{ fontSize: "0.75rem", color: "var(--website-muted)" }}>{branch.campusCode}</span> : null}
            </div>
            {branch.address ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{branch.address}</p> : null}
            {branch.phone ? <div style={{ fontSize: "0.9rem" }}>Tel: {branch.phone}</div> : null}
            {branch.email ? <div style={{ fontSize: "0.9rem" }}>Email: {branch.email}</div> : null}
            {branch.directionsHref ? (
              <div style={{ marginTop: "0.4rem" }}>
                <WebsiteButton href={branch.directionsHref} label="Directions" variant="secondary" openInNewTab={branch.directionsHref.startsWith("https://")} />
              </div>
            ) : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function ContactInquiryLayout({ config, style, school }: WebsiteSectionRenderProps<ContactCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <ContentCard style={{ display: "grid", gap: "0.75rem" }}>
        <SectionHeading heading={config.heading} description={config.description} />
        <p style={{ margin: 0, color: "var(--website-muted)" }}>
          Verified campus inquiries can be directed to {config.email || school.email || "the school administration office"} during {config.officeHours || school.officeHours || "working hours"}. Live interactive form submission activates cleanly when Phase 14 CRM routing is enabled.
        </p>
      </ContentCard>
    </WebsiteSection>
  );
}

export function ContactMinimalCta({ config, style }: WebsiteSectionRenderProps<MinimalCtaCfg>) {
  return (
    <WebsiteSection style={{ ...style, background: "surface", spacing: "standard" }} ariaLabel={config.heading}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
        <div>
          <h2 className="ws-section-heading" style={{ marginBottom: "0.25rem" }}>{config.heading}</h2>
          {config.body || config.description ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{config.body || config.description}</p> : null}
        </div>
        {config.label && config.href ? <WebsiteButton href={config.href} label={config.label} variant="primary" /> : null}
      </div>
    </WebsiteSection>
  );
}

export function ContactCampusVisit({ config, style, school }: WebsiteSectionRenderProps<ContactCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <div className="ws-hero-split-grid">
        <div>
          <SectionHeading eyebrow="Campus Visits & Tours" heading={config.heading} description={config.description} />
          {config.mapNote ? <p style={{ color: "var(--website-muted)" }}>{config.mapNote}</p> : null}
        </div>
        <ContentCard style={{ display: "grid", gap: "0.5rem" }}>
          <strong>Visitor Information ({school.schoolName})</strong>
          <div>Visiting Hours: {config.officeHours || school.officeHours || "Monday – Friday"}</div>
          <div>Reception Phone: {config.phone || school.phone || "Configured in Directory"}</div>
          <div>Location: {config.address || school.address || "Main Campus"}</div>
        </ContentCard>
      </div>
    </WebsiteSection>
  );
}
