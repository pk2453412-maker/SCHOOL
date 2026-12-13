import { AccessDeniedState } from "@arclivo/ui";
import { filterNavigationByPermissions } from "@arclivo/permissions";
import { getEffectivePlatformPermissions } from "@arclivo/permissions/server";
import { PlatformAppShell } from "@/features/platform/platform-app-shell";
import { platformNavigation } from "@/features/platform/platform-navigation";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformProfile } from "@/server/platform/platform-reporting.service";
import type { ReactNode } from "react";

export default async function PlatformLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  const [grants, profile] = await Promise.all([
    getEffectivePlatformPermissions(actor),
    getPlatformProfile(actor),
  ]);
  const permissionKeys = new Set(grants.map((grant) => grant.permissionKey));
  const navigation = filterNavigationByPermissions(platformNavigation, permissionKeys);

  return (
    <PlatformAppShell navigation={navigation} profile={profile}>
      {children}
    </PlatformAppShell>
  );
}
