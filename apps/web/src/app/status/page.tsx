import type { Metadata } from "next";
import { getPublicPlatformStatusSnapshot } from "@/server/marketing/platform-status.service";
import { PlatformStatusOverviewClient } from "@/features/marketing/platform-status";
import { PublicStatusMarketingShell } from "@/features/marketing/platform-status/PublicStatusMarketingShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Platform Status — Service Health & Incidents | Arclivo School Cloud",
  description:
    "Inspect live observed platform availability across public services, active incidents, scheduled maintenance windows, and historical interval coverage.",
  alternates: { canonical: "/status" },
};

export default async function PublicStatusRoute() {
  const snapshot = await getPublicPlatformStatusSnapshot();
  return (
    <PublicStatusMarketingShell>
      <PlatformStatusOverviewClient snapshot={snapshot} />
    </PublicStatusMarketingShell>
  );
}
