"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { BookOpen, CheckSquare, ClipboardList, Home, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@arclivo/ui";
import {
  resolveTeacherNavigationGroups,
  type TeacherShellContext,
  isTeacherNavItemActive,
} from "./teacher-portal-config";
import { TeacherHeader } from "./TeacherHeader";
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
  currentPath,
  teacherContext = null,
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
  currentPath: string;
  teacherContext?: TeacherShellContext | null;
  children: ReactNode;
}) {
  const { t } = useTeacherT();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("arclivo.teacher.sidebarCollapsed");
      if (saved === "1") {
        void Promise.resolve().then(() => setCollapsed(true));
      }
    } catch {
      // ignore storage errors
    }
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

  // Mirrors the 5-tab Teacher Mobile App bottom bar: Home, Classes, Attendance, Tasks, More
  const mobileTabs = [
    { key: "dashboard", label: "Home", href: "/portal/teacher", icon: Home, exact: true },
    { key: "classes", label: "Classes", href: "/portal/teacher/classes", icon: BookOpen, exact: false },
    { key: "attendance", label: "Attendance", href: "/portal/teacher/attendance", icon: CheckSquare, exact: false },
    { key: "tasks", label: "Tasks", href: "/portal/teacher/tasks", icon: ClipboardList, exact: false },
  ] as const;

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
          branchName={branchName}
          groups={resolveTeacherNavigationGroups(teacherContext)}
          currentPath={currentPath}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          unreadNotificationCount={unreadNotificationCount}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <TeacherHeader
          schoolName={schoolName}
          branchName={branchName}
          sessionName={sessionName}
          userEmail={userEmail}
          userFullName={userFullName}
          userInitials={userInitials}
          currentPath={currentPath}
          unreadNotificationCount={unreadNotificationCount}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main
          id="teacher-main-content"
          className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:pb-10"
        >
          {children}
        </main>
      </div>

      {/* Mobile navigation drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="teacher-theme w-[272px] p-0">
          <SheetTitle className="sr-only">Teacher Workspace Navigation</SheetTitle>
          <TeacherSidebar
            schoolName={schoolName}
            schoolLogoUrl={schoolLogoUrl}
            branchName={branchName}
            groups={resolveTeacherNavigationGroups(teacherContext)}
            currentPath={currentPath}
            collapsed={false}
            onToggleCollapsed={() => setMobileOpen(false)}
            unreadNotificationCount={unreadNotificationCount}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Mobile 5-item bottom navigation matching Teacher Mobile App */}
      <nav
        aria-label="Teacher quick navigation"
        className="fixed right-0 bottom-0 left-0 z-30 flex h-16 items-stretch justify-around border-t border-border bg-card/95 backdrop-blur lg:hidden"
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
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                active ? "text-primary" : "text-muted-foreground hover:text-foreground"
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
          aria-label={t("More")}
          className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Menu className="size-4.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{t("More")}</span>
        </button>
      </nav>
    </div>
  );
}
