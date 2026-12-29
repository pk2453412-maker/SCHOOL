"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Archive, BookOpen, CheckSquare, ClipboardList, Home, Menu, WifiOff } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@arclivo/ui";
import {
  isTeacherNavItemActive,
  resolveTeacherNavigationGroups,
  type TeacherShellContext,
} from "./teacher-portal-config";
import { TeacherHeader } from "./TeacherHeader";
import { TeacherSearchDialog } from "./TeacherSearchDialog";
import { TeacherSidebar } from "./TeacherSidebar";
import { useTeacherT } from "./TeacherPrimitives";

export function TeacherPortalShell({
  schoolName,
  schoolLogoUrl,
  branchName,
  sessionName,
  userEmail,
  userFullName,
  userInitials,
  unreadNotificationCount,
  teacherContext = null,
  currentPath,
  children,
}: {
  schoolName: string;
  schoolLogoUrl: string | null;
  branchName: string | null;
  sessionName: string | null;
  userEmail: string;
  userFullName: string;
  userInitials: string;
  unreadNotificationCount: number;
  teacherContext?: TeacherShellContext | null;
  currentPath: string;
  children: ReactNode;
}) {
  const { t } = useTeacherT();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  const navGroups = useMemo(
    () => resolveTeacherNavigationGroups(teacherContext),
    [teacherContext],
  );

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("arclivo.teacher.sidebarCollapsed");
      if (saved === "1") {
        void Promise.resolve().then(() => setCollapsed(true));
      }
    } catch {
      // ignore storage errors
    }

    const syncOnlineState = () => setIsOffline(!window.navigator.onLine);
    syncOnlineState();
    window.addEventListener("online", syncOnlineState);
    window.addEventListener("offline", syncOnlineState);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("online", syncOnlineState);
      window.removeEventListener("offline", syncOnlineState);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("arclivo.teacher.sidebarCollapsed", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const canAttendance = teacherContext?.access?.attendance !== false;
  const mobileTabs = [
    { key: "dashboard", label: "Home", href: "/portal/teacher", icon: Home, exact: true },
    { key: "classes", label: "Classes", href: "/portal/teacher/classes", icon: BookOpen, exact: false },
    ...(canAttendance
      ? [{ key: "attendance", label: "Attendance", href: "/portal/teacher/attendance", icon: CheckSquare, exact: false }]
      : []),
    { key: "tasks", label: "Tasks", href: "/portal/teacher/tasks", icon: ClipboardList, exact: false },
  ] as const;

  const moreActive =
    mobileOpen ||
    !mobileTabs.some(
      (tab) => currentPath === tab.href || (!tab.exact && currentPath.startsWith(tab.href + "/")),
    );

  const resolvedBranch = teacherContext?.branchName ?? branchName;
  const resolvedSession = teacherContext?.academicSessionName ?? sessionName;

  return (
    <div className="teacher-theme flex min-h-screen bg-background text-foreground">
      <a
        href="#teacher-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-foreground focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>

      <aside
        aria-label="Teacher Workspace sidebar navigation"
        className="sticky top-0 z-20 hidden h-screen shrink-0 border-r border-border transition-[width] duration-200 lg:block"
        style={{
          width: collapsed ? "var(--teacher-sidebar-collapsed)" : "var(--teacher-sidebar-width)",
        }}
      >
        <TeacherSidebar
          schoolName={schoolName}
          schoolLogoUrl={schoolLogoUrl}
          branchName={resolvedBranch}
          groups={navGroups}
          currentPath={currentPath}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          unreadNotificationCount={unreadNotificationCount}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <TeacherHeader
          schoolName={schoolName}
          schoolLogoUrl={schoolLogoUrl}
          branchName={resolvedBranch}
          sessionName={resolvedSession}
          userEmail={userEmail}
          userFullName={userFullName}
          userInitials={userInitials}
          teacherContext={teacherContext}
          currentPath={currentPath}
          unreadNotificationCount={unreadNotificationCount}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
        />

        {isOffline ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 border-b border-[var(--warning)]/30 bg-[var(--warning)]/10 px-4 py-2 text-xs font-medium text-foreground sm:px-6"
          >
            <WifiOff className="size-3.5 shrink-0 text-[var(--warning)]" aria-hidden="true" />
            <span>
              <strong>{t("Offline")}</strong> —{" "}
              {t("You are currently offline. Data will refresh when reconnected.")}
            </span>
          </div>
        ) : null}

        {teacherContext?.isArchivedSession ? (
          <div
            role="status"
            className="flex items-center gap-2 border-b border-border bg-muted/60 px-4 py-2 text-xs text-muted-foreground sm:px-6"
          >
            <Archive className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <strong className="text-foreground">{t("Archived academic session")}</strong> ·{" "}
              {teacherContext.academicSessionName ?? resolvedSession} —{" "}
              {t("You are viewing records from a previous or locked session.")}
            </span>
          </div>
        ) : null}

        <main
          id="teacher-main-content"
          className="mx-auto w-full max-w-[1280px] flex-1 px-3 pt-4 pb-24 sm:px-6 sm:pt-5 lg:pb-10"
        >
          {children}
        </main>
      </div>

      {/* Mobile navigation drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="teacher-theme w-[17.5rem] max-w-[85vw] gap-0 p-0">
          <SheetTitle className="sr-only">Teacher Workspace Navigation</SheetTitle>
          <TeacherSidebar
            schoolName={schoolName}
            schoolLogoUrl={schoolLogoUrl}
            branchName={resolvedBranch}
            groups={navGroups}
            currentPath={currentPath}
            collapsed={false}
            onToggleCollapsed={() => setMobileOpen(false)}
            unreadNotificationCount={unreadNotificationCount}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <TeacherSearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        teacherContext={teacherContext}
      />

      {/* Mobile 5-item bottom navigation matching Teacher Mobile App */}
      <nav
        aria-label="Teacher quick navigation"
        className="fixed right-0 bottom-0 left-0 z-30 flex min-h-14 items-stretch justify-around border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = isTeacherNavItemActive(
            {
              key: tab.key,
              label: tab.label,
              href: tab.href,
              icon: "dashboard",
              group: "workspace",
              exact: tab.exact,
            },
            currentPath,
          );
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[10.5px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                active
                  ? "font-bold text-primary shadow-[inset_0_3px_var(--primary)]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-4.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{t(tab.label)}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-expanded={mobileOpen}
          aria-label={t("More")}
          className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[10.5px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
            moreActive ? "font-bold text-primary shadow-[inset_0_3px_var(--primary)]" : "text-muted-foreground"
          }`}
        >
          <Menu className="size-4.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{t("More")}</span>
        </button>
      </nav>
    </div>
  );
}
