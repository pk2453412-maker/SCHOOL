"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Award,
  Bell,
  BookOpen,
  Building2,
  Bus,
  CalendarCheck2,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Clock3,
  FileText,
  FolderOpen,
  HelpCircle,
  LayoutDashboard,
  Library,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  Settings,
  UserCircle2,
  type LucideIcon,
} from "lucide-react";
import {
  isStudentNavItemActive,
  type StudentNavGroup,
  type StudentNavIconKey,
} from "./student-portal-config";
import { useStudentT } from "./StudentPrimitives";

const ICONS: Record<StudentNavIconKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  calendar: CalendarDays,
  notifications: Bell,
  timetable: Clock3,
  subjects: BookOpen,
  homework: ClipboardList,
  learning: FolderOpen,
  examinations: Award,
  results: ReceiptText,
  attendance: CalendarCheck2,
  fees: ReceiptText,
  library: Library,
  transport: Bus,
  hostel: Building2,
  documents: FileText,
  requests: MessageSquareText,
  profile: UserCircle2,
  settings: Settings,
  help: HelpCircle,
};

export function StudentSidebar({
  schoolName,
  schoolLogoUrl,
  groups,
  currentPath,
  collapsed,
  onToggleCollapsed,
  unreadNotificationCount = 0,
  onNavigate,
}: {
  schoolName: string;
  schoolLogoUrl: string | null;
  groups: StudentNavGroup[];
  currentPath: string;
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  unreadNotificationCount?: number;
  onNavigate?: () => void;
}) {
  const { t } = useStudentT();
  const [logoError, setLogoError] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const initials =
    schoolName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "SC";

  return (
    <div className="text-foreground flex h-full flex-col bg-[var(--student-sidebar-bg)]">
      <div
        className={`border-border flex h-[var(--student-header-height)] shrink-0 items-center border-b ${
          collapsed ? "justify-center px-2" : "justify-between gap-2 px-3"
        }`}
      >
        {!collapsed ? (
          <Link
            href="/portal/student"
            onClick={onNavigate}
            title={schoolName}
            className="focus-visible:ring-ring flex min-w-0 items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:outline-none"
          >
            <div
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md text-xs font-semibold text-[var(--accent-foreground)]"
            >
              {schoolLogoUrl && !logoError ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={schoolLogoUrl}
                  alt=""
                  className="size-full object-contain"
                  onError={() => setLogoError(true)}
                />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-foreground line-clamp-2 text-base leading-tight font-bold">
                {schoolName}
              </p>
            </div>
          </Link>
        ) : null}

        {onToggleCollapsed ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring hidden size-8 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none lg:inline-flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="size-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      <nav
        aria-label={t("Student Portal")}
        className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
      >
        {groups.map((group) => {
          const isGroupCollapsed = !collapsed && Boolean(collapsedGroups[group.key]);
          return (
            <div key={group.key} className="space-y-1">
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedGroups((prev) => ({
                      ...prev,
                      [group.key]: !prev[group.key],
                    }))
                  }
                  aria-expanded={!isGroupCollapsed}
                  className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex w-full items-center justify-between rounded px-2.5 py-1 text-[11px] font-semibold tracking-wider uppercase transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  <span>{t(group.label)}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`size-3 transition-transform ${isGroupCollapsed ? "-rotate-90" : ""}`}
                  />
                </button>
              ) : (
                <div className="border-border mx-2 my-1 border-t first:hidden" aria-hidden="true" />
              )}

              {!isGroupCollapsed ? (
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = ICONS[item.icon];
                    const active = isStudentNavItemActive(item, currentPath);
                    const label = t(item.label);
                    const showBadge = item.key === "notifications" && unreadNotificationCount > 0;

                    return (
                      <li key={item.key}>
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          title={collapsed ? label : undefined}
                          className={`group focus-visible:ring-ring flex min-h-10 items-center gap-3 rounded-md px-3 text-[14px] leading-none transition-colors focus-visible:ring-2 focus-visible:outline-none ${
                            collapsed ? "justify-center px-0" : ""
                          } ${
                            active
                              ? "bg-[var(--accent)] font-semibold text-[var(--accent-foreground)]"
                              : "text-foreground/80 hover:bg-muted hover:text-foreground font-normal"
                          }`}
                        >
                          <Icon
                            aria-hidden="true"
                            className={`size-[17px] shrink-0 ${
                              active
                                ? "text-[var(--primary)]"
                                : "text-muted-foreground group-hover:text-foreground"
                            }`}
                          />
                          {!collapsed ? (
                            <>
                              <span className="min-w-0 flex-1 truncate">{label}</span>
                              {showBadge ? (
                                <span
                                  aria-label={`${unreadNotificationCount} unread`}
                                  className="rounded-full bg-[var(--primary)] px-1.5 py-0.5 text-[10px] leading-none font-semibold text-[var(--primary-foreground)] tabular-nums"
                                >
                                  {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                                </span>
                              ) : null}
                            </>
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
      </nav>
    </div>
  );
}
