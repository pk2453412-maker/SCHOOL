"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  ExternalLink,
  Eye,
  Paintbrush,
  Sparkles,
} from "lucide-react";
import { SCHOOL_CMS_NAVIGATION_ITEMS } from "@arclivo/cms";
import type { ReactNode } from "react";
import type { SchoolWebsiteStatusCode } from "@/features/workspace/workspace-types";

export interface SchoolWebsiteShellStatus {
  status: SchoolWebsiteStatusCode;
  statusLabel: string;
  hasWebsite: boolean;
  liveUrl?: string | null;
  primaryHostname?: string | null;
}

const STATUS_STYLE: Record<SchoolWebsiteStatusCode, string> = {
  NOT_CREATED:
    "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  DRAFT:
    "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  PUBLISHED:
    "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  UNPUBLISHED_CHANGES:
    "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
  DOMAIN_PENDING:
    "border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-800 dark:bg-orange-950/60 dark:text-orange-300",
};

function resolveSectionLabel(pathname: string, basePath: string): string {
  const rel = pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname;
  if (!rel || rel === "/") return "Website Overview";
  if (rel.startsWith("/setup")) return "Website Setup Wizard";
  if (rel.startsWith("/pages")) return "Pages";
  if (rel.startsWith("/navigation")) return "Header, Footer & Navigation";
  if (rel.startsWith("/appearance")) return "Global Styles & Design";
  if (rel.startsWith("/templates")) return "Templates";
  if (rel.startsWith("/media")) return "Media Library";
  if (rel.startsWith("/preview")) return "Responsive Preview";
  if (rel.startsWith("/cms")) return "Content Management (CMS)";
  if (rel.startsWith("/seo")) return "SEO Management";
  if (rel.startsWith("/analytics")) return "Website Analytics";
  if (rel.startsWith("/publishing")) return "Publication & Releases";
  if (rel.startsWith("/versions")) return "Publication & Versions";
  if (rel.startsWith("/domains") || pathname.includes("/settings/domains")) return "Domains";
  return "Website Studio";
}

export function SchoolWebsiteShell({
  children,
  basePath = "/website",
  permissions,
  websiteStatus,
  currentSectionLabel,
}: {
  children: ReactNode;
  basePath?: "/website" | "/portal/website";
  permissions?: readonly string[];
  websiteStatus?: SchoolWebsiteShellStatus;
  currentSectionLabel?: string;
}) {
  const pathname = usePathname() || basePath;
  const allowedSet = permissions ? new Set(permissions) : null;

  const isVisualBuilder =
    pathname === `${basePath}/builder` || pathname.startsWith(`${basePath}/builder/`);

  if (isVisualBuilder) {
    return <>{children}</>;
  }

  const studioGroups: Array<{
    group: string;
    items: Array<{ id: string; label: string; href: string; perm?: string; exact?: boolean }>;
  }> = [
    {
      group: "Create",
      items: [
        { id: "ws-overview", label: "Overview", href: basePath, exact: true },
        { id: "ws-builder", label: "Visual Builder", href: `${basePath}/builder`, perm: "school.website.edit_content" },
        { id: "ws-pages", label: "Pages", href: `${basePath}/pages` },
        { id: "ws-nav", label: "Header & Nav", href: `${basePath}/navigation` },
        { id: "ws-appearance", label: "Global Styles", href: `${basePath}/appearance` },
        { id: "ws-templates", label: "Templates", href: `${basePath}/templates` },
      ],
    },
    {
      group: "Manage",
      items: [
        { id: "ws-cms", label: "CMS", href: `${basePath}/cms`, perm: "school.cms.view" },
        { id: "ws-media", label: "Media", href: `${basePath}/media` },
      ],
    },
    {
      group: "Grow",
      items: [
        { id: "ws-seo", label: "SEO", href: `${basePath}/seo`, perm: "school.website.manage_seo" },
        { id: "ws-analytics", label: "Analytics", href: `${basePath}/analytics`, perm: "school.website.view_analytics" },
      ],
    },
    {
      group: "Publish",
      items: [
        { id: "ws-domains", label: "Domains", href: `${basePath}/domains`, perm: "school.domains.view" },
        { id: "ws-versions", label: "Versions", href: `${basePath}/versions`, perm: "school.website.view_versions" },
        { id: "ws-publishing", label: "Publish", href: `${basePath}/publishing`, perm: "school.website.view" },
      ],
    },
  ];

  const isInCms = pathname === `${basePath}/cms` || pathname.startsWith(`${basePath}/cms/`);
  const cmsLinks = isInCms
    ? SCHOOL_CMS_NAVIGATION_ITEMS.filter((item) =>
        allowedSet ? allowedSet.has(item.permission) : true,
      ).map((item) => ({
        id: item.id,
        label: item.label,
        href: `${basePath}${item.hrefSuffix}`,
      }))
    : [];

  const sectionLabel = currentSectionLabel ?? resolveSectionLabel(pathname, basePath);

  return (
    <div className="flex min-h-full flex-col">
      <div className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <nav aria-label="Website breadcrumbs" className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Link href="/portal/dashboard" className="hover:text-foreground">
              Portal
            </Link>
            <ChevronRight className="size-3" aria-hidden="true" />
            <Link href={basePath} className="hover:text-foreground">
              Website
            </Link>
            {sectionLabel !== "Website Overview" ? (
              <>
                <ChevronRight className="size-3" aria-hidden="true" />
                <span className="font-medium text-foreground">{sectionLabel}</span>
              </>
            ) : null}
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            {websiteStatus ? (
              <span
                data-testid="website-shell-status"
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  STATUS_STYLE[websiteStatus.status]
                }`}
              >
                {websiteStatus.statusLabel}
              </span>
            ) : null}

            {websiteStatus && !websiteStatus.hasWebsite ? (
              <Link
                href={`${basePath}/setup`}
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground transition hover:opacity-90"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                Create Website
              </Link>
            ) : (
              <>
                <Link
                  href={`${basePath}/builder`}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground transition hover:opacity-90"
                >
                  <Paintbrush className="size-3.5" aria-hidden="true" />
                  Edit Website
                </Link>
                <Link
                  href={`${basePath}/preview`}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition hover:bg-muted"
                >
                  <Eye className="size-3.5" aria-hidden="true" />
                  Preview
                </Link>
              </>
            )}

            {websiteStatus?.liveUrl ? (
              <a
                href={websiteStatus.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 text-xs font-medium text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                View Live
              </a>
            ) : null}
          </div>
        </div>

        <nav
          aria-label="Website management sections"
          className="border-t border-border/60 bg-muted/20 px-4 py-1.5 sm:px-6"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-1.5">
            {studioGroups.map((grp, grpIdx) => {
              const visibleItems = grp.items.filter((item) =>
                !allowedSet || !item.perm ? true : allowedSet.has(item.perm),
              );
              if (visibleItems.length === 0) return null;
              return (
                <div key={grp.group} className="flex flex-wrap items-center gap-1">
                  {grpIdx > 0 ? (
                    <span className="mr-1.5 hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />
                  ) : null}
                  <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {grp.group}
                  </span>
                  {visibleItems.map((item) => {
                    const active = item.exact
                      ? pathname === item.href
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          active
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </nav>

        {cmsLinks.length > 0 ? (
          <nav
            aria-label="CMS collections"
            className="border-t border-border/50 bg-background/80 px-4 py-1.5 sm:px-6"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-1">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Collections
              </span>
              {cmsLinks.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`rounded-md px-2 py-0.5 text-xs transition ${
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
        ) : null}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
