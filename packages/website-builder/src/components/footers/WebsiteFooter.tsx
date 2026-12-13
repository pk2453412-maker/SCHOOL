import type { ResolvedNavigationItem } from "../../navigation/navigation-engine";
import { resolveWebsiteMediaAsset } from "../../media/media-resolver";
import type {
  FooterVariant,
  WebsiteFooterConfig,
  WebsiteMediaMap,
  WebsiteSchoolPublicInfo,
} from "../../types";
import { WebsiteButton } from "../common/WebsiteButton";
import { WebsiteLink } from "../common/WebsiteLink";

export interface WebsiteFooterProps {
  variant: FooterVariant;
  config: WebsiteFooterConfig;
  school: WebsiteSchoolPublicInfo;
  navigation: readonly ResolvedNavigationItem[];
  media?: WebsiteMediaMap;
}

export function WebsiteFooter({
  variant,
  config,
  school,
  navigation,
  media,
}: WebsiteFooterProps) {
  const logo = resolveWebsiteMediaAsset(media, school.logoAssetId, {
    variant: "thumb",
    fallbackAlt: `${school.schoolName} logo`,
  });
  const address = config.address || school.address || null;
  const phone = config.phone || school.phone || null;
  const email = config.email || school.email || null;
  const officeHours = config.officeHours || school.officeHours || null;
  const showContact = config.showContactDetails !== false;
  const showAddress = config.showAddress !== false;
  const showHours = config.showOfficeHours !== false;
  const footerLinks = config.links && config.links.length > 0 ? config.links : navigation;
  const privacyHref = config.privacyPolicyHref || "/privacy-policy";
  const disclosureHref = config.mandatoryDisclosureHref || "/mandatory-disclosure";
  const copyrightText =
    config.copyrightText || `© ${new Date().getFullYear()} ${school.schoolName}. All rights reserved.`;

  const brandBlock = (
    <div style={{ display: "grid", gap: "0.75rem", alignContent: "start" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
        {logo ? (
          <img
            src={logo.url}
            alt={logo.alt}
            width={36}
            height={36}
            style={{ width: "36px", height: "36px", objectFit: "contain", borderRadius: "0.375rem" }}
          />
        ) : null}
        <strong style={{ fontSize: "1.05rem" }}>{school.schoolName}</strong>
      </div>
      {config.description ? (
        <p style={{ margin: 0, fontSize: "0.9rem", opacity: 0.86, maxWidth: "38ch" }}>
          {config.description}
        </p>
      ) : null}
      {config.socialLinks && config.socialLinks.length > 0 ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", fontSize: "0.875rem" }}>
          {config.socialLinks.map((social) => (
            <WebsiteLink key={`${social.platform}-${social.href}`} href={social.href} openInNewTab>
              {social.label}
            </WebsiteLink>
          ))}
        </div>
      ) : null}
    </div>
  );

  const contactBlock = (
    <div style={{ display: "grid", gap: "0.45rem", fontSize: "0.9rem", alignContent: "start" }}>
      <strong style={{ fontSize: "0.95rem", marginBottom: "0.25rem" }}>Campus Contact</strong>
      {showAddress && address ? <p style={{ margin: 0, opacity: 0.88 }}>{address}</p> : null}
      {showContact && phone ? <p style={{ margin: 0, opacity: 0.88 }}>Tel: {phone}</p> : null}
      {showContact && email ? <p style={{ margin: 0, opacity: 0.88 }}>Email: {email}</p> : null}
      {showHours && officeHours ? <p style={{ margin: 0, opacity: 0.88 }}>Hours: {officeHours}</p> : null}
      {!address && !phone && !email && !officeHours ? (
        <p style={{ margin: 0, opacity: 0.75 }}>Public contact details are not configured yet.</p>
      ) : null}
    </div>
  );

  const legalBar = (
    <div className="ws-footer-bottom">
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
        <span>{copyrightText}</span>
        {config.showPlatformBranding !== false ? (
          <span style={{ opacity: 0.78 }}>Powered by Arclivo School Cloud</span>
        ) : null}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
        <WebsiteLink href={privacyHref}>Privacy Policy</WebsiteLink>
        <WebsiteLink href={disclosureHref}>Mandatory Disclosure</WebsiteLink>
      </div>
    </div>
  );

  if (variant === "large-premium") {
    return (
      <footer className="ws-footer" data-variant="large-premium" style={{ paddingBlock: "4.5rem 2.25rem" }}>
        <div className="ws-container">
          <div style={{ paddingBottom: "2rem", marginBottom: "2rem", borderBottom: "1px solid rgba(255, 255, 255, 0.16)", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
            <div style={{ fontSize: "1.25rem", fontWeight: 700 }}>{school.schoolName}</div>
            <WebsiteButton href="/admissions" label="Explore Admissions" variant="primary" />
          </div>
          <div className="ws-footer-grid">
            {brandBlock}
            <div>
              <strong style={{ display: "block", marginBottom: "0.75rem" }}>Institution</strong>
              <nav aria-label="Footer institution links" style={{ display: "grid", gap: "0.4rem", fontSize: "0.9rem" }}>
                {footerLinks.slice(0, 5).map((item) => (
                  <WebsiteLink key={`${item.label}-${item.href}`} href={item.href}>{item.label}</WebsiteLink>
                ))}
              </nav>
            </div>
            <div>
              <strong style={{ display: "block", marginBottom: "0.75rem" }}>Campus Life</strong>
              <nav aria-label="Campus links" style={{ display: "grid", gap: "0.4rem", fontSize: "0.9rem" }}>
                <WebsiteLink href="/facilities">Facilities</WebsiteLink>
                <WebsiteLink href="/gallery">Campus Gallery</WebsiteLink>
                <WebsiteLink href="/academics">Academics</WebsiteLink>
                <WebsiteLink href="/contact">Contact Us</WebsiteLink>
              </nav>
            </div>
            {contactBlock}
          </div>
          {legalBar}
        </div>
      </footer>
    );
  }

  if (variant === "admission-cta") {
    return (
      <footer className="ws-footer" data-variant="admission-cta">
        <div className="ws-container">
          <div
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.08)",
              border: "1px solid rgba(255, 255, 255, 0.2)",
              borderRadius: "var(--website-radius, 0.75rem)",
              padding: "1.5rem",
              marginBottom: "2.25rem",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "1rem",
            }}
          >
            <div>
              <strong style={{ fontSize: "1.15rem", display: "block" }}>
                {config.admissionBannerTitle || `Interested in joining ${school.schoolName}?`}
              </strong>
              <span style={{ opacity: 0.85, fontSize: "0.9rem" }}>
                Review admissions details, eligibility, and campus visit timings.
              </span>
            </div>
            <WebsiteButton
              href={config.admissionBannerHref || "/admissions"}
              label="View Admissions"
              variant="primary"
            />
          </div>
          <div className="ws-grid ws-grid-3">
            {brandBlock}
            <div>
              <strong style={{ display: "block", marginBottom: "0.75rem" }}>Quick Links</strong>
              <nav aria-label="Footer navigation" style={{ display: "grid", gap: "0.4rem", fontSize: "0.9rem" }}>
                {footerLinks.slice(0, 6).map((item) => (
                  <WebsiteLink key={`${item.label}-${item.href}`} href={item.href}>{item.label}</WebsiteLink>
                ))}
              </nav>
            </div>
            {contactBlock}
          </div>
          {legalBar}
        </div>
      </footer>
    );
  }

  if (variant === "social-focused") {
    return (
      <footer className="ws-footer" data-variant="social-focused">
        <div className="ws-container">
          <div className="ws-grid ws-grid-3">
            {brandBlock}
            <div style={{ display: "grid", gap: "0.5rem", alignContent: "start" }}>
              <strong style={{ fontSize: "0.95rem" }}>{config.socialHeadline || "Connect Online"}</strong>
              <nav aria-label="Official school channels" style={{ display: "grid", gap: "0.4rem", fontSize: "0.9rem" }}>
                {config.socialLinks && config.socialLinks.length > 0 ? (
                  config.socialLinks.map((social) => (
                    <WebsiteLink key={`${social.platform}-${social.href}`} href={social.href} openInNewTab>
                      {social.label} ({social.platform})
                    </WebsiteLink>
                  ))
                ) : (
                  <span style={{ opacity: 0.78 }}>Official social channel links can be configured in Website Settings.</span>
                )}
              </nav>
            </div>
            {contactBlock}
          </div>
          {legalBar}
        </div>
      </footer>
    );
  }

  if (variant === "kindergarten") {
    return (
      <footer
        className="ws-footer"
        data-variant="kindergarten"
        style={{ borderTop: "4px solid var(--website-accent, #F59E0B)" }}
      >
        <div className="ws-container">
          <div className="ws-grid ws-grid-3">
            {brandBlock}
            <div>
              <strong style={{ display: "block", marginBottom: "0.75rem" }}>Parent Resources</strong>
              <nav aria-label="Parent navigation" style={{ display: "grid", gap: "0.4rem", fontSize: "0.9rem" }}>
                {footerLinks.slice(0, 6).map((item) => (
                  <WebsiteLink key={`${item.label}-${item.href}`} href={item.href}>{item.label}</WebsiteLink>
                ))}
              </nav>
            </div>
            {contactBlock}
          </div>
          {legalBar}
        </div>
      </footer>
    );
  }

  if (variant === "newsletter-ready") {
    return (
      <footer className="ws-footer" data-variant="newsletter-ready">
        <div className="ws-container">
          <div className="ws-footer-grid">
            {brandBlock}
            <div>
              <strong style={{ display: "block", marginBottom: "0.75rem" }}>Navigation</strong>
              <nav aria-label="Footer navigation" style={{ display: "grid", gap: "0.4rem", fontSize: "0.9rem" }}>
                {footerLinks.slice(0, 6).map((item) => (
                  <WebsiteLink key={`${item.label}-${item.href}`} href={item.href}>{item.label}</WebsiteLink>
                ))}
              </nav>
            </div>
            {contactBlock}
            <div style={{ display: "grid", gap: "0.5rem", alignContent: "start", padding: "1rem", borderRadius: "var(--website-radius, 0.75rem)", backgroundColor: "rgba(255, 255, 255, 0.08)" }}>
              <strong>{config.newsletterHeadline || "School Bulletins"}</strong>
              <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.85 }}>
                {config.newsletterNotice || "Circulars and official term bulletins are posted on the announcements page. Interactive email subscription activates in the next portal update."}
              </p>
              <WebsiteLink href="/contact" style={{ fontSize: "0.875rem", textDecoration: "underline" }}>
                Contact Administration
              </WebsiteLink>
            </div>
          </div>
          {legalBar}
        </div>
      </footer>
    );
  }

  if (variant === "split-layout") {
    return (
      <footer className="ws-footer" data-variant="split-layout">
        <div className="ws-container">
          <div className="ws-grid ws-grid-2" style={{ alignItems: "start" }}>
            <div style={{ display: "grid", gap: "1rem" }}>
              <strong style={{ fontSize: "1.35rem" }}>{school.schoolName}</strong>
              {config.description ? (
                <p style={{ margin: 0, opacity: 0.86, maxWidth: "46ch" }}>{config.description}</p>
              ) : null}
            </div>
            <div className="ws-grid ws-grid-2">
              <nav aria-label="Footer directory" style={{ display: "grid", gap: "0.4rem", fontSize: "0.9rem" }}>
                {footerLinks.slice(0, 6).map((item) => (
                  <WebsiteLink key={`${item.label}-${item.href}`} href={item.href}>{item.label}</WebsiteLink>
                ))}
              </nav>
              {contactBlock}
            </div>
          </div>
          {legalBar}
        </div>
      </footer>
    );
  }

  if (variant === "modern") {
    return (
      <footer className="ws-footer" data-variant="modern">
        <div className="ws-container">
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "1.5rem" }}>
            {brandBlock}
            <nav aria-label="Footer navigation" style={{ display: "flex", flexWrap: "wrap", gap: "1rem 1.5rem", fontSize: "0.9375rem" }}>
              {footerLinks.map((item) => (
                <WebsiteLink key={`${item.label}-${item.href}`} href={item.href}>
                  {item.label}
                </WebsiteLink>
              ))}
            </nav>
          </div>
          {legalBar}
        </div>
      </footer>
    );
  }

  if (variant === "contact") {
    return (
      <footer className="ws-footer" data-variant="contact">
        <div className="ws-container">
          <div className="ws-grid ws-grid-3">
            {brandBlock}
            {contactBlock}
            <div style={{ display: "grid", gap: "0.5rem", alignContent: "start" }}>
              <strong style={{ fontSize: "0.95rem", marginBottom: "0.25rem" }}>Quick Links</strong>
              <nav aria-label="Footer navigation" style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                {footerLinks.slice(0, 8).map((item) => (
                  <WebsiteLink key={`${item.label}-${item.href}`} href={item.href}>
                    {item.label}
                  </WebsiteLink>
                ))}
              </nav>
            </div>
          </div>
          {legalBar}
        </div>
      </footer>
    );
  }

  if (variant === "academic") {
    return (
      <footer className="ws-footer" data-variant="academic">
        <div className="ws-container">
          <div className="ws-footer-grid">
            {brandBlock}
            <div>
              <strong style={{ display: "block", marginBottom: "0.75rem" }}>Academics & Admissions</strong>
              <nav aria-label="Academic footer links" style={{ display: "grid", gap: "0.4rem", fontSize: "0.9rem" }}>
                {footerLinks.slice(0, 5).map((item) => (
                  <WebsiteLink key={`${item.label}-${item.href}`} href={item.href}>
                    {item.label}
                  </WebsiteLink>
                ))}
              </nav>
            </div>
            <div>
              <strong style={{ display: "block", marginBottom: "0.75rem" }}>Public Disclosures</strong>
              <nav aria-label="Disclosure footer links" style={{ display: "grid", gap: "0.4rem", fontSize: "0.9rem" }}>
                <WebsiteLink href={mandatoryHrefOrDefault(disclosureHref)}>Mandatory Disclosure</WebsiteLink>
                <WebsiteLink href={privacyHref}>Privacy Policy</WebsiteLink>
                <WebsiteLink href="/admissions">Admissions Information</WebsiteLink>
                <WebsiteLink href="/contact">Campus Directory</WebsiteLink>
              </nav>
            </div>
            {contactBlock}
          </div>
          {legalBar}
        </div>
      </footer>
    );
  }

  // Classic multi-column footer
  const columns =
    config.columns && config.columns.length > 0
      ? config.columns
      : [
          {
            title: "Explore",
            links: footerLinks.slice(0, 5),
          },
          {
            title: "Admissions & Campus",
            links: [
              { label: "Admissions", href: "/admissions" },
              { label: "Facilities", href: "/facilities" },
              { label: "Gallery", href: "/gallery" },
              { label: "Contact", href: "/contact" },
            ],
          },
        ];

  return (
    <footer className="ws-footer" data-variant="classic">
      <div className="ws-container">
        <div className="ws-footer-grid">
          {brandBlock}
          {columns.slice(0, 2).map((col) => (
            <div key={col.title}>
              <strong style={{ display: "block", marginBottom: "0.75rem" }}>{col.title}</strong>
              <nav aria-label={col.title} style={{ display: "grid", gap: "0.4rem", fontSize: "0.9rem" }}>
                {col.links.map((item) => (
                  <WebsiteLink key={`${item.label}-${item.href}`} href={item.href}>
                    {item.label}
                  </WebsiteLink>
                ))}
              </nav>
            </div>
          ))}
          {contactBlock}
        </div>
        {legalBar}
      </div>
    </footer>
  );
}

function mandatoryHrefOrDefault(href: string) {
  return href || "/mandatory-disclosure";
}
