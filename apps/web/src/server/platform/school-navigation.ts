import "server-only";
import { cache } from "react";
import { getEffectivePlatformPermissions, type VerifiedPlatformActor } from "@arclivo/permissions/server";
import { schoolSections } from "@/features/platform/school-links";

// Presentation only. Each read and write still enforces its own permission.
export const schoolNavigation = cache(async (actor: VerifiedPlatformActor) => {
  const grants = await getEffectivePlatformPermissions(actor);
  const keys = new Set(grants.filter((grant) => grant.scopes.includes("PLATFORM")).map((grant) => grant.permissionKey));
  const sections = schoolSections.filter(([, , ...required]) => required.every((key) => keys.has(key)))
    .map(([route, label]) => ({ route, label }));
  return { keys, sections, visible: new Set(sections.map(({ route }) => route)) };
});
