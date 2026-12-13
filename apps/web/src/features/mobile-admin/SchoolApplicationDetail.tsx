"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";

type Detail = {
  id: string;
  applicationName: string;
  shortName: string;
  status: string;
  school: { name:string; schoolCode:string; slug:string };
  identifier: { androidPackage:string; pwaStableId:string } | null;
  branding: { primaryColor:string; secondaryColor:string; backgroundColor:string } | null;
  configuration: { applicationVersion:string; androidVersionCode:number; approvedStartUrl:string } | null;
  pwaManifest: { assetVersion:number; startUrl:string } | null;
  androidBuilds: Array<{ id:string; status:string; buildStartedAt:string|null; buildCompletedAt:string|null; failureReason:string|null }>;
  features: Array<{ featureKey:string; enabled:boolean }>;
};

async function fetchApplicationDetail(applicationId: string, signal?: AbortSignal): Promise<Detail> {
  const response = await fetch(`/api/v1/platform/mobile-apps/${applicationId}`, { signal });
  const json = (await response.json()) as { data?: Detail; error?: { message: string } };
  if (!response.ok || !json.data) throw new Error(json.error?.message ?? "Failed to load application.");
  return json.data;
}

export function SchoolApplicationDetail({ applicationId }: { applicationId:string }) {
  const [detail, setDetail] = useState<Detail|null>(null);
  const [error, setError] = useState<string|null>(null);
  const [busy, setBusy] = useState<string|null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchApplicationDetail(applicationId, controller.signal).then((application) => {
      if (!controller.signal.aborted) setDetail(application);
    }).catch((err) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Failed to load.");
    });
    return () => controller.abort();
  }, [applicationId]);

  async function action(path:string, label:string) {
    setBusy(label); setError(null);
    try {
      const response = await fetch(`/api/v1/platform/mobile-apps/${applicationId}/${path}`, { method:"POST" });
      const json = (await response.json()) as { error?:{message:string} };
      if (!response.ok) throw new Error(json.error?.message ?? `Failed to ${label.toLowerCase()}.`);
      setDetail(await fetchApplicationDetail(applicationId));
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${label.toLowerCase()}.`);
    } finally {
      setBusy(null);
    }
  }

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!detail) return <InlineAlert>Loading school application...</InlineAlert>;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader><CardTitle>{detail.applicationName}</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex flex-wrap gap-2"><Badge>{detail.status}</Badge><Badge variant="secondary">{detail.school.name} · {detail.school.schoolCode}</Badge></div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Android package</p><p className="mt-1 font-mono">{detail.identifier?.androidPackage ?? "Pending"}</p></div>
            <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">PWA identity</p><p className="mt-1 font-mono">{detail.pwaManifest?.startUrl ?? `/app/${detail.school.slug}/`}</p></div>
            <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Version</p><p className="mt-1">{detail.configuration?.applicationVersion ?? "1.0.0"} · Code {detail.configuration?.androidVersionCode ?? 1}</p></div>
            <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Enabled features</p><p className="mt-1">{detail.features.filter((feature) => feature.enabled).map((feature) => feature.featureKey).join(", ") || "None"}</p></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void action("build-android","Queue Android build")} disabled={busy !== null}>{busy === "Queue Android build" ? "Queueing..." : "Queue Android APK build"}</Button>
            <Button variant="outline" onClick={() => void action("generate-pwa","Generate PWA")} disabled={busy !== null}>{busy === "Generate PWA" ? "Generating..." : "Generate PWA manifest"}</Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Brand preview</CardTitle></CardHeader>
        <CardContent>
          <div className="rounded-2xl border p-5" style={{borderTopColor:detail.branding?.primaryColor,borderTopWidth:4,backgroundColor:detail.branding?.backgroundColor}}>
            <p className="text-lg font-bold" style={{color:detail.branding?.primaryColor}}>{detail.applicationName}</p>
            <div className="mt-5 h-28 rounded-lg" style={{backgroundColor:detail.branding?.primaryColor}} />
            <p className="mt-3 text-xs text-muted-foreground">Fictional demonstration preview</p>
          </div>
        </CardContent>
      </Card>
      <Card className="lg:col-span-3">
        <CardHeader><CardTitle className="text-base">Build history</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {detail.androidBuilds.length === 0 ? <p className="text-sm text-muted-foreground">No Android builds queued yet.</p> : detail.androidBuilds.map((build) => (
            <div key={build.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
              <div><p className="font-mono text-xs">{build.id}</p>{build.failureReason ? <p className="text-destructive">{build.failureReason}</p> : null}</div>
              <Badge variant={build.status === "COMPLETED" ? "default" : build.status === "FAILED" ? "destructive" : "secondary"}>{build.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
