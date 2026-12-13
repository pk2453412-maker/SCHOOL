import type { ReactNode } from "react";
import { resolvePageLayout } from "../layouts/layout-engine";
import type { ResolvedNavigationItem } from "../navigation/navigation-engine";
import type { PageLayoutKey, WebsiteSchoolPublicInfo } from "../types";
import { WebsiteContainer } from "../components/common/WebsiteContainer";
import { WebsiteLink } from "../components/common/WebsiteLink";

export function LayoutRenderer({
  layout,
  pageTitle,
  navigation,
  school,
  children,
}: {
  layout: PageLayoutKey;
  pageTitle: string;
  navigation: readonly ResolvedNavigationItem[];
  school: WebsiteSchoolPublicInfo;
  children: ReactNode;
}) {
  const layoutDef = resolvePageLayout(layout);

  if (layoutDef.hasSidebar) {
    return (
      <main id="website-main" className={`ws-main ${layoutDef.mainClass}`} data-layout={layoutDef.key}>
        <WebsiteContainer width="wide">
          <div className="ws-sidebar-shell">
            <div style={{ minWidth: 0 }}>{children}</div>
            <aside className="ws-sidebar-aside" aria-label={`${pageTitle} sidebar`}>
              <div>
                <span className="ws-eyebrow" style={{ marginBottom: "0.35rem" }}>Explore Pages</span>
                <nav aria-label="Quick page navigation" style={{ display: "grid", gap: "0.35rem" }}>
                  {navigation.map((item) => (
                    <WebsiteLink
                      key={`${item.label}-${item.href}`}
                      href={item.href}
                      className="ws-nav-link"
                      ariaCurrent={item.isActive ? "page" : undefined}
                    >
                      {item.label}
                    </WebsiteLink>
                  ))}
                </nav>
              </div>
              <div style={{ borderTop: "1px solid var(--website-border, #cbd5e1)", paddingTop: "1rem", display: "grid", gap: "0.35rem", fontSize: "0.875rem" }}>
                <strong>{school.schoolName}</strong>
                {school.phone ? <span>Tel: {school.phone}</span> : null}
                {school.email ? <span>Email: {school.email}</span> : null}
                {school.officeHours ? <span>Hours: {school.officeHours}</span> : null}
              </div>
            </aside>
          </div>
        </WebsiteContainer>
      </main>
    );
  }

  if (layout === "narrow") {
    return (
      <main id="website-main" className={`ws-main ${layoutDef.mainClass}`} data-layout={layoutDef.key}>
        <WebsiteContainer width="narrow">{children}</WebsiteContainer>
      </main>
    );
  }

  return (
    <main id="website-main" className={`ws-main ${layoutDef.mainClass}`} data-layout={layoutDef.key}>
      {children}
    </main>
  );
}
