"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Bell, CalendarCheck2, GraduationCap, LayoutDashboard, Menu, Wallet } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@arclivo/ui";
import { ParentContextProvider, useParentContext } from "./ParentContextProvider";
import {
  isParentNavItemActive,
  resolveParentNavigationGroups,
  type ParentShellContext,
} from "./parent-portal-config";
import { ParentHeader } from "./ParentHeader";
import { ParentSidebar } from "./ParentSidebar";
import { useParentT } from "./ParentPrimitives";

function ParentShellInner({
  schoolName,
  schoolLogoUrl,
  userEmail,
  userFullName,
  userInitials,
  unreadNotificationCount,
  currentPath,
  children,
}: {
  schoolName: string;
  schoolLogoUrl: string | null;
  userEmail: string;
  userFullName: string;
  userInitials: string;
  unreadNotificationCount: number;
  currentPath: string;
  children: ReactNode;
}) {
  const { t } = useParentT();
  const { parentContext, activeChild } = useParentContext();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("arclivo.parent.sidebarCollapsed");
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
        window.localStorage.setItem("arclivo.parent.sidebarCollapsed", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const groups = useMemo(() => resolveParentNavigationGroups(activeChild), [activeChild]);
  const effectiveLogo = parentContext?.schoolLogoUrl ?? schoolLogoUrl;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const showFeesTab = Boolean(activeChild?.permissions.fees);
  const mobileTabs = [
    { key: "dashboard", label: "Home", href: "/portal/parent", icon: LayoutDashboard, exact: true },
    { key: "academics", label: "Academics", href: "/portal/parent/academics", icon: GraduationCap, exact: false },
    showFeesTab
      ? { key: "fees", label: "Fees", href: "/portal/parent/fees", icon: Wallet, exact: false }
      : { key: "attendance", label: "Attendance", href: "/portal/parent/attendance", icon: CalendarCheck2, exact: false },
    { key: "alerts", label: "Alerts", href: "/portal/account/notifications", icon: Bell, exact: false },
  ] as const;

  return (
    <div className="parent-theme flex min-h-screen bg-background text-foreground">
      <a
        href="#parent-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-foreground focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>

      <aside
        aria-label="Parent sidebar navigation"
        className="sticky top-0 z-20 hidden h-screen shrink-0 border-r border-border transition-[width] duration-200 lg:block"
        style={{ width: collapsed ? "var(--parent-sidebar-collapsed)" : "var(--parent-sidebar-width)" }}
      >
        <ParentSidebar
          schoolName={schoolName}
          schoolLogoUrl={effectiveLogo}
          groups={groups}
          currentPath={currentPath}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          unreadNotificationCount={unreadNotificationCount}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <ParentHeader
          schoolName={schoolName}
          userEmail={userEmail}
          userFullName={userFullName}
          userInitials={userInitials}
          currentPath={currentPath}
          unreadNotificationCount={unreadNotificationCount}
          onOpenMobileMenu={() => setMobileOpen(true)}
          groups={groups}
          searchOpen={searchOpen}
          onSearchOpenChange={setSearchOpen}
        />

        <main
          id="parent-main-content"
          className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-5 pb-24 sm:px-6 lg:pb-10"
        >
          {children}
        </main>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="parent-theme w-[17.5rem] max-w-[85vw] gap-0 border-r border-border bg-[var(--parent-sidebar-bg)] p-0"
        >
          <SheetTitle className="sr-only">{t("Parent Portal")}</SheetTitle>
          <ParentSidebar
            schoolName={schoolName}
            schoolLogoUrl={effectiveLogo}
            groups={groups}
            currentPath={currentPath}
            collapsed={false}
            unreadNotificationCount={unreadNotificationCount}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <nav
        aria-label="Parent primary mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isParentNavItemActive(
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
              <li key={tab.key}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[10.5px] leading-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset ${
                    active ? "font-semibold text-[var(--primary)]" : "text-muted-foreground"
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
              aria-label="Open full parent menu"
              className="flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 text-[10.5px] leading-none text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
            >
              <Menu className="size-[19px]" aria-hidden="true" />
              <span className="truncate">{t("More")}</span>
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}

export function ParentPortalShell({
  schoolId,
  schoolName,
  schoolLogoUrl,
  userEmail,
  userFullName,
  userInitials,
  unreadNotificationCount,
  parentContext,
  currentPath,
  children,
}: {
  schoolId: string;
  schoolName: string;
  schoolLogoUrl: string | null;
  userEmail: string;
  userFullName: string;
  userInitials: string;
  unreadNotificationCount: number;
  parentContext: ParentShellContext | null;
  currentPath: string;
  children: ReactNode;
}) {
  return (
    <ParentContextProvider schoolId={schoolId} initialContext={parentContext}>
      <ParentShellInner
        schoolName={schoolName}
        schoolLogoUrl={schoolLogoUrl}
        userEmail={userEmail}
        userFullName={userFullName}
        userInitials={userInitials}
        unreadNotificationCount={unreadNotificationCount}
        currentPath={currentPath}
      >
        {children}
      </ParentShellInner>
    </ParentContextProvider>
  );
}
