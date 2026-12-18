"use client";

import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  Globe2,
  Lock,
  Paintbrush,
  Sparkles,
  Star,
} from "lucide-react";
import type { SchoolWebsiteSidebarSummary } from "@/features/workspace/workspace-types";
import type { NavigationResolutionSection } from "./erp-module-registry";
import { getERPIconComponent } from "./erp-icon-registry";

const WEBSITE_STATUS_BADGE_STYLES: Record<string, string> = {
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

const WEBSITE_STATUS_DOT_STYLES: Record<string, string> = {
  NOT_CREATED: "bg-slate-500",
  DRAFT: "bg-amber-500",
  PUBLISHED: "bg-emerald-500",
  UNPUBLISHED_CHANGES: "bg-blue-500",
  DOMAIN_PENDING: "bg-orange-500",
};

function isNavItemActive(currentPath: string, href: string): boolean {
  if (href === "/portal/website") {
    return currentPath === "/portal/website" || currentPath === "/website";
  }
  return (
    currentPath === href ||
    (href !== "/portal" && href !== "/portal/dashboard" && currentPath.startsWith(`${href}/`))
  );
}

export function ModuleNavigationGroup({
  section,
  currentPath,
  collapsed,
  expanded,
  onToggleExpand,
  favoriteKeys,
  onToggleFavorite,
  onNavigate,
  websiteSummary,
}: {
  section: NavigationResolutionSection;
  currentPath: string;
  collapsed: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  favoriteKeys: ReadonlySet<string>;
  onToggleFavorite?: (moduleKey: string) => void;
  onNavigate?: () => void;
  websiteSummary?: SchoolWebsiteSidebarSummary;
}) {
  const isWebsiteSection = section.id === "website";
  const hasSubGroups =
    isWebsiteSection && !collapsed && section.items.some((item) => Boolean(item.subGroup));

  const subGroupedItems = hasSubGroups
    ? (["Create", "Manage", "Grow", "Publish"] as const)
        .map((sub) => ({
          label: sub,
          items: section.items.filter((item) => item.subGroup === sub),
        }))
        .filter((group) => group.items.length > 0)
    : [{ label: null as string | null, items: section.items }];

  const renderItem = (item: NavigationResolutionSection["items"][number]) => {
    const Icon = getERPIconComponent(item.erpIcon);
    const active = isNavItemActive(currentPath, item.href);
    const isRestricted = item.availability === "SUBSCRIPTION_RESTRICTED";
    const isFav = favoriteKeys.has(item.key);
    const itemSpacing = collapsed
      ? "justify-center px-1.5 py-1.5 text-xs"
      : isWebsiteSection
        ? "min-h-9 px-3 py-2 text-[13px]"
        : "px-2.5 py-1.5 text-xs";

    return (
      <li key={item.key} className="group flex items-center gap-0.5">
        <Link
          href={isRestricted ? "/portal/billing" : item.href}
          onClick={onNavigate}
          title={
            collapsed
              ? `${item.subGroup ? `${item.subGroup} · ` : ""}${item.label}`
              : isRestricted
                ? "Included in higher plan — view billing"
                : undefined
          }
          aria-current={active ? "page" : undefined}
          className={`focus-visible:ring-primary/50 flex min-w-0 flex-1 items-center gap-2.5 rounded-md font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none ${itemSpacing} ${
            active
              ? isWebsiteSection
                ? "bg-primary/10 text-primary ring-primary/20 ring-1 ring-inset"
                : "bg-primary/10 text-primary"
              : isRestricted
                ? "text-muted-foreground/75 hover:bg-muted/60"
                : "text-foreground/85 hover:bg-muted hover:text-foreground"
          }`}
        >
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {isRestricted && (
                <Lock aria-hidden="true" className="size-3 shrink-0 text-amber-500" />
              )}
              {item.badge && !isRestricted && (
                <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[10px]">
                  {item.badge}
                </span>
              )}
            </>
          )}
        </Link>
        {!collapsed && !isRestricted && item.accessible && onToggleFavorite && (
          <button
            type="button"
            aria-label={
              isFav ? `Remove ${item.label} from favorites` : `Pin ${item.label} to favorites`
            }
            onClick={() => onToggleFavorite(item.key)}
            className={`text-muted-foreground rounded p-1 transition hover:text-amber-500 ${
              isFav
                ? "text-amber-500 opacity-100"
                : "opacity-0 group-hover:opacity-100 focus:opacity-100"
            }`}
          >
            <Star className="size-3" fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-1">
      {!collapsed && (
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          className="text-muted-foreground hover:text-foreground flex w-full items-center justify-between rounded px-2 py-1 text-[11px] font-semibold tracking-wider uppercase"
        >
          <span className="truncate">{section.label}</span>
          {expanded ? (
            <ChevronDown className="size-3 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="size-3 shrink-0" aria-hidden="true" />
          )}
        </button>
      )}

      {isWebsiteSection && !collapsed && expanded && websiteSummary ? (
        <div className="border-primary/15 bg-card mx-1 mb-2 overflow-hidden rounded-xl border shadow-sm">
          <div className="space-y-2.5 p-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-[11px] font-semibold">
                <Globe2 aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="truncate">Status</span>
              </span>
              <span
                data-testid="sidebar-website-status"
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-semibold ${
                  WEBSITE_STATUS_BADGE_STYLES[websiteSummary.status] ??
                  WEBSITE_STATUS_BADGE_STYLES.DRAFT
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`size-1.5 rounded-full ${WEBSITE_STATUS_DOT_STYLES[websiteSummary.status] ?? WEBSITE_STATUS_DOT_STYLES.DRAFT}`}
                />
                {websiteSummary.statusLabel}
              </span>
            </div>

            {websiteSummary.hasWebsite && (
              <div
                className="bg-muted/45 text-muted-foreground flex min-w-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px]"
                title={
                  websiteSummary.primaryHostname ?? websiteSummary.websiteName ?? "School website"
                }
              >
                <span className="min-w-0 flex-1 truncate">
                  {websiteSummary.primaryHostname ?? websiteSummary.websiteName ?? "School website"}
                </span>
                <span className="text-muted-foreground/80 shrink-0 text-[10px]">
                  {websiteSummary.pagesCount} {websiteSummary.pagesCount === 1 ? "page" : "pages"}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {!websiteSummary.hasWebsite ? (
                <Link
                  href="/portal/website/setup"
                  onClick={onNavigate}
                  className="bg-primary text-primary-foreground focus-visible:ring-primary/50 col-span-2 inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-semibold shadow-sm transition hover:brightness-110 focus-visible:ring-2 focus-visible:outline-none"
                >
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  <span>Create website</span>
                </Link>
              ) : (
                <>
                  <Link
                    href="/portal/website/builder"
                    onClick={onNavigate}
                    title="Edit website design and content"
                    className="bg-primary text-primary-foreground focus-visible:ring-primary/50 inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-semibold shadow-sm transition hover:brightness-110 focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <Paintbrush className="size-3.5" aria-hidden="true" />
                    <span>Edit site</span>
                  </Link>
                  <Link
                    href="/portal/website/preview"
                    onClick={onNavigate}
                    title="Preview draft website"
                    className="border-border bg-background text-foreground hover:bg-muted focus-visible:ring-primary/50 inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-xs font-semibold transition focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <Eye className="size-3.5" aria-hidden="true" />
                    <span>Preview</span>
                  </Link>
                </>
              )}
              {websiteSummary.liveUrl ? (
                <a
                  href={websiteSummary.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`View live website (${websiteSummary.primaryHostname ?? "live"})`}
                  className="col-span-2 inline-flex min-h-9 min-w-0 items-center justify-between gap-2 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-2 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-500/15 focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus-visible:outline-none dark:text-emerald-300"
                >
                  <span className="inline-flex shrink-0 items-center gap-1.5">
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                    <span>View live site</span>
                  </span>
                  {websiteSummary.primaryHostname && (
                    <span className="min-w-0 truncate font-normal opacity-80">
                      {websiteSummary.primaryHostname}
                    </span>
                  )}
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {(collapsed || expanded) && (
        <div className={hasSubGroups ? "space-y-2.5" : ""}>
          {subGroupedItems.map((group) => (
            <div key={group.label ?? "default"} className="space-y-0.5">
              {group.label ? (
                <p className="text-muted-foreground/80 px-3 pt-1 text-[11px] font-semibold tracking-[0.14em] uppercase">
                  {group.label}
                </p>
              ) : null}
              <ul className="space-y-0.5">{group.items.map(renderItem)}</ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
