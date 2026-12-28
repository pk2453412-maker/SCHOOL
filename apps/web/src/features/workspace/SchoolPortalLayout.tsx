"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, CalendarRange, Lock } from "lucide-react";
import { GlobalSearchDialog } from "@/features/global-search/GlobalSearchDialog";
import { PrincipalWebsite, usePrincipalWebsite } from "@/features/school-dashboard/PrincipalWebsite";
import styles from "@/features/school-dashboard/principal-website.module.css";
import modules from "@/features/school-dashboard/principal-modules.module.css";
import { MobilePortalNavigation } from "./MobilePortalNavigation";
import { SchoolHeader } from "./SchoolHeader";
import { SchoolSidebar } from "./SchoolSidebar";
import type { ClientSchoolWorkspaceData } from "./workspace-types";

export function SchoolPortalLayout({
  workspace,
  children,
  demoMode = false,
  demoCurrentPath,
  demoViewport,
  onDemoSelectSchool,
  onDemoSelectBranch,
  onDemoSelectSession,
}: {
  workspace: ClientSchoolWorkspaceData;
  children: ReactNode;
  demoMode?: boolean;
  demoCurrentPath?: string;
  demoViewport?: "desktop" | "tablet" | "mobile";
  onDemoSelectSchool?: (schoolId: string) => void | Promise<void>;
  onDemoSelectBranch?: (branchId: string | null) => void | Promise<void>;
  onDemoSelectSession?: (sessionId: string) => void | Promise<void>;
}) {
  const realPathname = usePathname() || "/portal";
  const currentPath = demoCurrentPath ?? realPathname;
  const { isPrincipal, layout } = usePrincipalWebsite(workspace);
  const principalLayout = isPrincipal && layout !== "standard" && (!demoViewport || demoViewport === "desktop");
  const compact = principalLayout && layout === "compact";
  const principalModule = principalLayout && !["/portal", "/portal/", "/portal/dashboard"].includes(currentPath);
  const router = useRouter();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(workspace.sidebarCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [favoriteModuleKeys, setFavoriteModuleKeys] = useState(workspace.favoriteModuleKeys);


  useEffect(() => {
    void Promise.resolve().then(() => {
      setFavoriteModuleKeys(workspace.favoriteModuleKeys);
      setCollapsed(workspace.sidebarCollapsed);
    });
  }, [workspace.context.schoolId, workspace.favoriteModuleKeys, workspace.sidebarCollapsed]);

  const handleToggleCollapsed = async () => {
    const next = !collapsed;
    setCollapsed(next);
    if (demoMode) return;
    await fetch("/api/v1/school/workspace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sidebarCollapsed: next }),
    }).catch(() => undefined);
  };

  const handleToggleFavorite = async (moduleKey: string) => {
    setFavoriteModuleKeys((prev) =>
      prev.includes(moduleKey) ? prev.filter((k) => k !== moduleKey) : [...prev, moduleKey],
    );
    if (demoMode) return;
    const res = await fetch("/api/v1/school/navigation/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ moduleKey }),
    }).catch(() => null);
    if (res?.ok) {
      const json = await res.json();
      if (Array.isArray(json.data?.favoriteModuleKeys)) {
        setFavoriteModuleKeys(json.data.favoriteModuleKeys);
      }
    }
  };

  const switchSchoolFromMobile = async (schoolId: string) => {
    if (onDemoSelectSchool) {
      await onDemoSelectSchool(schoolId);
      return;
    }
    if (demoMode) return;
    const res = await fetch("/api/v1/school/workspace/switch-school", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ schoolId }),
    });
    if (res.ok) {
      queryClient.clear();
      window.location.assign("/portal");
    }
  };

  const switchBranchFromMobile = async (branchId: string | null) => {
    if (onDemoSelectBranch) {
      await onDemoSelectBranch(branchId);
      return;
    }
    if (demoMode) return;
    const res = await fetch("/api/v1/school/workspace/switch-branch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ branchId }),
    });
    if (res.ok) {
      queryClient.clear();
      router.refresh();
    }
  };

  const switchSessionFromMobile = async (sessionId: string) => {
    if (onDemoSelectSession) {
      await onDemoSelectSession(sessionId);
      return;
    }
    if (demoMode) return;
    const res = await fetch("/api/v1/school/workspace/switch-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ academicSessionId: sessionId }),
    });
    if (res.ok) {
      queryClient.clear();
      router.refresh();
    }
  };

  // Visual Website Builder owns the full screen viewport; render only a slim ERP return strip
  const isVisualBuilder =
    !demoMode &&
    (currentPath === "/portal/website/builder" ||
      currentPath.startsWith("/portal/website/builder/") ||
      currentPath === "/website/builder" ||
      currentPath.startsWith("/website/builder/"));

  if (isVisualBuilder) {
    return (
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <div className="flex h-10 items-center justify-between border-b border-border bg-card px-3 text-xs">
          <Link href="/portal/website" className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary">
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Return to {workspace.branding.shortName} ERP
          </Link>
          <span className="text-muted-foreground">Visual Website Builder</span>
        </div>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    );
  }


  const portal = (
    <div className={`flex min-h-screen bg-background text-foreground ${principalLayout ? styles.site : ""} ${compact ? styles.compact : ""}`}>
      {!principalLayout && <aside
        aria-label="School ERP navigation sidebar"
        className="sticky top-0 z-20 hidden h-screen shrink-0 border-r border-border bg-card transition-[width] duration-200 lg:block"
        style={{ width: collapsed ? "4.25rem" : "16rem" }}
      >
        <SchoolSidebar
          branding={workspace.branding}
          branchName={workspace.currentBranch?.name ?? null}
          sessionCode={workspace.currentSession?.code ?? null}
          sections={workspace.navigationSections}
          currentPath={currentPath}
          collapsed={collapsed}
          onToggleCollapsed={handleToggleCollapsed}
          favoriteModuleKeys={favoriteModuleKeys}
          recentPaths={workspace.recentPaths}
          onToggleFavorite={handleToggleFavorite}
          websiteSummary={workspace.websiteSummary}
        />
      </aside>}

      <div className="flex min-w-0 flex-1 flex-col">
        <SchoolHeader
          workspace={workspace}
          currentPath={currentPath}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onDemoSelectSchool={onDemoSelectSchool}
          onDemoSelectBranch={onDemoSelectBranch}
          onDemoSelectSession={onDemoSelectSession}
          demoMode={demoMode}
        />

        {workspace.context.schoolStatus === "SUSPENDED" && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-xs text-destructive"
          >
            <span className="flex items-center gap-2 font-medium">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              This school account is currently suspended. Operational modules are locked until billing is resolved.
            </span>
            <Link href="/portal/billing" className="font-semibold underline">
              Review subscription & billing →
            </Link>
          </div>
        )}

        {workspace.isHistoricalSessionViewing && workspace.currentSession && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-amber-500/10 px-4 py-1.5 text-xs text-amber-800 dark:text-amber-200">
            <span className="flex items-center gap-2 font-medium">
              <CalendarRange className="size-3.5 shrink-0" aria-hidden="true" />
              Viewing academic session {workspace.currentSession.code} ({workspace.currentSession.name}).
              {workspace.isLockedSessionViewing && (
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Lock className="size-3" aria-hidden="true" /> Locked session policy active
                </span>
              )}
            </span>
            <span className="text-[11px] opacity-85">
              Personal viewing context only — global school session is unchanged.
            </span>
          </div>
        )}

        <main className={`min-w-0 flex-1 ${principalModule ? modules.page : ""}`}>{children}</main>
      </div>

      <MobilePortalNavigation
        open={mobileOpen}
        onOpenChange={setMobileOpen}
        workspace={workspace}
        favoriteModuleKeys={principalLayout ? favoriteModuleKeys : workspace.favoriteModuleKeys}
        currentPath={currentPath}
        onToggleFavorite={handleToggleFavorite}
        onSelectSchool={switchSchoolFromMobile}
        onSelectBranch={switchBranchFromMobile}
        onSelectSession={switchSessionFromMobile}
      />

      <GlobalSearchDialog
        schoolId={workspace.context.schoolId}
        open={searchOpen}
        onOpenChange={setSearchOpen}
        demoItems={
          demoMode
            ? workspace.navigationSections.flatMap((sec) =>
                sec.items.map((item) => ({
                  id: item.key,
                  category: "navigation" as const,
                  categoryLabel: sec.label,
                  title: item.label,
                  subtitle: `${workspace.branding.shortName} · ${sec.label}`,
                  href: "/dev/school-dashboard",
                })),
              )
            : undefined
        }
      />
    </div>
  );

  return isPrincipal ? (
    <PrincipalWebsite
      enabled={principalLayout}
      compact={compact}
      workspace={workspace}
      currentPath={currentPath}
      openMenu={() => setMobileOpen(true)}
      demoMode={demoMode}
    >
      {portal}
    </PrincipalWebsite>
  ) : portal;
}
