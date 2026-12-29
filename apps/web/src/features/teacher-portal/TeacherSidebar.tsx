"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  MessageSquare,
  NotebookPen,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptIndianRupee,
  Settings,
  ShieldCheck,
  UserCheck,
  UserCircle2,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import {
  isTeacherNavItemActive,
  type TeacherNavGroup,
  type TeacherNavIconKey,
} from "./teacher-portal-config";
import { useTeacherT } from "./TeacherPrimitives";

const ICONS: Record<TeacherNavIconKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  classes: BookOpen,
  schedule: CalendarClock,
  attendance: CheckSquare,
  students: Users,
  tasks: ClipboardList,
  calendar: CalendarDays,
  homework: NotebookPen,
  lessonPlans: ClipboardCheck,
  syllabus: ListChecks,
  materials: FolderOpen,
  quizzes: FileText,
  examinations: GraduationCap,
  marks: FileSpreadsheet,
  analytics: BarChart3,
  classTeacher: UserCheck,
  messages: MessageSquare,
  announcements: Megaphone,
  meetings: Video,
  notifications: Bell,
  employee: Briefcase,
  myAttendance: Calendar,
  leave: CalendarClock,
  payslips: ReceiptIndianRupee,
  documents: FolderOpen,
  assets: Package,
  profile: UserCircle2,
  settings: Settings,
  security: ShieldCheck,
  support: HelpCircle,
};

export function TeacherSidebar({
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
  groups: readonly TeacherNavGroup[];
  currentPath: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  unreadNotificationCount?: number;
  onNavigate?: () => void;
}) {
  const { t } = useTeacherT();
  const [closedGroups, setClosedGroups] = useState<Set<string>>(() => new Set());
  const [logoError, setLogoError] = useState(false);
  const initials = schoolName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "AC";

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
      style={{ backgroundColor: "var(--teacher-sidebar-bg)" }}
    >
      {/* Top identity + collapse toggle */}
      <div className="flex h-[var(--teacher-header-height)] shrink-0 items-center justify-between gap-2 border-b border-border px-3">
        {collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={t("Expand sidebar")}
            title={t("Expand sidebar")}
            className="mx-auto inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <PanelLeftOpen className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <>
            <Link
              href="/portal/teacher"
              onClick={onNavigate}
              title={schoolName}
              className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
                    onError={() => setLogoError(true)}
                    className="size-full object-contain"
                  />
                ) : (
                  <span className="inline-flex size-9 items-center justify-center rounded-md bg-[var(--accent)] text-xs font-bold text-[var(--accent-foreground)]">
                    {initials}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="line-clamp-2 text-base leading-tight font-bold text-foreground">
                  {schoolName}
                </p>
                {branchName ? (
                  <p className="truncate text-[11px] leading-tight text-muted-foreground">
                    {branchName}
                  </p>
                ) : null}
              </div>
            </Link>
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label={t("Collapse sidebar")}
              title={t("Collapse sidebar")}
              className="hidden size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:inline-flex"
            >
              <PanelLeftClose className="size-4" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* Navigation groups */}
      <nav aria-label={t("Teacher Workspace")} className="flex-1 overflow-y-auto px-2.5 py-4">
        <div className="space-y-5">
          {groups.map((group) => {
            const isClosed = !collapsed && closedGroups.has(group.key);
            return (
              <div key={group.key} className="space-y-1">
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={!isClosed}
                    className="flex w-full items-center justify-between rounded px-2.5 py-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <span className="truncate">{t(group.label)}</span>
                    <ChevronDown
                      className={`size-3 shrink-0 transition-transform ${isClosed ? "-rotate-90" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <div className="mx-2 my-1 border-t border-border/60 first:hidden" aria-hidden="true" />
                )}

                {!isClosed ? (
                  <ul className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = ICONS[item.icon];
                      const active = isTeacherNavItemActive(item, currentPath);
                      const showBadge =
                        item.key === "notifications" && unreadNotificationCount > 0;

                      return (
                        <li key={item.key}>
                          <Link
                            href={item.href}
                            onClick={onNavigate}
                            title={collapsed ? t(item.label) : undefined}
                            aria-current={active ? "page" : undefined}
                            className={`flex min-h-10 items-center gap-3 rounded-md px-2.5 text-[14px] transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                              collapsed ? "justify-center px-0" : ""
                            } ${
                              active
                                ? "bg-[var(--accent)] font-semibold text-[var(--accent-foreground)]"
                                : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                            }`}
                          >
                            <Icon className="size-4 shrink-0" aria-hidden="true" />
                            {!collapsed ? (
                              <span className="min-w-0 flex-1 truncate">{t(item.label)}</span>
                            ) : null}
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
