"use client";

import { libraryDeskLogo } from "@arclivo/portal-core";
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

  const items = groups.flatMap((group) => group.items);
  const ordered = (keys: string[]) =>
    keys.flatMap((key) => items.filter((item) => item.key === key));
  const primary = ordered(["dashboard", "issue", "catalog", "members", "overdue", "reservations"]);
  const operations = ordered(["stock", "fines", "reports"]);
  const sections = [
    { key: "workspace", label: "Library", items: primary },
    { key: "operations", label: "Operations", items: operations },
    {
      key: "catalog",
      label: "More tools",
      items: items.filter(
        (item) => item.group !== "account" && !primary.includes(item) && !operations.includes(item),
      ),
    },
    {
      key: "account",
      label: "My Account",
      items: items.filter(
        (item) => item.group === "account" && (collapsed || item.key !== "employee"),
      ),
    },
  ];

  const [closedGroups, setClosedGroups] = useState(
    () =>
      new Set(
        sections
          .filter(
            (group) =>
              ["catalog", "account"].includes(group.key) &&
              !group.items.some((item) => isLibrarianNavItemActive(item, currentPath)),
          )
          .map((group) => group.key),
      ),
  );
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
      className="desk-sidebar flex h-full flex-col overflow-hidden"
      style={{ backgroundColor: "var(--library-sidebar-bg)" }}
    >
      {/* Top identity + collapse control */}
      <div className="border-border flex h-[var(--library-header-height)] shrink-0 items-center justify-between gap-2 border-b px-3">
        {collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring mx-auto inline-flex size-9 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
          >
            <PanelLeftOpen className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <>
            <Link
              href="/portal/library"
              onClick={onNavigate}
              className="focus-visible:ring-ring flex min-w-0 items-center gap-2.5 focus-visible:ring-2 focus-visible:outline-none"
            >
              {schoolLogoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={schoolLogoUrl}
                  alt={schoolName}
                  className="border-border size-8 shrink-0 rounded-md border object-cover"
                />
              ) : (
                <span
                  className="size-8 shrink-0"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: libraryDeskLogo }}
                />
              )}
              <div className="min-w-0">
                <p className="desk-brand truncate">{t("Library Desk")}</p>
                <p className="text-muted-foreground truncate text-[11px] leading-tight">
                  {schoolName || branchName}
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring hidden size-8 shrink-0 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none lg:inline-flex"
            >
              <PanelLeftClose className="size-4" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* Navigation groups */}
      <nav aria-label="Library Desk navigation" className="flex-1 overflow-y-auto px-2.5 py-3">
        <div className="space-y-4">
          {sections.map((group) => {
            const isClosed = !collapsed && closedGroups.has(group.key);
            return (
              <div key={group.key} className="space-y-1">
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={!isClosed}
                    className="text-muted-foreground hover:text-foreground flex w-full items-center justify-between px-2 py-1 text-[10px] font-semibold tracking-wider uppercase"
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
                      const showBadge = item.key === "notifications" && unreadNotificationCount > 0;
                      return (
                        <li key={item.key}>
                          <Link
                            href={item.href}
                            onClick={onNavigate}
                            aria-label={t(item.key === "dashboard" ? "Overview" : item.label)}
                            title={collapsed ? t(item.label) : undefined}
                            aria-current={active ? "page" : undefined}
                            className={`focus-visible:ring-ring flex min-h-9 items-center rounded-md text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none ${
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
                                <span className="truncate">
                                  {t(item.key === "dashboard" ? "Overview" : item.label)}
                                </span>
                              ) : null}
                            </span>
                            {!collapsed && showBadge ? (
                              <span className="bg-primary text-primary-foreground inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">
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
      {!collapsed && (
        <Link
          href="/portal/employee"
          onClick={onNavigate}
          className="border-border hover:bg-muted flex min-h-14 shrink-0 items-center gap-2 border-t px-5 text-[13px]"
        >
          <Briefcase size={16} />
          {t("Employee Self-Service")}
        </Link>
      )}
    </div>
  );
}
