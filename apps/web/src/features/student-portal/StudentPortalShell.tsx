"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ClipboardList, Clock3, LayoutDashboard, Menu, ReceiptText } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@arclivo/ui";
import {
  DEFAULT_STUDENT_CAPABILITIES,
  isStudentNavItemActive,
  resolveStudentNavigationGroups,
  type StudentShellContext,
} from "./student-portal-config";
import { StudentHeader } from "./StudentHeader";
import { StudentSearchDialog } from "./StudentSearchDialog";
import { StudentSidebar } from "./StudentSidebar";
import { StudentAccessContext, useStudentT } from "./StudentPrimitives";

const MOBILE_TABS = [
  { key: "dashboard", label: "Home", href: "/portal/student", icon: LayoutDashboard, exact: true },
  {
    key: "timetable",
    label: "Schedule",
    href: "/portal/student/timetable",
    icon: Clock3,
    exact: false,
  },
  {
    key: "homework",
    label: "Tasks",
    href: "/portal/student/homework",
    icon: ClipboardList,
    exact: false,
  },
  {
    key: "results",
    label: "Results",
    href: "/portal/student/results",
    icon: ReceiptText,
    exact: false,
  },
] as const;

export function StudentPortalShell({
  schoolName,
  schoolLogoUrl,
  userEmail,
  userFullName,
  userInitials,
  unreadNotificationCount,
  studentContext,
  currentPath,
  children,
}: {
  schoolName: string;
  schoolLogoUrl: string | null;
  userEmail: string;
  userFullName: string;
  userInitials: string;
  unreadNotificationCount: number;
  studentContext: StudentShellContext | null;
  currentPath: string;
  children: ReactNode;
}) {
  const { t } = useStudentT();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("arclivo.student.sidebarCollapsed");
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
        window.localStorage.setItem("arclivo.student.sidebarCollapsed", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const groups = useMemo(
    () =>
      resolveStudentNavigationGroups(studentContext?.capabilities ?? DEFAULT_STUDENT_CAPABILITIES),
    [studentContext?.capabilities],
  );

  const tabs = MOBILE_TABS.filter((tab) =>
    groups.some((group) => group.items.some((item) => item.key === tab.key)),
  );
  const moreActive =
    mobileOpen ||
    !tabs.some(
      (tab) => currentPath === tab.href || (!tab.exact && currentPath.startsWith(tab.href + "/")),
    );
  const effectiveLogoUrl = studentContext?.schoolLogoUrl ?? schoolLogoUrl;

  return (
    <div className="student-theme bg-background text-foreground flex min-h-screen">
      <a
        href="#student-main-content"
        className="focus:bg-card focus:text-foreground focus:ring-ring sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:ring-2"
      >
        Skip to main content
      </a>

      <aside
        aria-label="Student sidebar navigation"
        className="border-border sticky top-0 z-20 hidden h-screen shrink-0 border-r transition-[width] duration-200 lg:block"
        style={{
          width: collapsed ? "var(--student-sidebar-collapsed)" : "var(--student-sidebar-width)",
        }}
      >
        <StudentSidebar
          schoolName={schoolName}
          schoolLogoUrl={effectiveLogoUrl}
          groups={groups}
          currentPath={currentPath}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          unreadNotificationCount={unreadNotificationCount}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <StudentHeader
          schoolLogoUrl={effectiveLogoUrl}
          schoolName={schoolName}
          userEmail={userEmail}
          userFullName={userFullName}
          userInitials={userInitials}
          studentContext={studentContext}
          currentPath={currentPath}
          unreadNotificationCount={unreadNotificationCount}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
        />

        {studentContext?.isArchivedSession && studentContext.academicSessionName ? (
          <div className="border-border text-foreground border-b bg-[var(--warning)]/10 px-4 py-1.5 text-xs font-medium sm:px-6">
            Viewing archived academic session ({studentContext.academicSessionName}). Records are
            read-only.
          </div>
        ) : null}

        <main
          id="student-main-content"
          className="mx-auto w-full max-w-[1280px] flex-1 px-3 pt-4 pb-24 sm:px-6 sm:pt-5 lg:pb-10"
        >
          <StudentAccessContext.Provider
            value={studentContext?.capabilities ?? DEFAULT_STUDENT_CAPABILITIES}
          >
            {children}
          </StudentAccessContext.Provider>
        </main>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="student-theme border-border w-[17.5rem] max-w-[85vw] gap-0 border-r bg-[var(--student-sidebar-bg)] p-0"
        >
          <SheetTitle className="sr-only">{t("Student Portal")}</SheetTitle>
          <StudentSidebar
            schoolName={schoolName}
            schoolLogoUrl={effectiveLogoUrl}
            groups={groups}
            currentPath={currentPath}
            collapsed={false}
            unreadNotificationCount={unreadNotificationCount}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <nav
        aria-label="Student primary mobile navigation"
        className="border-border bg-card/95 fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg auto-cols-fr grid-flow-col">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = isStudentNavItemActive(
              {
                key: tab.key,
                label: tab.label,
                href: tab.href,
                icon: tab.key as "dashboard" | "timetable" | "homework" | "results",
                group: "workspace",
                exact: tab.exact,
                keywords: [],
              },
              currentPath,
            );
            return (
              <li key={tab.key}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`focus-visible:ring-ring flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[10.5px] leading-none transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset ${
                    active
                      ? "font-bold text-[var(--primary)] shadow-[inset_0_3px_var(--primary)]"
                      : "text-muted-foreground"
                  }`}
                >
                  <Icon className="size-[19px]" aria-hidden="true" />
                  <span className="truncate">{t(tab.label)}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-expanded={mobileOpen}
              aria-label={t("More")}
              className={`hover:text-foreground focus-visible:ring-ring flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 text-[10.5px] leading-none transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset ${moreActive ? "font-bold text-[var(--primary)] shadow-[inset_0_3px_var(--primary)]" : "text-muted-foreground"}`}
            >
              <Menu className="size-[19px]" aria-hidden="true" />
              <span className="truncate">{t("More")}</span>
            </button>
          </li>
        </ul>
      </nav>

      <StudentSearchDialog open={searchOpen} onOpenChange={setSearchOpen} groups={groups} />
    </div>
  );
}
