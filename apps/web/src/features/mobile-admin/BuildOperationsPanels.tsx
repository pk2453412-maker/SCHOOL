"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";

export type SchoolApplicationListItem = {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolSlug?: string;
  applicationName: string;
  shortName: string;
  status: string;
  updatedAt?: string;
  androidPackage: string | null;
  pwaConfigured: boolean;
  latestBuildStatus: string | null;
  versionName?: string;
  versionCode?: number;
  primaryColor?: string;
};

export type SchoolDirectoryCandidate = {
  id: string;
  name: string;
  schoolCode: string;
  slug: string;
  status: string;
  primaryDomain?: string | null;
  subscriptionStatus?: string;
  planName?: string | null;
  existingApplicationId?: string | null;
};

export type BuildRow = {
  id: string;
  status: string;
  snapshotHash?: string;
  buildStartedAt: string | null;
  buildCompletedAt: string | null;
  failureReason: string | null;
  signatureVerified?: boolean;
  createdAt?: string;
  application?: { id: string; applicationName: string; slug: string };
  school?: { id: string; name: string; schoolCode: string };
  version?: { versionName: string; versionCode: number };
  artifacts?: Array<{
    id: string;
    fileSizeBytes: string;
    sha256: string;
    certificateFingerprint: string;
    versionName: string;
    versionCode: number;
    androidPackage: string;
    released: boolean;
    createdAt: string;
  }>;
};

export type BuildLogRow = {
  id: string;
  buildId: string | null;
  stage: string;
  level: string;
  message: string;
  createdAt: string;
};

type QueuePayload = {
  builds: BuildRow[];
  jobs: Array<{
    id: string;
    androidBuildId: string | null;
    buildType: string;
    queueName: string;
    status: string;
    attemptCount: number;
    startedAt: string | null;
    completedAt: string | null;
    createdAt: string;
  }>;
  logs: BuildLogRow[];
  logsAuthorized: boolean;
};

type GlobalSettingsPayload = {
  queueName: string;
  defaultConcurrency: number;
  defaultApiBaseUrl: string;
  signingRestrictedToPermission: string;
  preflight: {
    checkedAt: string;
    osPlatform: string;
    osRelease: string;
    cpuCount: number;
    ramTotalMb: number;
    ramFreeMb: number;
    diskFreeMb: number | null;
    androidSdkRoot: string | null;
    javaHome: string | null;
    androidBuildReady: boolean;
    signingReady: boolean;
    tools: Record<string, { available: boolean; path: string | null; version: string | null }>;
    missingPrerequisites: string[];
  };
};

const BUILD_STAGES = [
  "DRAFT",
  "VALIDATING",
  "QUEUED",
  "PREPARING",
  "BUILDING",
  "SIGNING",
  "VERIFYING",
  "COMPLETED",
] as const;

export function SchoolAppTable({ applications }: { applications: SchoolApplicationListItem[] }) {
  const [search, setSearch] = useState("");
  const filtered = applications.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.applicationName.toLowerCase().includes(q) ||
      item.schoolName.toLowerCase().includes(q) ||
      item.schoolCode.toLowerCase().includes(q) ||
      (item.androidPackage ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          aria-label="Search school applications"
          placeholder="Search by school, app name, code, or package ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-md rounded-md border bg-background px-3 py-2 text-sm"
        />
        <p className="text-xs text-muted-foreground">
          Showing {filtered.length} of {applications.length} registered applications
        </p>
      </div>
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No school applications match your filter.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map((application) => (
            <Card key={application.id}>
              <CardContent className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between">
                <div className="flex items-start gap-3">
                  <div
                    className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border text-xs font-bold text-white"
                    style={{ backgroundColor: application.primaryColor ?? "#4F46E5" }}
                  >
                    {application.shortName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold">{application.applicationName}</p>
                    <p className="text-sm text-muted-foreground">
                      {application.schoolName} · {application.schoolCode}
                    </p>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">
                      {application.androidPackage ?? "Android identifier pending"}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{application.status}</Badge>
                  <Badge variant="outline">
                    {application.pwaConfigured ? "iPhone PWA ready" : "PWA pending"}
                  </Badge>
                  {application.latestBuildStatus ? (
                    <Badge
                      variant={
                        application.latestBuildStatus === "COMPLETED"
                          ? "default"
                          : application.latestBuildStatus === "FAILED"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      APK {application.latestBuildStatus}
                    </Badge>
                  ) : null}
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/admin/mobile-apps/${application.id}`}>Manage</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/admin/mobile-apps/${application.id}/download-links`}>Install links</Link>
                  </Button>
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/admin/mobile-apps/${application.id}/preview`}>Preview</Link>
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

export function SchoolSelector({
  schools,
  selectedSchoolId,
  onSelect,
}: {
  schools: SchoolDirectoryCandidate[];
  selectedSchoolId: string;
  onSelect: (schoolId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const visible = schools.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.schoolCode.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q)
    );
  });
  const selected = schools.find((s) => s.id === selectedSchoolId) ?? null;

  return (
    <div className="space-y-3">
      <label className="block space-y-1">
        <span className="text-sm font-medium">Search verified schools</span>
        <input
          type="search"
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          placeholder="Filter by school name, code, or slug..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">School</span>
        <select
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          value={selectedSchoolId}
          onChange={(e) => onSelect(e.target.value)}
        >
          <option value="">Select a verified school</option>
          {visible.map((school) => (
            <option key={school.id} value={school.id} disabled={Boolean(school.existingApplicationId)}>
              {school.name} · {school.schoolCode}
              {school.existingApplicationId ? " (already configured)" : ""}
            </option>
          ))}
        </select>
      </label>
      {selected ? (
        <div className="grid gap-2 rounded-lg border bg-muted/30 p-3 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">School name & code</p>
            <p className="font-semibold">
              {selected.name} · {selected.schoolCode}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Primary domain</p>
            <p className="font-mono text-xs">{selected.primaryDomain ?? "Not mapped yet"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">School status</p>
            <Badge variant="outline">{selected.status}</Badge>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Subscription</p>
            <p className="text-xs font-medium">
              {selected.planName ? `${selected.planName} (${selected.subscriptionStatus})` : selected.subscriptionStatus ?? "NONE"}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function BuildStatusTimeline({ status }: { status: string }) {
  const isTerminalError = status === "FAILED" || status === "CANCELLED";
  const currentIdx = BUILD_STAGES.indexOf(status as (typeof BUILD_STAGES)[number]);

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label={`Build status ${status}`}>
      {BUILD_STAGES.map((stage, idx) => {
        const passed = currentIdx >= idx;
        return (
          <span
            key={stage}
            className={
              passed
                ? "rounded px-2 py-0.5 text-[11px] font-medium bg-primary/15 text-primary border border-primary/30"
                : "rounded px-2 py-0.5 text-[11px] text-muted-foreground border"
            }
          >
            {stage}
          </span>
        );
      })}
      {isTerminalError ? <Badge variant="destructive">{status}</Badge> : null}
    </div>
  );
}

export function APKArtifactCard({
  artifact,
  buildId,
}: {
  artifact: NonNullable<BuildRow["artifacts"]>[number];
  buildId: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold">
            {artifact.androidPackage} · v{artifact.versionName} (Code {artifact.versionCode})
          </CardTitle>
          <Badge>{artifact.released ? "Released" : "Internal artifact"}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <p className="text-muted-foreground">APK Size</p>
            <p className="font-mono">{(Number(artifact.fileSizeBytes) / 1048576).toFixed(2)} MiB</p>
          </div>
          <div>
            <p className="text-muted-foreground">SHA-256 Checksum</p>
            <p className="truncate font-mono" title={artifact.sha256}>
              {artifact.sha256}
            </p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-muted-foreground">Signing Certificate Fingerprint</p>
            <p className="break-all font-mono">{artifact.certificateFingerprint}</p>
          </div>
        </div>
        <Button asChild size="sm" variant="outline">
          <a href={`/api/v1/platform/mobile-apps/builds/${buildId}/artifact`}>Download verified APK</a>
        </Button>
      </CardContent>
    </Card>
  );
}

export function BuildLogViewer({
  logs,
  logsAuthorized = true,
}: {
  logs: BuildLogRow[];
  logsAuthorized?: boolean;
}) {
  if (!logsAuthorized) {
    return (
      <InlineAlert variant="error">
        Your role does not include `platform.mobile_apps.view_build_logs` permission.
      </InlineAlert>
    );
  }
  if (logs.length === 0) {
    return <p className="text-sm text-muted-foreground">No sanitized build log events recorded yet.</p>;
  }
  return (
    <div className="max-h-96 overflow-y-auto rounded-lg border bg-zinc-950 p-3 font-mono text-xs text-zinc-100 space-y-1.5">
      {logs.map((entry) => (
        <div key={entry.id} className="flex flex-wrap gap-2">
          <span className="text-zinc-400">{new Date(entry.createdAt).toLocaleString()}</span>
          <span className="text-indigo-300">[{entry.stage}]</span>
          <span className={entry.level === "ERROR" ? "text-red-400" : "text-emerald-300"}>
            {entry.level}
          </span>
          <span className="break-all">{entry.message}</span>
        </div>
      ))}
    </div>
  );
}

export function BuildQueueTable({
  schoolAppId,
  mode = "queue",
}: {
  schoolAppId?: string;
  mode?: "queue" | "logs";
}) {
  const [data, setData] = useState<QueuePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const endpoint = schoolAppId
      ? `/api/v1/platform/mobile-apps/${schoolAppId}/builds`
      : "/api/v1/platform/mobile-apps/builds";
    const response = await fetch(endpoint);
    const json = (await response.json()) as { data?: QueuePayload; error?: { message: string } };
    if (!response.ok || !json.data) {
      throw new Error(json.error?.message ?? "Failed to load build queue.");
    }
    setData(json.data);
  }, [schoolAppId]);

  useEffect(() => {
    const controller = new AbortController();
    const endpoint = schoolAppId
      ? `/api/v1/platform/mobile-apps/${schoolAppId}/builds`
      : "/api/v1/platform/mobile-apps/builds";
    void fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        const json = (await response.json()) as { data?: QueuePayload; error?: { message: string } };
        if (!response.ok || !json.data) throw new Error(json.error?.message ?? "Failed to load build queue.");
        if (!controller.signal.aborted) setData(json.data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Failed to load builds.");
      });
    return () => controller.abort();
  }, [schoolAppId]);

  async function mutateBuild(buildId: string, action: "cancel" | "retry") {
    setBusyId(buildId);
    setError(null);
    try {
      const response = await fetch(`/api/v1/platform/mobile-apps/builds/${buildId}/${action}`, {
        method: "POST",
      });
      const json = (await response.json()) as { error?: { message: string } };
      if (!response.ok) throw new Error(json.error?.message ?? `Failed to ${action} build.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} build.`);
    } finally {
      setBusyId(null);
    }
  }

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!data) return <InlineAlert>Loading build telemetry...</InlineAlert>;

  if (mode === "logs") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sanitized build logs</CardTitle>
        </CardHeader>
        <CardContent>
          <BuildLogViewer logs={data.logs} logsAuthorized={data.logsAuthorized} />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {data.builds.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No Android builds have been queued.
          </CardContent>
        </Card>
      ) : (
        data.builds.map((build) => (
          <Card key={build.id}>
            <CardContent className="space-y-3 py-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    {build.application?.applicationName ?? "School Application"}{" "}
                    {build.version ? `· v${build.version.versionName} (${build.version.versionCode})` : ""}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">
                    Build {build.id} {build.school ? `· ${build.school.name}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      build.status === "COMPLETED"
                        ? "default"
                        : build.status === "FAILED"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {build.status}
                  </Badge>
                  {["QUEUED", "VALIDATING", "PREPARING", "BUILDING", "SIGNING", "VERIFYING"].includes(
                    build.status,
                  ) ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === build.id}
                      onClick={() => void mutateBuild(build.id, "cancel")}
                    >
                      Cancel
                    </Button>
                  ) : null}
                  {["FAILED", "CANCELLED"].includes(build.status) ? (
                    <Button
                      size="sm"
                      disabled={busyId === build.id}
                      onClick={() => void mutateBuild(build.id, "retry")}
                    >
                      Retry
                    </Button>
                  ) : null}
                </div>
              </div>
              <BuildStatusTimeline status={build.status} />
              {build.failureReason ? (
                <InlineAlert variant="error">{build.failureReason}</InlineAlert>
              ) : null}
              {build.artifacts?.map((art) => (
                <APKArtifactCard key={art.id} artifact={art} buildId={build.id} />
              ))}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

export function GlobalBuildInfrastructurePanel() {
  const [settings, setSettings] = useState<GlobalSettingsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/v1/platform/mobile-apps/settings")
      .then(async (res) => {
        const json = (await res.json()) as { data?: GlobalSettingsPayload; error?: { message: string } };
        if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Failed to load build settings.");
        setSettings(json.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load build settings."));
  }, []);

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!settings) return <InlineAlert>Running build infrastructure preflight...</InlineAlert>;

  const { preflight } = settings;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader><CardTitle className="text-xs text-muted-foreground">Host OS / CPU</CardTitle></CardHeader>
          <CardContent><p className="font-semibold">{preflight.osPlatform} · {preflight.cpuCount} vCPU</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-xs text-muted-foreground">RAM Free / Total</CardTitle></CardHeader>
          <CardContent><p className="font-semibold">{preflight.ramFreeMb} / {preflight.ramTotalMb} MiB</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-xs text-muted-foreground">Disk Free</CardTitle></CardHeader>
          <CardContent><p className="font-semibold">{preflight.diskFreeMb ?? "Unknown"} MiB</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-xs text-muted-foreground">Native Android Readiness</CardTitle></CardHeader>
          <CardContent>
            <Badge variant={preflight.androidBuildReady ? "default" : "destructive"}>
              {preflight.androidBuildReady ? "READY" : "PREREQUISITES_MISSING"}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {preflight.missingPrerequisites.length > 0 ? (
        <InlineAlert variant="error">
          {preflight.missingPrerequisites.join(" ")}
        </InlineAlert>
      ) : null}

      <Card>
        <CardHeader><CardTitle className="text-base">Detected Build Tooling</CardTitle></CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-3 text-xs">
          {Object.entries(preflight.tools).map(([name, tool]) => (
            <div key={name} className="rounded-md border p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold uppercase">{name}</span>
                <Badge variant={tool.available ? "default" : "secondary"}>
                  {tool.available ? "Available" : "Unavailable"}
                </Badge>
              </div>
              <p className="mt-1 truncate text-muted-foreground">{tool.version ?? tool.path ?? "Not installed"}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
