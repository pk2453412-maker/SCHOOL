import type { ResolvedNavigationItem } from "../../navigation/navigation-engine";
import { resolveWebsiteMediaAsset } from "../../media/media-resolver";
import type {
  HeaderVariant,
  WebsiteHeaderConfig,
  WebsiteMediaMap,
  WebsiteSchoolPublicInfo,
} from "../../types";
import { WebsiteButton } from "../common/WebsiteButton";
import { WebsiteLink } from "../common/WebsiteLink";
import { HeaderDesktopNav, HeaderMobileDrawerControl } from "./HeaderInteractive";

export interface WebsiteHeaderProps {
  variant: HeaderVariant;
  config: WebsiteHeaderConfig;
  school: WebsiteSchoolPublicInfo;
  navigation: readonly ResolvedNavigationItem[];
  media?: WebsiteMediaMap;
}

function SchoolBrand({
  config,
  school,
  media,
  compact = false,
  inverse = false,
  roundedPill = false,
}: {
  config: WebsiteHeaderConfig;
  school: WebsiteSchoolPublicInfo;
  media?: WebsiteMediaMap;
  compact?: boolean;
  inverse?: boolean;
  roundedPill?: boolean;
}) {
  const showLogo = config.showLogo !== false;
  const showName = config.showSchoolName !== false;
  const logo = resolveWebsiteMediaAsset(media, config.logoAssetId ?? school.logoAssetId, {
    variant: "thumb",
    fallbackAlt: `${school.schoolName} logo`,
  });
  const initials = school.schoolName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  return (
    <WebsiteLink href="/" className="ws-brand" style={inverse ? { color: "#FFFFFF" } : undefined}>
      {showLogo ? (
        logo ? (
          <img
            src={logo.url}
            alt={logo.alt}
            width={compact ? 36 : 42}
            height={compact ? 36 : 42}
            className="ws-brand-img"
            style={{
              ...(compact ? { width: "36px", height: "36px" } : {}),
              ...(roundedPill ? { borderRadius: "9999px" } : {}),
            }}
          />
        ) : (
          <span
            className="ws-brand-mark"
            aria-hidden="true"
            style={{
              ...(compact ? { width: "36px", height: "36px", fontSize: "0.875rem" } : {}),
              ...(roundedPill ? { borderRadius: "9999px" } : {}),
            }}
          >
            {initials || "S"}
          </span>
        )
      ) : null}
      {showName ? (
        <span className="ws-brand-text">
          {school.schoolName}
        </span>
      ) : null}
    </WebsiteLink>
  );
}

export function WebsiteHeader({ variant, config, school, navigation, media }: WebsiteHeaderProps) {
  const sticky = config.sticky ?? (variant === "modern" || variant === "mega-menu");
  const cta = config.callToAction ?? { label: "Admissions", href: "/admissions" };
  const secondaryCta = config.secondaryCallToAction ?? { label: "Schedule Visit", href: "/contact" };
  const showLogin = config.showLoginLink !== false;
  const loginHref = config.loginHref ?? school.portalLoginHref ?? "/login";
  const loginLabel = config.loginLabel ?? "Portal Login";

  if (variant === "transparent") {
    return (
      <header
        className="ws-header"
        data-variant="transparent"
        data-sticky={String(sticky)}
        style={{
          backgroundColor: "rgba(15, 23, 42, 0.84)",
          color: "#FFFFFF",
          borderBottom: "1px solid rgba(255, 255, 255, 0.16)",
        }}
      >
        <div className="ws-container ws-header-inner">
          <SchoolBrand config={config} school={school} media={media} inverse />
          <HeaderDesktopNav items={navigation} linkStyle="inverse" />
          <div className="ws-header-actions">
            <div className="ws-header-desktop-cta" style={{ display: "flex", gap: "0.65rem" }}>
              {showLogin ? (
                <WebsiteLink href={loginHref} className="ws-nav-link" style={{ color: "#FFFFFF" }}>
                  {loginLabel}
                </WebsiteLink>
              ) : null}
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <div className="ws-header-tablet-cta">
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <HeaderMobileDrawerControl
              items={navigation}
              cta={cta}
              loginHref={loginHref}
              loginLabel={loginLabel}
              showLoginLink={showLogin}
            />
          </div>
        </div>
      </header>
    );
  }

  if (variant === "admission-focused") {
    return (
      <header className="ws-header" data-variant="admission-focused" data-sticky={String(sticky)}>
        <div className="ws-header-topbar">
          <div className="ws-container ws-header-topbar-inner">
            <span>{config.admissionBadgeText || "Admissions Information Open"}</span>
            <span>{config.announcement || school.tagline || school.schoolName}</span>
          </div>
        </div>
        <div className="ws-container ws-header-inner">
          <SchoolBrand config={config} school={school} media={media} />
          <HeaderDesktopNav items={navigation} />
          <div className="ws-header-actions">
            <div className="ws-header-desktop-cta" style={{ display: "flex", gap: "0.55rem" }}>
              <WebsiteButton href={secondaryCta.href} label={secondaryCta.label} variant="secondary" />
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <div className="ws-header-tablet-cta">
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <HeaderMobileDrawerControl
              items={navigation}
              cta={cta}
              secondaryCta={secondaryCta}
              loginHref={loginHref}
              loginLabel={loginLabel}
              showLoginLink={showLogin}
            />
          </div>
        </div>
      </header>
    );
  }

  if (variant === "top-contact") {
    return (
      <header className="ws-header" data-variant="top-contact" data-sticky={String(sticky)}>
        <div className="ws-header-topbar">
          <div className="ws-container ws-header-topbar-inner">
            <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
              {(config.topBarPhone || school.phone) ? <span>Phone: {config.topBarPhone || school.phone}</span> : null}
              {(config.topBarEmail || school.email) ? <span>Email: {config.topBarEmail || school.email}</span> : null}
              {(config.topBarHours || school.officeHours) ? <span>Hours: {config.topBarHours || school.officeHours}</span> : null}
            </div>
            {showLogin ? (
              <WebsiteLink href={loginHref} style={{ color: "#FFFFFF", fontWeight: 600 }}>
                {loginLabel}
              </WebsiteLink>
            ) : null}
          </div>
        </div>
        <div className="ws-container ws-header-inner">
          <SchoolBrand config={config} school={school} media={media} />
          <HeaderDesktopNav items={navigation} />
          <div className="ws-header-actions">
            <div className="ws-header-desktop-cta">
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <div className="ws-header-tablet-cta">
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <HeaderMobileDrawerControl
              items={navigation}
              cta={cta}
              loginHref={loginHref}
              loginLabel={loginLabel}
              showLoginLink={showLogin}
            />
          </div>
        </div>
      </header>
    );
  }

  if (variant === "split-nav") {
    const midpoint = Math.ceil(navigation.length / 2);
    const leftNav = navigation.slice(0, midpoint);
    const rightNav = navigation.slice(midpoint);
    return (
      <header className="ws-header" data-variant="split-nav" data-sticky={String(sticky)}>
        <div className="ws-container ws-header-inner">
          <HeaderDesktopNav items={leftNav} />
          <div className="ws-header-split-brand">
            <SchoolBrand config={config} school={school} media={media} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexShrink: 0 }}>
            <HeaderDesktopNav items={rightNav} />
            <div className="ws-header-actions">
              <div className="ws-header-desktop-cta" style={{ display: "flex", gap: "0.5rem" }}>
                <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
              </div>
              <div className="ws-header-tablet-cta">
                <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
              </div>
              <HeaderMobileDrawerControl
                items={navigation}
                cta={cta}
                loginHref={loginHref}
                loginLabel={loginLabel}
                showLoginLink={showLogin}
              />
            </div>
          </div>
        </div>
      </header>
    );
  }

  if (variant === "kindergarten") {
    return (
      <header
        className="ws-header"
        data-variant="kindergarten"
        data-sticky={String(sticky)}
        style={{ borderBottom: "3px solid var(--website-accent, #F59E0B)" }}
      >
        {config.announcement ? (
          <div
            className="ws-header-topbar"
            style={{ backgroundColor: "var(--website-accent, #F59E0B)", color: "var(--website-accent-fg, #0F172A)" }}
          >
            <div className="ws-container" style={{ textAlign: "center", fontWeight: 600 }}>
              {config.announcement}
            </div>
          </div>
        ) : null}
        <div className="ws-container ws-header-inner">
          <SchoolBrand config={config} school={school} media={media} roundedPill />
          <HeaderDesktopNav items={navigation} linkStyle="pill" />
          <div className="ws-header-actions">
            <div className="ws-header-desktop-cta" style={{ display: "flex", gap: "0.5rem" }}>
              {showLogin ? <WebsiteButton href={loginHref} label={loginLabel} variant="secondary" /> : null}
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <div className="ws-header-tablet-cta">
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <HeaderMobileDrawerControl
              items={navigation}
              cta={cta}
              loginHref={loginHref}
              loginLabel={loginLabel}
              showLoginLink={showLogin}
            />
          </div>
        </div>
      </header>
    );
  }

  if (variant === "mega-menu") {
    return (
      <header className="ws-header" data-variant="mega-menu" data-sticky={String(sticky)}>
        {config.megaMenuHighlight || config.announcement ? (
          <div className="ws-header-topbar">
            <div className="ws-container ws-header-topbar-inner">
              <span>{config.megaMenuHighlight || config.announcement}</span>
              <span>{school.email || school.phone || ""}</span>
            </div>
          </div>
        ) : null}
        <div className="ws-container ws-header-inner">
          <SchoolBrand config={config} school={school} media={media} />
          <HeaderDesktopNav items={navigation} megaMenu />
          <div className="ws-header-actions">
            <div className="ws-header-desktop-cta" style={{ display: "flex", gap: "0.65rem" }}>
              {showLogin ? <WebsiteButton href={loginHref} label={loginLabel} variant="secondary" /> : null}
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <div className="ws-header-tablet-cta">
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <HeaderMobileDrawerControl
              items={navigation}
              cta={cta}
              loginHref={loginHref}
              loginLabel={loginLabel}
              showLoginLink={showLogin}
            />
          </div>
        </div>
      </header>
    );
  }

  if (variant === "academic") {
    return (
      <header className="ws-header" data-variant="academic" data-sticky={String(sticky)}>
        <div className="ws-header-topbar">
          <div className="ws-container ws-header-topbar-inner">
            <span>
              {config.announcement || school.tagline || `${school.schoolName} · Official Website`}
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
              {(config.topBarPhone || school.phone) ? <span>Tel: {config.topBarPhone || school.phone}</span> : null}
              {(config.topBarEmail || school.email) ? <span>Email: {config.topBarEmail || school.email}</span> : null}
              {(config.topBarHours || school.officeHours) ? <span>{config.topBarHours || school.officeHours}</span> : null}
            </div>
          </div>
        </div>
        <div className="ws-container ws-header-inner">
          <SchoolBrand config={config} school={school} media={media} />
          <div className="ws-header-actions">
            <div className="ws-header-desktop-cta" style={{ display: "flex", gap: "0.65rem" }}>
              {showLogin ? <WebsiteButton href={loginHref} label={loginLabel} variant="secondary" /> : null}
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <div className="ws-header-tablet-cta">
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <HeaderMobileDrawerControl
              items={navigation}
              cta={cta}
              loginHref={loginHref}
              loginLabel={loginLabel}
              showLoginLink={showLogin}
            />
          </div>
        </div>
        <div className="ws-header-nav-row ws-header-nav-desktop">
          <div className="ws-container">
            <HeaderDesktopNav items={navigation} />
          </div>
        </div>
      </header>
    );
  }

  if (variant === "modern") {
    return (
      <header className="ws-header" data-variant="modern" data-sticky={String(sticky)}>
        {config.announcement ? (
          <div className="ws-header-topbar">
            <div className="ws-container" style={{ textAlign: "center" }}>
              {config.announcement}
            </div>
          </div>
        ) : null}
        <div className="ws-container ws-header-inner">
          <SchoolBrand config={config} school={school} media={media} compact />
          <HeaderDesktopNav items={navigation} centered />
          <div className="ws-header-actions">
            <div className="ws-header-desktop-cta" style={{ display: "flex", gap: "0.65rem" }}>
              {showLogin ? <WebsiteButton href={loginHref} label={loginLabel} variant="secondary" /> : null}
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <div className="ws-header-tablet-cta">
              <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
            </div>
            <HeaderMobileDrawerControl
              items={navigation}
              cta={cta}
              loginHref={loginHref}
              loginLabel={loginLabel}
              showLoginLink={showLogin}
            />
          </div>
        </div>
      </header>
    );
  }

  if (variant === "minimal") {
    return (
      <header className="ws-header" data-variant="minimal" data-sticky={String(sticky)}>
        <div className="ws-container ws-header-inner" style={{ minHeight: "66px" }}>
          <SchoolBrand config={config} school={school} media={media} compact />
          <HeaderDesktopNav items={navigation} />
          <div className="ws-header-actions">
            {showLogin ? (
              <div className="ws-header-desktop-cta">
                <WebsiteLink href={loginHref} className="ws-nav-link">
                  {loginLabel}
                </WebsiteLink>
              </div>
            ) : null}
            <HeaderMobileDrawerControl
              items={navigation}
              loginHref={loginHref}
              loginLabel={loginLabel}
              showLoginLink={showLogin}
            />
          </div>
        </div>
      </header>
    );
  }

  // Classic header
  return (
    <header className="ws-header" data-variant="classic" data-sticky={String(sticky)}>
      {config.announcement ? (
        <div className="ws-header-topbar">
          <div className="ws-container" style={{ textAlign: "center" }}>
            {config.announcement}
          </div>
        </div>
      ) : null}
      <div className="ws-container ws-header-inner">
        <SchoolBrand config={config} school={school} media={media} />
        <HeaderDesktopNav items={navigation} />
        <div className="ws-header-actions">
          <div className="ws-header-desktop-cta" style={{ display: "flex", gap: "0.65rem" }}>
            {showLogin ? (
              <WebsiteLink href={loginHref} className="ws-nav-link">
                {loginLabel}
              </WebsiteLink>
            ) : null}
            <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
          </div>
          <div className="ws-header-tablet-cta">
            <WebsiteButton href={cta.href} label={cta.label} variant="primary" />
          </div>
          <HeaderMobileDrawerControl
            items={navigation}
            cta={cta}
            loginHref={loginHref}
            loginLabel={loginLabel}
            showLoginLink={showLogin}
          />
        </div>
      </div>
    </header>
  );
}
