import type { ReactNode } from "react";
import { getEffectivePlatformPermissions } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { systemDestinations } from "@/features/platform/system-destinations";
import { SystemNav } from "@/features/platform/system-nav";

export default async function SystemLayout({children}: {children: ReactNode}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return null;
  const permissions = await getEffectivePlatformPermissions(actor);
  const links = systemDestinations(new Set(permissions.map(item => item.permissionKey)))
    .flatMap(({ label, href }) => href ? [{ label, href }] : []);
  return <><SystemNav links={links} />{children}</>;
}
