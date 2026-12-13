"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SCHOOL_CMS_NAVIGATION_ITEMS } from "@arclivo/cms";
import type { ReactNode } from "react";

export function SchoolWebsiteShell({
  children,
  basePath = "/website",
  permissions,
}: {
  children: ReactNode;
  basePath?: "/website" | "/portal/website";
  permissions?: readonly string[];
}) {
  const pathname = usePathname() || basePath;
  const allowedSet = permissions ? new Set(permissions) : null;

  const isVisualBuilder =
    pathname === `${basePath}/builder` || pathname.startsWith(`${basePath}/builder/`);

  if (isVisualBuilder) {
    return <>{children}</>;
  }

  const studioLinks = [
    { id: "ws-overview", label: "Overview", href: basePath },
    { id: "ws-builder", label: "Visual Builder", href: `${basePath}/builder` },
    { id: "ws-pages", label: "Pages", href: `${basePath}/pages` },
    { id: "ws-templates", label: "Templates", href: `${basePath}/templates` },
    { id: "ws-appearance", label: "Theme", href: `${basePath}/appearance` },
    { id: "ws-media", label: "Media", href: `${basePath}/media` },
    { id: "ws-preview", label: "Preview", href: `${basePath}/preview` },
    { id: "ws-publishing", label: "Publishing", href: `${basePath}/publishing`, perm: "school.website.view" },
    { id: "ws-versions", label: "Versions", href: `${basePath}/versions`, perm: "school.website.view_versions" },
    { id: "ws-seo", label: "SEO", href: `${basePath}/seo`, perm: "school.website.manage_seo" },
    { id: "ws-analytics", label: "Analytics", href: `${basePath}/analytics`, perm: "school.website.view_analytics" },
    { id: "ws-domains", label: "Domains", href: "/portal/settings/domains", perm: "school.domains.view" },
  ].filter((link) => (!allowedSet || !link.perm ? true : allowedSet.has(link.perm)));

  const cmsLinks = SCHOOL_CMS_NAVIGATION_ITEMS.filter((item) =>
    allowedSet ? allowedSet.has(item.permission) : true,
  )
    .slice(0, 6)
    .map((item) => ({
      id: item.id,
      label: item.label,
      href: `${basePath}${item.hrefSuffix}`,
    }));

  return (
    <div className="flex flex-col">
      <nav
        aria-label="Website management sections"
        className="border-b border-border bg-muted/20 px-4 py-2"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-1.5">
          {studioLinks.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {cmsLinks.length > 0 && <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />}
          {cmsLinks.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`rounded-md px-2 py-1 text-xs transition ${
                  active
                    ? "bg-primary/15 font-medium text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
