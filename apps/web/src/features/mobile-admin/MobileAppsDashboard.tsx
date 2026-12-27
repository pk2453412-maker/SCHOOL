"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { SchoolAppTable, type SchoolApplicationListItem } from "./BuildOperationsPanels";

type DashboardData = {
  applications: SchoolApplicationListItem[];
  metrics: {
    registeredApplications: number;
    configuredAndroidApplications: number;
    successfulAndroidBuilds: number;
    failedAndroidBuilds: number;
    configuredPwaApplications: number;
    pendingBuildJobs: number;
    activeBuildJobs: number;
    publishedAndroid: number;
    publishedPwa: number;
    approvals: number;
    requests: number | null;
    activations: number | null;
    trackedArtifactBytes: string | null;
    latestApplicationVersion: string | null;
  };
};

export function MobileAppsDashboard({ canCreate, schoolId }: { canCreate: boolean; schoolId?: string }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);
  function refresh() { setError(null); setData(null); setAttempt(n => n+1); }

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/v1/platform/mobile-apps" + (schoolId ? "?schoolId=" + encodeURIComponent(schoolId) : ""), { signal: controller.signal })
      .then(async (response) => {
        const json = (await response.json()) as { data?: DashboardData; error?: { message: string } };
        if (!response.ok || !json.data) throw new Error(json.error?.message ?? "Failed to load mobile applications.");
        if (!controller.signal.aborted) setData(json.data);
      })
      .catch((err) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Failed to load mobile applications."); });
    return () => controller.abort();
  }, [schoolId, attempt]);

  if (error) return <InlineAlert variant="error">{error} <Button size="sm" onClick={refresh}>Retry</Button></InlineAlert>;
  if (!data) return <InlineAlert>Loading mobile applications...</InlineAlert>;

  const metricCards = [
    ["Registered applications", data.metrics.registeredApplications],
    ["Configured Android", data.metrics.configuredAndroidApplications],
    ["Successful builds", data.metrics.successfulAndroidBuilds],
    ["Failed builds", data.metrics.failedAndroidBuilds],
    ["Configured iPhone PWAs", data.metrics.configuredPwaApplications],
    ["Pending build jobs", data.metrics.pendingBuildJobs],
    ["Active build jobs", data.metrics.activeBuildJobs],
    ["Latest app version", data.metrics.latestApplicationVersion ?? "None"],
    ["Indexed APK storage (MiB)", data.metrics.trackedArtifactBytes === null ? "Unavailable" : (Number(data.metrics.trackedArtifactBytes) / 1048576).toFixed(1)],
  ] as const;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={refresh}>Refresh</Button>
          <Button asChild variant="outline"><Link href="/admin/mobile-apps/releases">Releases</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/mobile-apps/distribution-settings">Distribution settings</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/mobile-apps/build-queue">Build queue</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/mobile-apps/build-logs">Build logs</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/mobile-apps/settings">Build settings</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/mobile-apps/bulk-updates">Bulk updates</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/mobile-apps/analytics">Distribution analytics</Link></Button>
        </div>
        {canCreate ? (
          <Button asChild><Link href="/admin/mobile-apps/new">Create school application</Link></Button>
        ) : (
          <p className="self-center text-sm text-muted-foreground">
            Application creation requires the platform application-create permission.
          </p>
        )}
      </div>
      <section className="grid gap-4 rounded-xl bg-slate-950 p-5 text-white sm:grid-cols-3" aria-label="Release activity">
        <Link href="/admin/mobile-apps/releases" className="hover:underline">Awaiting approval<span className="mt-1 block text-3xl font-semibold text-amber-300">{data.metrics.approvals}</span></Link>
        <Link href="/admin/mobile-apps/build-queue" className="hover:underline">Queued and active builds<span className="mt-1 block text-3xl font-semibold">{data.metrics.pendingBuildJobs + data.metrics.activeBuildJobs}</span></Link>
        <Link href="/admin/mobile-apps/build-logs" className="hover:underline">Failed builds<span className="mt-1 block text-3xl font-semibold">{data.metrics.failedAndroidBuilds}</span></Link>
      </section>
      <details><summary className="cursor-pointer text-sm font-medium">Application and storage metrics</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {metricCards.map(([label, value]) => (
          <Card key={label}>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs font-medium text-muted-foreground">{label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      </details>
      {schoolId && <Link className="text-sm text-primary hover:underline" href="/admin/mobile-apps">Show applications for all schools</Link>}
      <SchoolAppTable applications={data.applications} />
    </div>
  );
}
