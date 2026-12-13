"use client";

import Link from "next/link";
import { ChevronDown, ChevronRight, Lock, Star } from "lucide-react";
import type { NavigationResolutionSection } from "./erp-module-registry";
import { getERPIconComponent } from "./erp-icon-registry";

export function ModuleNavigationGroup({
  section,
  currentPath,
  collapsed,
  expanded,
  onToggleExpand,
  favoriteKeys,
  onToggleFavorite,
  onNavigate,
}: {
  section: NavigationResolutionSection;
  currentPath: string;
  collapsed: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  favoriteKeys: ReadonlySet<string>;
  onToggleFavorite?: (moduleKey: string) => void;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-0.5">
      {!collapsed && (
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between rounded px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
        >
          <span className="truncate">{section.label}</span>
          {expanded ? (
            <ChevronDown className="size-3 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="size-3 shrink-0" aria-hidden="true" />
          )}
        </button>
      )}

      {(collapsed || expanded) && (
        <ul className="space-y-0.5">
          {section.items.map((item) => {
            const Icon = getERPIconComponent(item.erpIcon);
            const active =
              currentPath === item.href ||
              (item.href !== "/portal" &&
                item.href !== "/portal/dashboard" &&
                currentPath.startsWith(`${item.href}/`));
            const isRestricted = item.availability === "SUBSCRIPTION_RESTRICTED";
            const isFav = favoriteKeys.has(item.key);

            return (
              <li key={item.key} className="group flex items-center gap-0.5">
                <Link
                  href={isRestricted ? "/portal/billing" : item.href}
                  onClick={onNavigate}
                  title={collapsed ? item.label : isRestricted ? "Included in higher plan — view billing" : undefined}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-primary/10 text-primary"
                      : isRestricted
                        ? "text-muted-foreground/75 hover:bg-muted/60"
                        : "text-foreground/85 hover:bg-muted hover:text-foreground"
                  } ${collapsed ? "justify-center px-1.5" : ""}`}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {!collapsed && (
                    <>
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {isRestricted && <Lock aria-hidden="true" className="size-3 shrink-0 text-amber-500" />}
                      {item.badge && !isRestricted && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </Link>
                {!collapsed && !isRestricted && item.accessible && onToggleFavorite && (
                  <button
                    type="button"
                    aria-label={isFav ? `Remove ${item.label} from favorites` : `Pin ${item.label} to favorites`}
                    onClick={() => onToggleFavorite(item.key)}
                    className={`rounded p-1 text-muted-foreground transition hover:text-amber-500 ${
                      isFav ? "opacity-100 text-amber-500" : "opacity-0 group-hover:opacity-100 focus:opacity-100"
                    }`}
                  >
                    <Star className="size-3" fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
