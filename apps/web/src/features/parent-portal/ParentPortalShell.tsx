"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Bell, CalendarCheck2, GraduationCap, LayoutDashboard, Menu, Wallet } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@arclivo/ui";
import { ParentContextProvider, useParentContext } from "./ParentContextProvider";
import {
  ALL_PARENT_NAV_GROUPS,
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
  const { t, language } = useParentT();
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine !== false);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    void Promise.resolve().then(sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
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

  const access = activeChild?.permissions;
  const page = ALL_PARENT_NAV_GROUPS.flatMap((group) => group.items).find((item) =>
    isParentNavItemActive(item, currentPath),
  );
  const blocked = page
    ? !groups.some((group) => group.items.some((item) => item.key === page.key))
    : currentPath === "/portal/parent/academics" && !access?.academics;
  const childKey = JSON.stringify([
    activeChild?.relationshipId,
    activeChild?.id,
    activeChild?.academicSessionId,
    access,
  ]);
  const mobileTabs = [
    { key: "dashboard", label: "Home", href: "/portal/parent", icon: LayoutDashboard, exact: true },
    access?.academics && {
      key: "academics",
      label: "Academics",
      href: "/portal/parent/academics",
      icon: GraduationCap,
      exact: false,
    },
    access?.fees
      ? { key: "fees", label: "Fees", href: "/portal/parent/fees", icon: Wallet, exact: false }
      : access?.attendance && {
          key: "attendance",
          label: "Attendance",
          href: "/portal/parent/attendance",
          icon: CalendarCheck2,
          exact: false,
        },
    {
      key: "alerts",
      label: "Alerts",
      href: "/portal/account/notifications",
      icon: Bell,
      exact: false,
    },
  ].filter((tab): tab is NonNullable<Exclude<typeof tab, false>> => Boolean(tab));

  return (
    <div lang={language} className="parent-theme bg-background text-foreground flex min-h-screen">
      <a
        href="#parent-main-content"
        className="focus:bg-card focus:text-foreground focus:ring-ring sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:ring-2"
      >
        {t("Skip to main content")}
      </a>

      <aside
        aria-label={t("Parent sidebar navigation")}
        className="border-border sticky top-0 z-20 hidden h-screen shrink-0 border-r transition-[width] duration-200 lg:block"
        style={{
          width: collapsed ? "var(--parent-sidebar-collapsed)" : "var(--parent-sidebar-width)",
        }}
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

        <div className="sr-only" role="status" aria-atomic="true">
          {activeChild ? t("Selected child") + " · " + activeChild.name : ""}
        </div>
        {!online ? (
          <div role="status" className="bg-muted border-b px-4 py-3 text-sm">
            {t("You are offline. Reconnect to refresh records and submit changes.")}
          </div>
        ) : null}
        <main
          tabIndex={-1}
          key={childKey}
          id="parent-main-content"
          className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-5 pb-24 sm:px-6 lg:pb-10"
        >
          {blocked ? (
            <section data-slot="surface" className="space-y-3 p-5">
              <h1 className="text-lg font-semibold">{t("No access for this child")}</h1>
              <Link className="text-primary text-sm font-medium" href="/portal/parent">
                {t("Home")}
              </Link>
            </section>
          ) : (
            children
          )}
        </main>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="parent-theme border-border w-[17.5rem] max-w-[85vw] gap-0 border-r bg-[var(--parent-sidebar-bg)] p-0"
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
        aria-label={t("Parent primary mobile navigation")}
        className="border-border bg-card/95 fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul
          className="mx-auto grid max-w-lg"
          style={{ gridTemplateColumns: `repeat(${mobileTabs.length + 1}, minmax(0, 1fr))` }}
        >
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
                  className={`focus-visible:ring-ring flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[10.5px] leading-none transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset ${
                    active ? "font-semibold text-[var(--primary)]" : "text-muted-foreground"
                  }`}
                >
                  <Icon className="size-[19px]" aria-hidden="true" />
                  <span className="max-w-full truncate leading-snug">{t(tab.label)}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t("Open full parent menu")}
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 text-[10.5px] leading-none transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
            >
              <Menu className="size-[19px]" aria-hidden="true" />
              <span className="max-w-full truncate leading-snug">{t("More")}</span>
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
