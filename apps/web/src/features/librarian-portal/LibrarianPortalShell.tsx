"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeftRight, Bell, BookOpen, LayoutDashboard, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@arclivo/ui";
import {
  ALL_LIBRARIAN_NAV_GROUPS,
  isLibrarianNavItemActive,
} from "./librarian-portal-config";
import { LibrarianHeader } from "./LibrarianHeader";
import { LibrarianSidebar } from "./LibrarianSidebar";
import { useLibraryT } from "./LibrarianPrimitives";

export function LibrarianPortalShell({
  schoolName,
  schoolLogoUrl,
  branchName,
  sessionName,
  userEmail,
  userFullName,
  userInitials,
  unreadNotificationCount,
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
  currentPath: string;
  children: ReactNode;
}) {
  const { t } = useLibraryT();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("arclivo.librarian.sidebarCollapsed");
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
        window.localStorage.setItem("arclivo.librarian.sidebarCollapsed", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const mobileTabs = [
    { key: "dashboard", label: "Desk", href: "/portal/library", icon: LayoutDashboard, exact: true },
    { key: "catalog", label: "Catalog", href: "/portal/library/catalog", icon: BookOpen, exact: false },
    { key: "issue", label: "Issue", href: "/portal/library/issue", icon: ArrowLeftRight, exact: false },
    { key: "alerts", label: "Alerts", href: "/portal/library/notifications", icon: Bell, exact: false },
  ] as const;

  return (
    <div className="library-theme flex min-h-screen bg-background text-foreground">
      <a
        href="#library-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-foreground focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>

      <aside
        aria-label="Library Desk sidebar navigation"
        className="sticky top-0 z-20 hidden h-screen shrink-0 border-r border-border transition-[width] duration-200 lg:block"
        style={{ width: collapsed ? "var(--library-sidebar-collapsed)" : "var(--library-sidebar-width)" }}
      >
        <LibrarianSidebar
          key={currentPath}
          schoolName={schoolName}
          schoolLogoUrl={schoolLogoUrl}
          branchName={branchName}
          groups={ALL_LIBRARIAN_NAV_GROUPS}
          currentPath={currentPath}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          unreadNotificationCount={unreadNotificationCount}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <LibrarianHeader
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
          id="library-main-content"
          className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:pb-10"
        >
          {children}
        </main>
      </div>

      {/* Mobile navigation drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="library-theme w-[272px] p-0">
          <SheetTitle className="sr-only">Library Desk Navigation</SheetTitle>
          <LibrarianSidebar
            schoolName={schoolName}
            schoolLogoUrl={schoolLogoUrl}
            branchName={branchName}
            groups={ALL_LIBRARIAN_NAV_GROUPS}
            currentPath={currentPath}
            collapsed={false}
            onToggleCollapsed={() => setMobileOpen(false)}
            unreadNotificationCount={unreadNotificationCount}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Mobile 5-item bottom navigation */}
      <nav
        aria-label="Library quick navigation"
        className="desk-tabs fixed right-0 bottom-0 left-0 z-30 flex h-16 items-stretch justify-around border-t border-border bg-card/95 backdrop-blur lg:hidden"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = isLibrarianNavItemActive(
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
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <Icon className="size-4.5" aria-hidden="true" />
              <span className="truncate">{t(tab.label)}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-muted-foreground"
        >
          <Menu className="size-4.5" aria-hidden="true" />
          <span className="truncate">{t("More")}</span>
        </button>
      </nav>
    </div>
  );
}
