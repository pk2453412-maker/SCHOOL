"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { classifyUpdateImpact, type UpdateChangeCategory } from "@arclivo/app-generator/artifacts";
import { ReleaseApprovalDialog, ReleaseStatusTimeline } from "@/features/mobile-app-management/components";
import { DownloadAnalyticsDashboard } from "@/features/mobile-app-management/DownloadAnalyticsDashboard";
import { useSchoolAppDetail } from "./WhiteLabelWorkspacePanels";

type GlobalReleaseRow = {
  id: string;
  releaseIdentifier: string;
  applicationId: string;
  applicationName: string;
  schoolName: string;
  schoolCode: string;
  platform: string;
  status: string;
  versionName: string;
  versionCode: number | null;
  verificationPassed: boolean;
  scheduledAt: string | null;
  publishedAt: string | null;
  createdAt: string;
};

type SingleReleaseDetail = {
  id: string;
  releaseIdentifier: string;
  applicationId: string;
  platform: "ANDROID" | "IPHONE_PWA";
  status: string;
  versionName: string;
  versionCode: number | null;
  verificationPassed: boolean;
  verificationResults: Array<{ key: string; passed: boolean; detail?: string }>;
  releaseNotes: string[];
  lockVersion: number;
  withdrawalReason: string | null;
  application: {
    id: string;
    applicationName: string;
    shortName: string;
    identifier: { androidPackage: string; pwaStableId: string } | null;
  };
  school: { id: string; name: string; schoolCode: string; slug: string };
  approvals: Array<{ id: string; approved: boolean; decisionNote: string | null; verificationHash: string; createdAt: string }>;
  history: Array<{ id: string; fromStatus: string | null; toStatus: string; reason: string | null; createdAt: string }>;
};

export function GlobalReleasesPanel({canCreate}: {canCreate: boolean}) {
  const [releases, setReleases] = useState<GlobalReleaseRow[] | null>(null);
  const [page,setPage] = useState(1);
  const [more,setMore] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [platform,setPlatform] = useState("");
  const [attempt,setAttempt] = useState(0);
  function refresh() { setReleases(null); setError(null); setAttempt(n => n+1); }
  useEffect(() => {
    const controller = new AbortController();
    const qs = "?" + new URLSearchParams({status:statusFilter, platform, page:String(page)});
    void fetch(`/api/v1/platform/mobile-apps/releases${qs}`, {signal:controller.signal})
      .then(async (res) => {
        const json = (await res.json()) as { data?: GlobalReleaseRow[]; error?: { message: string } };
        if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Failed to load releases.");
        if (!controller.signal.aborted) {
          setMore(res.headers.get("X-Has-More") === "true");
          setReleases(json.data);
        }
      })
      .catch((err) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Failed to load releases."); });
    return () => controller.abort();
  }, [statusFilter, platform, attempt, page]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          aria-label="Filter release status"
          value={statusFilter}
          onChange={(e) => {setPage(1);setStatusFilter(e.target.value);refresh();}}
          className="rounded-md border bg-background px-3 py-2 text-sm"
        >
          <option value="">All release states</option>
          <option value="DRAFT">Draft</option>
          <option value="BUILD_REQUIRED">Build required</option>
          <option value="FAILED">Failed</option>
          <option value="SUPERSEDED">Superseded</option>
          <option value="VALIDATING">Validating</option>
          <option value="PENDING_APPROVAL">Pending approval</option>
          <option value="APPROVED">Approved</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="PUBLISHED">Published</option>
          <option value="WITHDRAWN">Withdrawn</option>
        </select>
        <select aria-label="Platform" className="rounded-md border bg-background px-3 py-2 text-sm" value={platform} onChange={event=>{setPage(1);setPlatform(event.target.value);refresh();}}>
          <option value="">Both platforms</option><option value="ANDROID">Android</option><option value="IPHONE_PWA">iPhone PWA</option>
        </select>
        <Button variant="outline" onClick={refresh}>{error ? "Retry" : "Refresh"}</Button>
        {canCreate && <Button asChild><Link href="/admin/mobile-apps/releases/new">Create release</Link></Button>}
      </div>
      {releases && (page > 1 || more) && <nav className="flex items-center justify-end gap-3 text-sm" aria-label="Release pages">
        <span className="mr-auto">Page {page}</span>
        <Button size="sm" variant="outline" disabled={page === 1} onClick={()=>{setPage(page-1);refresh();}}>Previous</Button>
        <Button size="sm" variant="outline" disabled={!more || page >= 100000} onClick={()=>{setPage(page+1);refresh();}}>Next</Button>
      </nav>}
      {error ? <InlineAlert variant="error">{error}</InlineAlert> : !releases ? <InlineAlert>Loading releases…</InlineAlert> : releases.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No releases match the current filter.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Showing {releases.length} releases · newest first</p>
          {releases.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex flex-col gap-3 py-4 text-sm md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="font-semibold">
                    {r.applicationName} · {r.platform} v{r.versionName}
                    {r.versionCode ? ` (Code ${r.versionCode})` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {r.schoolName} ({r.schoolCode}) · {r.releaseIdentifier}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {r.status === "SCHEDULED" && r.scheduledAt ? "Scheduled " + new Date(r.scheduledAt).toLocaleString()
                      : (r.publishedAt ? "Published " : "Created ") + new Date(r.publishedAt ?? r.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {r.status === "PUBLISHED" && <Link className="text-primary underline" href={"/admin/mobile-apps/"+r.applicationId+"/download-links"}>Install links</Link>}
                  <Badge variant={r.status === "PUBLISHED" ? "default" : r.status === "FAILED" ? "destructive" : "secondary"}>
                    {r.status}
                  </Badge>
                  <Badge variant="outline">
                    {r.verificationPassed ? "Verified" : "Checks required"}
                  </Badge>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/admin/mobile-apps/releases/${r.id}`}>Inspect release</Link>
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

export function CreateReleaseWorkflowPanel() {
  const [apps, setApps] = useState<Array<{ id: string; applicationName: string; schoolName: string; versionName: string; versionCode: number }>>([]);
  const [selectedAppId, setSelectedAppId] = useState("");
  const [platform, setPlatform] = useState<"ANDROID" | "IPHONE_PWA">("ANDROID");
  const [versionName, setVersionName] = useState("1.0.0");
  const [versionCode, setVersionCode] = useState("1");
  const [androidBuildId, setAndroidBuildId] = useState("");
  const [pwaAssetVersion, setPwaAssetVersion] = useState("1");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/v1/platform/mobile-apps")
      .then((res) => res.json())
      .then((json: { data?: { applications: typeof apps } }) => {
        if (json.data?.applications) setApps(json.data.applications);
      })
      .catch(() => undefined);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!selectedAppId) return setError("Choose a school application.");
    setBusy(true);
    setError(null);
    try {
      const payload = {
        platform,
        versionName,
        ...(platform === "ANDROID"
          ? { androidBuildId, versionCode: Number(versionCode) }
          : { pwaAssetVersion: Number(pwaAssetVersion) }),
        releaseNotes: notes
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean),
      };
      const res = await fetch(`/api/v1/platform/mobile-apps/${selectedAppId}/releases`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { data?: { id: string }; error?: { message: string } };
      if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Release creation failed.");
      setCreatedId(json.data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Release creation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Prepare Immutable Release Candidate</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {error ? <InlineAlert variant="error">{error}</InlineAlert> : null}
        {createdId ? (
          <InlineAlert variant="success">
            Release created.{" "}
            <Link className="underline" href={`/admin/mobile-apps/releases/${createdId}`}>
              Open release workflow
            </Link>
          </InlineAlert>
        ) : null}
        <form onSubmit={(e) => void submit(e)} className="space-y-3">
          <label className="block space-y-1">
            <span className="font-medium">School application</span>
            <select
              required
              value={selectedAppId}
              onChange={(e) => setSelectedAppId(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2"
            >
              <option value="">Select school application</option>
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.applicationName} · {a.schoolName}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="font-medium">Platform</span>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as "ANDROID" | "IPHONE_PWA")}
                className="w-full rounded-md border bg-background px-3 py-2"
              >
                <option value="ANDROID">Android APK</option>
                <option value="IPHONE_PWA">iPhone PWA</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium">Version name</span>
              <input className="w-full rounded-md border bg-background px-3 py-2 font-mono" value={versionName} onChange={(e) => setVersionName(e.target.value)} />
            </label>
            {platform === "ANDROID" ? (
              <label className="space-y-1">
                <span className="font-medium">Numeric version code</span>
                <input type="number" min={1} className="w-full rounded-md border bg-background px-3 py-2" value={versionCode} onChange={(e) => setVersionCode(e.target.value)} />
              </label>
            ) : (
              <label className="space-y-1">
                <span className="font-medium">PWA asset version</span>
                <input type="number" min={1} className="w-full rounded-md border bg-background px-3 py-2" value={pwaAssetVersion} onChange={(e) => setPwaAssetVersion(e.target.value)} />
              </label>
            )}
          </div>
          {platform === "ANDROID" ? (
            <label className="block space-y-1">
              <span className="font-medium">Completed Android Build UUID</span>
              <input required className="w-full rounded-md border bg-background px-3 py-2 font-mono" value={androidBuildId} onChange={(e) => setAndroidBuildId(e.target.value)} placeholder="Completed build UUID" />
            </label>
          ) : null}
          <label className="block space-y-1">
            <span className="font-medium">Release notes (one per line)</span>
            <textarea rows={3} className="w-full rounded-md border bg-background px-3 py-2" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <Button type="submit" disabled={busy}>
            {busy ? "Creating..." : "Create Release Candidate"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function SingleReleaseDetailPanel({ releaseId }: { releaseId: string }) {
  const [release, setRelease] = useState<SingleReleaseDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [withdrawReason, setWithdrawReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/v1/platform/mobile-apps/releases/${releaseId}`, { cache: "no-store" });
    const json = (await res.json()) as { data?: SingleReleaseDetail; error?: { message: string } };
    if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Release unavailable.");
    setRelease(json.data);
  }, [releaseId]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/v1/platform/mobile-apps/releases/${releaseId}`, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const json = (await res.json()) as { data?: SingleReleaseDetail; error?: { message: string } };
        if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Release unavailable.");
        if (!controller.signal.aborted) setRelease(json.data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Failed to load release.");
      });
    return () => controller.abort();
  }, [releaseId]);

  async function mutate(action: "publish" | "withdraw", body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/platform/mobile-apps/releases/${releaseId}/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) throw new Error(json.error?.message ?? `Failed to ${action} release.`);
      setNotice(`Release ${action} action completed.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action}.`);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!release) return <InlineAlert>Loading release detail...</InlineAlert>;

  return (
    <div className="space-y-4">
      {notice ? <InlineAlert variant="success">{notice}</InlineAlert> : null}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>
              {release.application.applicationName} · {release.platform} v{release.versionName}
            </CardTitle>
            <Badge>{release.status}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ReleaseStatusTimeline status={release.status} />
          <p className="text-muted-foreground">
            {release.school.name} ({release.school.schoolCode}) · Release ID {release.releaseIdentifier}
          </p>
          {release.status === "PENDING_APPROVAL" ? (
            <ReleaseApprovalDialog
              releaseId={release.id}
              lockVersion={release.lockVersion}
              platform={release.platform}
              onCompleted={load}
            />
          ) : null}
          <div className="flex flex-wrap gap-2">
            {release.status === "APPROVED" ? (
              <Button disabled={busy} onClick={() => void mutate("publish", { expectedLockVersion: release.lockVersion })}>
                Publish Release Now
              </Button>
            ) : null}
            {!["WITHDRAWN", "FAILED"].includes(release.status) ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className="rounded-md border bg-background px-3 py-2 text-sm"
                  value={withdrawReason}
                  onChange={(e) => setWithdrawReason(e.target.value)}
                  placeholder="Withdrawal reason"
                />
                <Button
                  variant="outline"
                  disabled={busy || !withdrawReason.trim()}
                  onClick={() => void mutate("withdraw", { expectedLockVersion: release.lockVersion, note: withdrawReason })}
                >
                  Withdraw Release
                </Button>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Release Transition History</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs">
          {release.history.map((h) => (
            <div key={h.id} className="flex items-center justify-between rounded border p-2.5">
              <span>{h.fromStatus ?? "INIT"} {"->"} <strong>{h.toStatus}</strong> {h.reason ? `· ${h.reason}` : ""}</span>
              <span className="text-muted-foreground">{new Date(h.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function InstallLink({label,url}: {label:string;url:string}) {
  const [notice,setNotice] = useState("");
  async function copy() {
    try { await navigator.clipboard.writeText(url); setNotice("Copied"); }
    catch { setNotice("Select and copy the address manually."); }
  }
  return <li className="flex flex-wrap items-center gap-2 border-t py-3">
    <div className="min-w-0 flex-1 basis-44"><p className="font-medium">{label}</p>
      <a className="break-all text-xs text-primary underline" href={url} target="_blank" rel="noreferrer">{url}</a>
    </div>
    <span role="status" className="text-xs">{notice}</span>
    <Button size="sm" variant="outline" aria-label={"Copy "+label} onClick={copy}>Copy</Button>
  </li>;
}

export function SchoolDownloadLinksPanel({ applicationId }: { applicationId: string }) {
  const { detail, error } = useSchoolAppDetail(applicationId);
  if (error) return <InlineAlert variant="error">{error} <Button size="sm" onClick={() => window.location.reload()}>Retry</Button></InlineAlert>;
  if (!detail) return <InlineAlert>Loading school download links...</InlineAlert>;
  const domains = (detail.school.domains ?? []).filter(d =>
    ["ACTIVE","TRIAL"].includes(detail.school.status) && d.verificationStatus === "VERIFIED" &&
    d.lifecycleStatus === "ACTIVE" && d.routingStatus === "ACTIVE" &&
    ["ACTIVE","ISSUED","RENEWING","EXPIRING"].includes(d.certificateStatus));

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Installation links</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm">
        {domains.length === 0 ? (
          <InlineAlert>Check the school status, domain verification, routing and HTTPS certificate before sharing links.</InlineAlert>
        ) : (
          domains.map((d) => {
            const origin = `https://${d.normalizedHostname}`;
            return (
              <div key={d.id} className="space-y-2 rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <span className="break-all font-mono font-semibold">{origin}</span>
                  <Badge variant="outline">{d.certificateStatus}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">Confirm the release is published before sharing these addresses.</p>
                <ul>
                  <InstallLink label="Download page" url={origin+"/download-app"}/>
                  <InstallLink label="Android APK" url={origin+"/download-app/android"}/>
                  <InstallLink label="iPhone setup" url={origin+"/download-app/iphone"}/>
                  <InstallLink label="Open web app" url={origin+"/app/"+detail.school.slug+"/"}/>
                </ul>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}

export function SchoolVersionUpdatesPanel({ applicationId }: { applicationId: string }) {
  const [data, setData] = useState<{
    policies: Array<{ platform: string; minimumSupportedVersionCode: number; policy: string }>;
    configuration: { applicationVersion: string; androidVersionCode: number } | null;
  } | null>(null);
  const [minCode, setMinCode] = useState<string | null>(null);
  const [policy, setPolicy] = useState<"OPTIONAL" | "REQUIRED" | "BLOCKED" | null>(null);
  const [categories, setCategories] = useState<UpdateChangeCategory[]>(["announcements"]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/v1/platform/mobile-apps/${applicationId}/updates`, { cache: "no-store" });
    const json = (await res.json()) as { data?: typeof data; error?: { message: string } };
    if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Failed to load version policy.");
    setData(json.data);
  }, [applicationId]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/v1/platform/mobile-apps/${applicationId}/updates`, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const json = (await res.json()) as { data?: typeof data; error?: { message: string } };
        if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Failed to load version policy.");
        if (!controller.signal.aborted) setData(json.data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Failed to load update policy.");
      });
    return () => controller.abort();
  }, [applicationId]);

  const impact = classifyUpdateImpact(categories);

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!data) return <InlineAlert>Loading version update policies...</InlineAlert>;

  const currentAndroid = data.policies.find((p) => p.platform === "ANDROID");
  const effectiveMin = minCode ?? String(currentAndroid?.minimumSupportedVersionCode ?? 1);
  const effectivePolicy = (policy ?? currentAndroid?.policy ?? "OPTIONAL") as "OPTIONAL" | "REQUIRED" | "BLOCKED";

  async function savePolicy(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const res = await fetch(`/api/v1/platform/mobile-apps/${applicationId}/updates`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        platform: "ANDROID",
        minimumSupportedVersionCode: Number(effectiveMin),
        policy: effectivePolicy,
      }),
    });
    const json = (await res.json()) as { error?: { message: string } };
    if (!res.ok) return setError(json.error?.message ?? "Could not update policy.");
    setNotice("Version update policy updated.");
    await load();
  }

  return (
    <div className="space-y-4">
      {notice ? <InlineAlert variant="success">{notice}</InlineAlert> : null}
      <Card>
        <CardHeader><CardTitle className="text-base">Android Update Enforcement Policy</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <form onSubmit={(e) => void savePolicy(e)} className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="font-medium">Min supported version code</span>
              <input type="number" min={1} className="w-full rounded-md border bg-background px-3 py-2" value={effectiveMin} onChange={(e) => setMinCode(e.target.value)} />
            </label>
            <label className="space-y-1">
              <span className="font-medium">Update policy</span>
              <select className="w-full rounded-md border bg-background px-3 py-2" value={effectivePolicy} onChange={(e) => setPolicy(e.target.value as "OPTIONAL" | "REQUIRED" | "BLOCKED")}>
                <option value="OPTIONAL">OPTIONAL</option>
                <option value="REQUIRED">REQUIRED</option>
                <option value="BLOCKED">BLOCKED</option>
              </select>
            </label>
            <div className="flex items-end">
              <Button type="submit">Save Update Policy</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Update Change Classifier (Runtime vs PWA vs Native APK)</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-2">
            {(["announcements", "module_toggle", "web_portal_ui", "pwa_static_assets", "app_icon", "native_permissions"] as const).map((cat) => (
              <label key={cat} className="flex items-center gap-1.5 rounded border px-2.5 py-1.5">
                <input
                  type="checkbox"
                  checked={categories.includes(cat)}
                  onChange={(e) =>
                    setCategories((cur) => (e.target.checked ? [...cur, cat] : cur.filter((x) => x !== cat)))
                  }
                />
                {cat}
              </label>
            ))}
          </div>
          <InlineAlert>
            Classification: <strong>{impact.scope}</strong> — {impact.reason}
          </InlineAlert>
        </CardContent>
      </Card>
    </div>
  );
}

export function SchoolReleaseHistoryPanel({ applicationId }: { applicationId: string }) {
  const [history, setHistory] = useState<Array<{ id: string; fromStatus: string | null; toStatus: string; reason: string | null; createdAt: string }> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/v1/platform/mobile-apps/${applicationId}/updates`)
      .then(async (res) => {
        const json = (await res.json()) as { data?: { releaseHistory: typeof history }; error?: { message: string } };
        if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Failed to load release history.");
        setHistory(json.data.releaseHistory);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load release history."));
  }, [applicationId]);

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!history) return <InlineAlert>Loading release history...</InlineAlert>;

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">School Release Audit Trail</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-xs">
        {history.length === 0 ? (
          <p className="text-muted-foreground">No release transitions recorded yet.</p>
        ) : (
          history.map((item) => (
            <div key={item.id} className="flex items-center justify-between rounded border p-2.5">
              <span>{item.fromStatus ?? "INIT"} {"->"} <strong>{item.toStatus}</strong> {item.reason ? `· ${item.reason}` : ""}</span>
              <span className="text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function SchoolScopedAnalyticsPanel() {
  return <DownloadAnalyticsDashboard endpoint="/api/v1/platform/mobile-apps/analytics" />;
}

export function GlobalDistributionSettingsPanel() {
  const [data, setData] = useState<{
    defaultRetentionDays: number;
    defaultPoweredByEnabled: boolean;
    requiresVerifiedHttpsDomain: boolean;
    configurations: Array<{
      id: string;
      applicationId: string;
      applicationName: string;
      schoolName: string;
      schoolCode: string;
      publicDownloadsEnabled: boolean;
      poweredByEnabled: boolean;
      retentionDays: number;
      hasActiveAndroidRelease: boolean;
      hasActiveIphoneRelease: boolean;
    }>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/v1/platform/mobile-apps/distribution-settings")
      .then(async (res) => {
        const json = (await res.json()) as { data?: typeof data; error?: { message: string } };
        if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Failed to load settings.");
        setData(json.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load distribution settings."));
  }, []);

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!data) return <InlineAlert>Loading global distribution policy...</InlineAlert>;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardHeader><CardTitle className="text-xs text-muted-foreground">Artifact Retention Default</CardTitle></CardHeader><CardContent><p className="text-xl font-semibold">{data.defaultRetentionDays} days</p></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-xs text-muted-foreground">Powered By Default</CardTitle></CardHeader><CardContent><p className="text-xl font-semibold">{data.defaultPoweredByEnabled ? "Enabled" : "Disabled"}</p></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-xs text-muted-foreground">HTTPS Domain Mandate</CardTitle></CardHeader><CardContent><p className="text-xl font-semibold">{data.requiresVerifiedHttpsDomain ? "Required" : "Optional"}</p></CardContent></Card>
      </div>
      <div className="space-y-2">
        {data.configurations.map((c) => (
          <Card key={c.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div>
                <p className="font-semibold">{c.applicationName}</p>
                <p className="text-xs text-muted-foreground">{c.schoolName} · {c.schoolCode} · Retention {c.retentionDays}d</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant={c.publicDownloadsEnabled ? "default" : "secondary"}>
                  {c.publicDownloadsEnabled ? "Public downloads ON" : "Paused"}
                </Badge>
                <Badge variant="outline">{c.hasActiveAndroidRelease ? "Android live" : "No Android release"}</Badge>
                <Badge variant="outline">{c.hasActiveIphoneRelease ? "iPhone live" : "No iPhone release"}</Badge>
                <Button asChild size="sm" variant="outline">
                  <Link href={`/admin/mobile-apps/${c.applicationId}/distribution`}>Configure</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
