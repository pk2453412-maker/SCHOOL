"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Clock3, Search, Star } from "lucide-react";
import { Input } from "@arclivo/ui";
import type { SchoolWebsiteSidebarSummary } from "@/features/workspace/workspace-types";
import { ModuleNavigationGroup } from "./ModuleNavigationGroup";
import { getERPIconComponent } from "./erp-icon-registry";
import type { NavigationResolutionSection } from "./erp-module-registry";

export function RoleAwareNavigation({
  sections,
  currentPath,
  collapsed,
  favoriteModuleKeys,
  recentPaths,
  onToggleFavorite,
  onNavigate,
  websiteSummary,
}: {
  sections: NavigationResolutionSection[];
  currentPath: string;
  collapsed: boolean;
  favoriteModuleKeys: string[];
  recentPaths: string[];
  onToggleFavorite?: (moduleKey: string) => void;
  onNavigate?: () => void;
  websiteSummary?: SchoolWebsiteSidebarSummary;
}) {
  const [filterText, setFilterText] = useState("");
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const sec of sections) {
      initial[sec.id] =
        sec.id === "workspace" ||
        sec.id === "student_management" ||
        sec.id === "website" ||
        sec.id === "administration" ||
        sec.items.some((item) => currentPath === item.href || currentPath.startsWith(`${item.href}/`));
    }
    return initial;
  });

  const favoriteSet = useMemo(() => new Set(favoriteModuleKeys), [favoriteModuleKeys]);

  const allItems = useMemo(
    () => sections.flatMap((sec) => sec.items),
    [sections],
  );

  const favoriteItems = useMemo(
    () =>
      favoriteModuleKeys
        .map((key) => allItems.find((i) => i.key === key && i.accessible))
        .filter((i): i is (typeof allItems)[number] => Boolean(i)),
    [allItems, favoriteModuleKeys],
  );

  const recentItems = useMemo(
    () =>
      recentPaths
        .map((path) => allItems.find((i) => i.href === path && i.accessible))
        .filter((i): i is (typeof allItems)[number] => Boolean(i))
        .slice(0, 4),
    [allItems, recentPaths],
  );

  const filteredSections = useMemo(() => {
    const needle = filterText.trim().toLowerCase();
    if (!needle) return sections;
    return sections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter((item) => {
          const text = `${item.label} ${sec.label} ${(item.keywords ?? []).join(" ")}`.toLowerCase();
          return text.includes(needle);
        }),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [sections, filterText]);

  const forceExpanded = filterText.trim().length > 0;

  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-2.5 py-3">
      {!collapsed && (
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filterText}
            onChange={(e) => setFilterText(e.currentTarget.value)}
            placeholder="Filter navigation..."
            aria-label="Filter sidebar modules"
            className="h-8 pl-8 text-xs"
          />
        </div>
      )}

      {!collapsed && favoriteItems.length > 0 && !forceExpanded && (
        <div className="space-y-1 border-b border-border pb-2.5">
          <p className="flex items-center gap-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Star aria-hidden="true" className="size-3 text-amber-500" />
            Favorites
          </p>
          <ul className="space-y-0.5">
            {favoriteItems.map((item) => {
              const Icon = getERPIconComponent(item.erpIcon);
              const active = currentPath === item.href;
              return (
                <li key={`fav-${item.key}`}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                      active ? "bg-primary/10 text-primary" : "text-foreground/85 hover:bg-muted"
                    }`}
                  >
                    <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <nav aria-label="School ERP modules" className="space-y-3">
        {filteredSections.map((section) => (
          <ModuleNavigationGroup
            key={section.id}
            section={section}
            currentPath={currentPath}
            collapsed={collapsed}
            expanded={forceExpanded || Boolean(expandedGroups[section.id])}
            onToggleExpand={() =>
              setExpandedGroups((prev) => ({ ...prev, [section.id]: !prev[section.id] }))
            }
            favoriteKeys={favoriteSet}
            onToggleFavorite={onToggleFavorite}
            onNavigate={onNavigate}
            websiteSummary={section.id === "website" ? websiteSummary : undefined}
          />
        ))}
      </nav>

      {!collapsed && recentItems.length > 0 && !forceExpanded && (
        <div className="mt-auto space-y-1 border-t border-border pt-2.5">
          <p className="flex items-center gap-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Clock3 aria-hidden="true" className="size-3" />
            Recent
          </p>
          <ul className="space-y-0.5">
            {recentItems.map((item) => (
              <li key={`rec-${item.key}`}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className="block truncate rounded px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
