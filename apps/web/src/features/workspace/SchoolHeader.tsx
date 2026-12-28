"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, Menu, Plus, Search } from "lucide-react";
import { PrincipalNavigation, usePrincipalView } from "@/features/school-dashboard/PrincipalWebsite";
import styles from "@/features/school-dashboard/principal-website.module.css";
import { SchoolBranding } from "./SchoolBranding";
import { Popover, PopoverContent, PopoverTrigger, ThemeToggle } from "@arclivo/ui";
import { resolveAvailableQuickActions } from "@/features/dashboard-widgets/quick-actions";
import { NotificationCenter } from "@/features/notifications/NotificationCenter";
import { AcademicSessionSwitcher } from "./AcademicSessionSwitcher";
import { AccountMenu } from "./AccountMenu";
import { BranchSwitcher } from "./BranchSwitcher";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import type { ClientSchoolWorkspaceData } from "./workspace-types";

export function SchoolHeader({
  workspace,
  currentPath,
  onOpenSearch,
  onOpenMobileMenu,
  onDemoSelectSchool,
  onDemoSelectBranch,
  onDemoSelectSession,
  demoMode = false,
}: {
  workspace: ClientSchoolWorkspaceData;
  currentPath: string;
  onOpenSearch: () => void;
  onOpenMobileMenu: () => void;
  onDemoSelectSchool?: (schoolId: string) => void | Promise<void>;
  onDemoSelectBranch?: (branchId: string | null) => void | Promise<void>;
  onDemoSelectSession?: (sessionId: string) => void | Promise<void>;
  demoMode?: boolean;
}) {
  const principal = usePrincipalView();
  const compact = principal?.compact;
  const [quickOpen, setQuickOpen] = useState(false);

  const quickActions = useMemo(
    () =>
      resolveAvailableQuickActions({
        schoolStatus: workspace.context.schoolStatus,
        permissions: new Set(workspace.context.permissions),
        enabledFeatures: new Set(workspace.context.enabledFeatures),
      }),
    [workspace],
  );

  const breadcrumbs = useMemo(() => {
    const clean = currentPath.split("?")[0] ?? "/portal";
    const segments = clean.split("/").filter(Boolean);
    if (segments.length === 0) return [{ label: "Portal", href: "/portal" }];
    return segments.slice(0, 4).map((seg, idx) => {
      const href = "/" + segments.slice(0, idx + 1).join("/");
      const label = seg.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
      return { label, href };
    });
  }, [currentPath]);

  const roleLabel = workspace.context.roleNames[0] ?? workspace.user.membershipType;
  const branchLabel = workspace.currentBranch?.name ?? `All authorized (${workspace.authorizedBranches.length})`;

  const toolbar = (
    <>
      <div className="flex min-w-0 items-center gap-2">
        {principal ? (
          <div className={styles.identity}>
            <div className={styles.crest}>
              {workspace.branding.logoUrl ? (
                <SchoolBranding {...workspace.branding} compact />
              ) : <BookOpen size={23} aria-hidden />}
            </div>
            <div>
              <strong title={workspace.branding.schoolName}>{workspace.branding.schoolName}</strong>
              <small>Principal portal{workspace.currentSession && ` · ${workspace.currentSession.code}`}</small>
            </div>
          </div>
        ) : <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open school navigation menu"
          className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-muted lg:hidden"
        >
          <Menu className="size-4" aria-hidden="true" />
        </button>}

        {!compact && (!principal || workspace.availableWorkspaces.length > 1) && <WorkspaceSwitcher
          popoverClassName={principal ? styles.panel : undefined}
          currentSchoolName={workspace.branding.schoolName}
          currentSchoolCode={workspace.branding.schoolCode}
          availableWorkspaces={workspace.availableWorkspaces}
          onSelectSchool={onDemoSelectSchool}
          demoMode={demoMode}
        />}

        {!compact && <BranchSwitcher
          currentBranch={workspace.currentBranch}
          authorizedBranches={workspace.authorizedBranches}
          canSwitchBranch={workspace.canSwitchBranch}
          canViewAllBranches={workspace.canViewAllBranches}
          onSelectBranch={onDemoSelectBranch}
          demoMode={demoMode}
        />}

        {!compact && (!principal || workspace.availableSessions.length > 1) && <AcademicSessionSwitcher
          currentSession={workspace.currentSession}
          availableSessions={workspace.availableSessions}
          onSelectSession={onDemoSelectSession}
          demoMode={demoMode}
        />}

        {!principal && <nav aria-label="Breadcrumb" className="hidden items-center gap-1 pl-2 text-xs text-muted-foreground xl:flex">
          {breadcrumbs.map((crumb, idx) => (
            <span key={crumb.href} className="flex items-center gap-1">
              {idx > 0 && <ChevronRight className="size-3" aria-hidden="true" />}
              <Link
                href={crumb.href}
                className={
                  idx === breadcrumbs.length - 1
                    ? "font-medium text-foreground"
                    : "hover:text-foreground"
                }
              >
                {crumb.label}
              </Link>
            </span>
          ))}
        </nav>}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Open global school search"
          className="inline-flex h-8 items-center gap-2 rounded-md border border-border bg-background px-2.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Search className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Search...</span>
          <kbd className="hidden rounded border border-border bg-muted px-1 text-[10px] md:inline">
            Ctrl+K
          </kbd>
        </button>

        {!compact && quickActions.length > 0 && (
          <Popover open={quickOpen} onOpenChange={setQuickOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label="Quick actions"
                aria-expanded={quickOpen}
                className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className={`w-64 p-1.5 ${principal ? styles.panel : ""}`}>
              <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Quick actions
              </p>
              <div className="space-y-0.5">
                {quickActions.slice(0, 8).map((action) => (
                  <Link
                    key={action.key}
                    href={action.href}
                    onClick={() => setQuickOpen(false)}
                    className="block rounded-md px-2 py-1.5 text-xs hover:bg-muted"
                  >
                    <span className="block font-medium text-foreground">{action.label}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {action.description}
                    </span>
                  </Link>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        )}

        <NotificationCenter
          popoverClassName={principal ? `${styles.panel} ${styles.notifications}` : undefined}
          initialUnreadCount={workspace.unreadNotificationCount}
          demoItems={
            demoMode
              ? [
                  {
                    id: "demo-notif-1",
                    category: "admissions",
                    severity: "INFO",
                    title: "Demonstration admission alert",
                    body: "Sample notification preview inside /dev/school-dashboard.",
                    actionHref: "/portal/admissions",
                    isRead: false,
                    createdAt: new Date().toISOString(),
                  },
                ]
              : undefined
          }
        />

        {!compact && <div className="hidden sm:block">
          <ThemeToggle />
        </div>}

        <AccountMenu
          popoverClassName={principal ? `${styles.panel} ${styles.account}` : undefined}
          user={workspace.user}
          roleLabel={roleLabel}
          schoolName={workspace.branding.schoolName}
          branchLabel={branchLabel}
          multipleWorkspaces={workspace.availableWorkspaces.length > 1}
          showRole={!!principal}
        />
      </div>
    </>
  );

  return principal ? (
    <>
      <header className={styles.mast}>
        <div className={styles.toolbar}>{toolbar}</div>
        {!compact && <PrincipalNavigation path={currentPath} />}
      </header>
      {compact && <PrincipalNavigation path={currentPath} />}
    </>
  ) : (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-card/95 px-3 backdrop-blur sm:px-4">
      {toolbar}
    </header>
  );
}
