"use client";

import { NativeSelect, Sheet, SheetContent, SheetDescription, SheetTitle } from "@arclivo/ui";
import { RoleAwareNavigation } from "@/features/navigation/RoleAwareNavigation";
import { SchoolBranding } from "./SchoolBranding";
import type { ClientSchoolWorkspaceData } from "./workspace-types";

export function MobilePortalNavigation({
  open,
  onOpenChange,
  workspace,
  currentPath,
  onToggleFavorite,
  onSelectSchool,
  onSelectBranch,
  onSelectSession,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: ClientSchoolWorkspaceData;
  currentPath: string;
  onToggleFavorite?: (moduleKey: string) => void;
  onSelectSchool?: (schoolId: string) => void | Promise<void>;
  onSelectBranch?: (branchId: string | null) => void | Promise<void>;
  onSelectSession?: (sessionId: string) => void | Promise<void>;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="flex w-[min(20rem,90vw)] flex-col p-0">
        <SheetTitle className="sr-only">School ERP Navigation</SheetTitle>
        <SheetDescription className="sr-only">
          Switch school workspace, branch, session, or navigate ERP modules.
        </SheetDescription>

        <div className="border-b border-border px-3 py-3">
          <SchoolBranding
            schoolName={workspace.branding.schoolName}
            shortName={workspace.branding.shortName}
            schoolCode={workspace.branding.schoolCode}
            monogram={workspace.branding.monogram}
            logoUrl={workspace.branding.logoUrl}
            schoolStatus={workspace.branding.schoolStatus}
            branchName={workspace.currentBranch?.name ?? null}
            sessionCode={workspace.currentSession?.code ?? null}
          />
        </div>

        <div className="space-y-2 border-b border-border bg-muted/20 px-3 py-2.5">
          {workspace.availableWorkspaces.length > 1 && onSelectSchool && (
            <NativeSelect
              aria-label="Mobile school selector"
              value={workspace.context.schoolId}
              onChange={(e) => onSelectSchool(e.currentTarget.value)}
              className="h-8 text-xs"
            >
              {workspace.availableWorkspaces.map((ws) => (
                <option key={ws.schoolId} value={ws.schoolId}>
                  {ws.schoolName} ({ws.schoolCode})
                </option>
              ))}
            </NativeSelect>
          )}
          {workspace.authorizedBranches.length > 0 && onSelectBranch && (
            <NativeSelect
              aria-label="Mobile branch selector"
              value={workspace.currentBranch?.id ?? "__ALL__"}
              onChange={(e) =>
                onSelectBranch(e.currentTarget.value === "__ALL__" ? null : e.currentTarget.value)
              }
              className="h-8 text-xs"
            >
              {workspace.canViewAllBranches && (
                <option value="__ALL__">
                  All authorized branches ({workspace.authorizedBranches.length})
                </option>
              )}
              {workspace.authorizedBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </NativeSelect>
          )}
          {workspace.availableSessions.length > 0 && onSelectSession && (
            <NativeSelect
              aria-label="Mobile academic session selector"
              value={workspace.currentSession?.id ?? ""}
              onChange={(e) => onSelectSession(e.currentTarget.value)}
              className="h-8 text-xs"
            >
              {workspace.availableSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  Session: {s.code}
                </option>
              ))}
            </NativeSelect>
          )}
        </div>

        <RoleAwareNavigation
          sections={workspace.navigationSections}
          currentPath={currentPath}
          collapsed={false}
          favoriteModuleKeys={workspace.favoriteModuleKeys}
          recentPaths={workspace.recentPaths}
          onToggleFavorite={onToggleFavorite}
          onNavigate={() => onOpenChange(false)}
          websiteSummary={workspace.websiteSummary}
        />
      </SheetContent>
    </Sheet>
  );
}
