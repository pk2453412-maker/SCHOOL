import { AccessDeniedState } from "@arclivo/ui";
import { filterNavigationByPermissions } from "@arclivo/permissions";
import { getEffectivePlatformPermissions } from "@arclivo/permissions/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { PlatformAppShell } from "@/features/platform/platform-app-shell";
import { platformNavigation, quickCreate } from "@/features/platform/platform-navigation";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getCompanyAccountSettings, getCompanyProfile } from "@/server/platform/company-settings.service";
import { getPlatformProfile } from "@/server/platform/platform-reporting.service";
import { currentEpochMilliseconds } from "@/server/current-time";
import { WorkspaceAssistant } from "@/features/marketing/product-assistant/WorkspaceAssistant";
import { adminContextKey } from "@/server/platform/admin-assistant-context";

export default async function PlatformLayout({ children }: { children: ReactNode }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) redirect("/admin-login");

  const [grants, profile, requestHeaders] = await Promise.all([
    getEffectivePlatformPermissions(actor),
    getPlatformProfile(actor),
    headers(),
  ]);
  if (profile.role === "Sales Partner") {
    const path = requestHeaders.get("x-arclivo-pathname") ?? "";
    redirect(/^\/admin\/sales(?:\/|$)/.test(path) ? path.replace("/admin/sales", "/partner") : "/partner");
  }
  if (profile.role !== "Admin") return <AccessDeniedState />;
  const factorAge = actor.twoFactorVerifiedAt
    ? currentEpochMilliseconds() - actor.twoFactorVerifiedAt.getTime()
    : Infinity;
  if (factorAge < 0 || factorAge >= 15 * 60 * 1000) redirect("/admin-login");
  const keys = new Set(grants.map((grant) => grant.permissionKey));
  const [brand, account] = await Promise.all([
    keys.has("platform.configuration.manage") ? getCompanyProfile(actor).catch(() => null) : null,
    getCompanyAccountSettings(actor).catch(() => null),
  ]);
  return (
    <PlatformAppShell
      navigation={filterNavigationByPermissions(platformNavigation, keys)}
      profile={{ ...profile, photoUrl: account?.profile?.photoUrl }}
      brand={brand ? { name: brand.brandName || brand.companyName, logoUrl: brand.logoUrl } : undefined}
      themePreference={account?.preferences?.theme}
      quickActions={quickCreate.filter((action) => keys.has(action.permission))}
      showSearch={keys.has("platform.search.use")}
      showNotifications={keys.has("platform.notifications.view")}
    >
      {children}
      <WorkspaceAssistant key={adminContextKey(actor)} adminScope={adminContextKey(actor)} workspace="platform" role={profile.role} permissions={keys} />
    </PlatformAppShell>
  );
}
