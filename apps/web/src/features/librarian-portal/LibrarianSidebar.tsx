"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Barcode,
  Bell,
  BookOpen,
  BookmarkCheck,
  Briefcase,
  ChevronDown,
  ClipboardCheck,
  Clock,
  FolderTree,
  Layers,
  LayoutDashboard,
  LibraryBig,
  MapPin,
  MessageSquareText,
  PackagePlus,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptIndianRupee,
  Settings,
  ShieldCheck,
  UserCircle2,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  isLibrarianNavItemActive,
  type LibrarianNavGroup,
  type LibrarianNavIconKey,
} from "./librarian-portal-config";
import { useLibraryT } from "./LibrarianPrimitives";

const ICONS: Record<LibrarianNavIconKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  notifications: Bell,
  catalog: BookOpen,
  categories: FolderTree,
  copies: Layers,
  locations: MapPin,
  barcodes: Barcode,
  issue: ArrowLeftRight,
  overdue: Clock,
  reservations: BookmarkCheck,
  members: Users,
  fines: ReceiptIndianRupee,
  policies: ShieldCheck,
  acquisition: PackagePlus,
  stock: ClipboardCheck,
  lost: AlertTriangle,
  reports: BarChart3,
  employee: Briefcase,
  requests: MessageSquareText,
  profile: UserCircle2,
  settings: Settings,
};

export function LibrarianSidebar({
  schoolName,
  schoolLogoUrl,
  branchName,
  groups,
  currentPath,
  collapsed,
  onToggleCollapsed,
  unreadNotificationCount = 0,
  onNavigate,
}: {
  schoolName: string;
  schoolLogoUrl: string | null;
  branchName: string | null;
  groups: readonly LibrarianNavGroup[];
  currentPath: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  unreadNotificationCount?: number;
  onNavigate?: () => void;
}) {
  const { t } = useLibraryT();
  const [closedGroups, setClosedGroups] = useState<Set<string>>(() => new Set());

  const toggleGroup = (key: string) => {
    setClosedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div
      className="flex h-full flex-col overflow-hidden"
      style={{ backgroundColor: "var(--library-sidebar-bg)" }}
    >
      {/* Top identity + collapse control */}
      <div className="flex h-[var(--library-header-height)] shrink-0 items-center justify-between gap-2 border-b border-border px-3">
        {collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="mx-auto inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <PanelLeftOpen className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <>
            <Link
              href="/portal/library"
              onClick={onNavigate}
              className="flex min-w-0 items-center gap-2.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {schoolLogoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={schoolLogoUrl}
                  alt={schoolName}
                  className="size-8 shrink-0 rounded-md border border-border object-cover"
                />
              ) : (
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <LibraryBig className="size-4" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs leading-tight font-semibold text-foreground">
                  {t("Library Desk")}
                </p>
                <p className="truncate text-[11px] leading-tight text-muted-foreground">
                  {branchName ?? schoolName}
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="hidden size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground lg:inline-flex focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <PanelLeftClose className="size-4" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* Navigation groups */}
      <nav aria-label="Library Desk navigation" className="flex-1 overflow-y-auto px-2.5 py-3">
        <div className="space-y-4">
          {groups.map((group) => {
            const isClosed = !collapsed && closedGroups.has(group.key);
            return (
              <div key={group.key} className="space-y-1">
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={!isClosed}
                    className="flex w-full items-center justify-between px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase hover:text-foreground"
                  >
                    <span className="truncate">{t(group.label)}</span>
                    <ChevronDown
                      className={`size-3 shrink-0 transition-transform ${isClosed ? "-rotate-90" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                ) : null}

                {!isClosed ? (
                  <ul className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = ICONS[item.icon];
                      const active = isLibrarianNavItemActive(item, currentPath);
                      const showBadge =
                        item.key === "notifications" && unreadNotificationCount > 0;
                      return (
                        <li key={item.key}>
                          <Link
                            href={item.href}
                            onClick={onNavigate}
                            title={collapsed ? t(item.label) : undefined}
                            aria-current={active ? "page" : undefined}
                            className={`flex min-h-9 items-center rounded-md text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                              collapsed ? "justify-center px-0" : "justify-between gap-2 px-2.5"
                            } ${
                              active
                                ? "bg-accent text-accent-foreground"
                                : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <Icon className="size-4 shrink-0" aria-hidden="true" />
                              {!collapsed ? (
                                <span className="truncate">{t(item.label)}</span>
                              ) : null}
                            </span>
                            {!collapsed && showBadge ? (
                              <span className="tabular-nums inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                                {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
