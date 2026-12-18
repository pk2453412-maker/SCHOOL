"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { RoleAwareNavigation } from "@/features/navigation/RoleAwareNavigation";
import type { NavigationResolutionSection } from "@/features/navigation/erp-module-registry";
import { SchoolBranding } from "./SchoolBranding";
import type { ClientSchoolWorkspaceData } from "./workspace-types";

export function SchoolSidebar({
  branding,
  branchName,
  sessionCode,
  sections,
  currentPath,
  collapsed,
  onToggleCollapsed,
  favoriteModuleKeys,
  recentPaths,
  onToggleFavorite,
  onNavigate,
  websiteSummary,
}: {
  branding: ClientSchoolWorkspaceData["branding"];
  branchName: string | null;
  sessionCode: string | null;
  sections: NavigationResolutionSection[];
  currentPath: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  favoriteModuleKeys: string[];
  recentPaths: string[];
  onToggleFavorite?: (moduleKey: string) => void;
  onNavigate?: () => void;
  websiteSummary?: ClientSchoolWorkspaceData["websiteSummary"];
}) {
  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex h-14 items-center justify-between gap-2 border-b border-border px-3">
        <SchoolBranding
          schoolName={branding.schoolName}
          shortName={branding.shortName}
          schoolCode={branding.schoolCode}
          monogram={branding.monogram}
          logoUrl={branding.logoUrl}
          schoolStatus={branding.schoolStatus}
          branchName={branchName}
          sessionCode={sessionCode}
          compact={collapsed}
        />
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground lg:inline-flex"
        >
          {collapsed ? (
            <PanelLeftOpen className="size-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <RoleAwareNavigation
        sections={sections}
        currentPath={currentPath}
        collapsed={collapsed}
        favoriteModuleKeys={favoriteModuleKeys}
        recentPaths={recentPaths}
        onToggleFavorite={onToggleFavorite}
        onNavigate={onNavigate}
        websiteSummary={websiteSummary}
      />

      {!collapsed && (
        <div className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
          Arclivo School Cloud ERP
        </div>
      )}
    </div>
  );
}
