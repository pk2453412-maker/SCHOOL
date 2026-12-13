"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";

type ApplicationRow = {
  id: string;
  schoolName: string;
  schoolCode: string;
  applicationName: string;
  shortName: string;
  status: string;
  androidPackage: string | null;
  pwaConfigured: boolean;
  latestBuildStatus: string | null;
};

type DashboardData = {
  applications: ApplicationRow[];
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
  };
};

export function MobileAppsDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/v1/platform/mobile-apps")
      .then(async (response) => {
        const json = (await response.json()) as { data?: DashboardData; error?: { message: string } };
        if (!response.ok) throw new Error(json.error?.message ?? "Failed to load mobile applications.");
        setData(json.data ?? null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load mobile applications."));
  }, []);

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!data) return <InlineAlert>Loading mobile applications...</InlineAlert>;

  const metricCards = [
    ["Registered applications", data.metrics.registeredApplications],
    ["Configured Android", data.metrics.configuredAndroidApplications],
    ["Successful builds", data.metrics.successfulAndroidBuilds],
    ["Failed builds", data.metrics.failedAndroidBuilds],
    ["Configured PWAs", data.metrics.configuredPwaApplications],
    ["Pending jobs", data.metrics.pendingBuildJobs],
    ["Active jobs", data.metrics.activeBuildJobs],
    ["Published Android", data.metrics.publishedAndroid],
    ["Published iPhone", data.metrics.publishedPwa],
    ["Awaiting approval", data.metrics.approvals],
    ["Download requests (30 days)", data.metrics.requests ?? "Unavailable"],
    ["Authenticated activations (30 days)", data.metrics.activations ?? "Unavailable"],
    ["Indexed APK storage (MiB)", data.metrics.trackedArtifactBytes === null ? "Unavailable" : (Number(data.metrics.trackedArtifactBytes) / 1048576).toFixed(1)],
  ] as const;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-end gap-2">
        <Button asChild variant="outline"><Link href="/admin/mobile-apps/bulk-updates">Bulk updates</Link></Button>
        <Button asChild variant="outline"><Link href="/admin/mobile-apps/analytics">Distribution analytics</Link></Button>
        <Button asChild><Link href="/admin/mobile-apps/new">Create school application</Link></Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metricCards.map(([label, value]) => (
          <Card key={label}>
            <CardHeader><CardTitle className="text-sm text-muted-foreground">{label}</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-semibold">{value}</p></CardContent>
          </Card>
        ))}
      </div>
      {data.applications.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">
          No school applications have been configured.
        </CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {data.applications.map((application) => (
            <Card key={application.id}>
              <CardContent className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="font-semibold">{application.applicationName}</p>
                  <p className="text-sm text-muted-foreground">{application.schoolName} · {application.schoolCode}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{application.androidPackage ?? "Android identifier pending"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={application.status === "READY" ? "default" : "secondary"}>{application.status}</Badge>
                  {application.latestBuildStatus ? <Badge variant="secondary">{application.latestBuildStatus}</Badge> : null}
                  {application.pwaConfigured ? <Badge>PWA configured</Badge> : null}
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/admin/mobile-apps/${application.id}`}>Open</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
