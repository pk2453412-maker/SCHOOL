import { redirect } from "next/navigation";
import { PlatformLogin } from "@/features/platform/platform-login";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformProfile } from "@/server/platform/platform-reporting.service";
import { currentEpochMilliseconds } from "@/server/current-time";

export default async function AdminLoginPage() {
  const actor = await getVerifiedPlatformActor();
  if (actor) {
    const profile = await getPlatformProfile(actor);
    if (profile.role === "Sales Partner") redirect("/partner");
    const age = actor.twoFactorVerifiedAt
      ? currentEpochMilliseconds() - actor.twoFactorVerifiedAt.getTime()
      : Infinity;
    if (profile.role === "Admin" && age >= 0 && age < 15 * 60 * 1000) redirect("/admin");
  }
  return <PlatformLogin mode="admin" />;
}
