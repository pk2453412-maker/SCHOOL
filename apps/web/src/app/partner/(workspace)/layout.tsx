import "@/features/sales/partner.css";
import "@/features/sales/partner-sales.css";
import "@/features/sales/partner-account.css";
import { DraftSync } from "@/features/sales/PartnerLeadEntry";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { AccessDeniedState } from "@arclivo/ui";
import { filterNavigationByPermissions } from "@arclivo/permissions";
import { getEffectivePlatformPermissions } from "@arclivo/permissions/server";
import { PlatformAppShell } from "@/features/platform/platform-app-shell";
import { partnerNavigation } from "@/features/platform/platform-navigation";
import { partnerReturnPath } from "@/features/sales/partner-return-path";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformProfile } from "@/server/platform/platform-reporting.service";

export default async function PartnerWorkspaceLayout({ children }: { children: ReactNode }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    const path = partnerReturnPath((await headers()).get("x-arclivo-pathname"));
    redirect("/partner/sign-in?next=" + encodeURIComponent(path));
  }
  const [profile, grants] = await Promise.all([getPlatformProfile(actor), getEffectivePlatformPermissions(actor)]);
  if (profile.role === "Admin") redirect("/admin");
  if (profile.role !== "Sales Partner") return <AccessDeniedState />;
  const keys = new Set(grants.map((grant) => grant.permissionKey));
  if (keys.has("platform.sales.view_leads")) keys.add("platform.sales.leads.view");
  if (keys.has("platform.sales.manage_prospects")) keys.add("platform.sales.view_prospects");
  return <PlatformAppShell partner navigation={filterNavigationByPermissions(partnerNavigation, keys)} profile={profile}><DraftSync owner={actor.userId} />{children}</PlatformAppShell>;
}
