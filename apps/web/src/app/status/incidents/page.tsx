import type { Metadata } from "next";
import { getPublicPlatformStatusSnapshot } from "@/server/marketing/platform-status.service";
import { IncidentArchiveClient } from "@/features/marketing/platform-status";
import { PublicStatusMarketingShell } from "@/features/marketing/platform-status/PublicStatusMarketingShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Published Incident History — Platform Status | Arclivo",
  description: "Chronological archive of formally published Arclivo platform incident advisories.",
  alternates: { canonical: "/status/incidents" },
};

export default async function StatusIncidentsArchiveRoute() {
  const snapshot = await getPublicPlatformStatusSnapshot();
  return (
    <PublicStatusMarketingShell>
      <IncidentArchiveClient incidents={snapshot.recentIncidents} />
    </PublicStatusMarketingShell>
  );
}
