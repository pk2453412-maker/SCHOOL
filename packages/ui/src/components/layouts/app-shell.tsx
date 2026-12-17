"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { AppHeader, type DemoNotification } from "../navigation/app-header";
import { AppSidebar } from "../navigation/app-sidebar";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "../overlays/sheet";
import type { BreadcrumbItem } from "../navigation/breadcrumbs";
import type { CommandPaletteItem } from "../navigation/command-palette";
import type { NavigationSection } from "../navigation/navigation";
import type { WorkspaceSwitcherProps } from "../navigation/workspace-switcher";

export interface AppShellProps {
  children: ReactNode;
  navigation: NavigationSection[];
  currentPath: string;
  commandItems: CommandPaletteItem[];
  breadcrumbs?: BreadcrumbItem[];
  workspace?: WorkspaceSwitcherProps;
  branch?: WorkspaceSwitcherProps;
  academicSession?: WorkspaceSwitcherProps;
  notifications?: DemoNotification[];
  profile?: { name: string; role: string };
  profileHref?: string;
  settingsHref?: string;
  onLogout?: () => void;
  onNavigateAction?: (actionId: string) => void;
  showNotifications?: boolean;
  appName?: string;
}

const SIDEBAR_PREFERENCE_KEY = "arclivo:sidebar-collapsed";
const SIDEBAR_PREFERENCE_EVENT = "arclivo:sidebar-preference-change";

function subscribeToSidebarPreference(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SIDEBAR_PREFERENCE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SIDEBAR_PREFERENCE_EVENT, onChange);
  };
}

function getSidebarPreference() {
  return window.localStorage.getItem(SIDEBAR_PREFERENCE_KEY) === "true";
}

function getServerSidebarPreference() {
  return false;
}

export function AppShell({
  children,
  navigation,
  currentPath,
  commandItems,
  breadcrumbs,
  workspace,
  branch,
  academicSession,
  notifications,
  profile,
  profileHref,
  settingsHref,
  onLogout,
  onNavigateAction,
  showNotifications,
  appName,
}: AppShellProps) {
  const collapsed = useSyncExternalStore(
    subscribeToSidebarPreference,
    getSidebarPreference,
    getServerSidebarPreference,
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleCollapsed = () => {
    window.localStorage.setItem(SIDEBAR_PREFERENCE_KEY, String(!collapsed));
    window.dispatchEvent(new Event(SIDEBAR_PREFERENCE_EVENT));
  };

  return (
    <div className="bg-background text-foreground flex min-h-screen">
      <aside
        aria-label="Application sidebar"
        className="border-border bg-card sticky top-0 z-[var(--z-sidebar)] hidden h-screen shrink-0 border-r transition-[width] duration-[var(--motion-normal)] lg:block"
        style={{ width: collapsed ? "var(--sidebar-collapsed-width)" : "var(--sidebar-width)" }}
      >
        <AppSidebar
          sections={navigation}
          currentPath={currentPath}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          onAction={onNavigateAction}
          appName={appName}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          workspace={workspace}
          branch={branch}
          academicSession={academicSession}
          breadcrumbs={breadcrumbs}
          commandItems={commandItems}
          notifications={notifications}
          profile={profile}
          profileHref={profileHref}
          settingsHref={settingsHref}
          onLogout={onLogout}
          showNotifications={showNotifications}
          onOpenMobileNavigation={() => setMobileOpen(true)}
        />
        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[min(19rem,88vw)] p-0">
          <SheetTitle className="sr-only">Primary navigation</SheetTitle>
          <SheetDescription className="sr-only">Navigate to a workspace section.</SheetDescription>
          <AppSidebar
            sections={navigation}
            currentPath={currentPath}
            collapsed={false}
            onToggleCollapsed={() => setMobileOpen(false)}
            onNavigate={() => setMobileOpen(false)}
            onAction={onNavigateAction}
            appName={appName}
            showCollapseToggle={false}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}

export function PageContainer({
  children,
  className,
  width = "wide",
}: {
  children: ReactNode;
  className?: string;
  width?: "wide" | "content" | "full";
}) {
  const maxWidth =
    width === "content"
      ? "max-w-4xl"
      : width === "wide"
        ? "max-w-[var(--content-max-width)]"
        : "max-w-none";
  return (
    <div className={`mx-auto w-full ${maxWidth} px-4 py-6 sm:px-6 lg:px-8 ${className ?? ""}`}>
      {children}
    </div>
  );
}

export function PageActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="text-muted-foreground mb-1 text-xs font-medium">{eyebrow}</p>}
        <h1 className="text-foreground text-2xl leading-8 font-semibold tracking-tight sm:text-[1.75rem]">
          {title}
        </h1>
        {description && (
          <p className="text-muted-foreground mt-1.5 max-w-2xl text-sm leading-6">{description}</p>
        )}
      </div>
      {actions && <PageActions>{actions}</PageActions>}
    </div>
  );
}
