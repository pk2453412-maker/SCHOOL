"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

type SettingItem = { key: string; value: Record<string, unknown>; version: number; updatedAt: string };
type SettingVersion = { key: string; version: number; value: Record<string, unknown>; reason: string; actorId?: string; actorName?: string | null; createdAt: string };
type BackupRecord = { eligible: boolean; id: string; backupType: string; status: string; sizeBytes: string | null; failureSummary: string | null; startedAt: string; completedAt: string | null; integrityVerifiedAt: string | null; restoreVerifiedAt: string | null; retentionUntil: string | null; scheduleName: string | null };
type BackupSchedule = { id: string; name: string; backupType: string; source: string; frequency: string; scheduleTime: string; scheduleExpression: string | null; timezone: string; retentionDays: number; compressionEnabled: boolean; protectedStorage: boolean; failureNotificationEnabled: boolean; enabled: boolean; createdAt: string };
type RestoreBackup = { eligible: boolean; id: string; backupType: string; status: string };
type InfrastructureManifest = { id: string; timestamp: string; storageReference: string; status: string; verified: boolean; databaseBytes: number | null; storageBytes: number | null; manifestAvailable: boolean; verificationSource: string };

const settingLabels: Record<string, string> = {
  general: "General platform", school_defaults: "School defaults", subscription: "Subscription defaults",
  security: "Security policy", backup_policy: "Backup policy", communication: "Communication defaults",
  retention: "Data retention", legal_links: "Legal and policy links",
};
const settingFields: Record<string, string> = {
  general: "platformName, defaultTimezone, defaultCurrency, defaultLanguage, dateFormat, timeFormat",
  school_defaults: "defaultTrialDays, defaultStudentAllowance, defaultEmployeeAllowance, defaultBranchAllowance, defaultStorageGiB, schoolCodePrefix, defaultSchoolStatus",
  subscription: "defaultPlanCode, gracePeriodDays, invoicePrefix, approvedDiscountLimitPercent",
  security: "adminSessionMinutes, inactivityTimeoutMinutes, requireAdminMfa, notifyOnAdminLogin, sensitiveActionConfirmation",
  backup_policy: "defaultRetentionDays, requireIntegrityVerification, requireIsolatedRestoreVerification, failureNotificationEnabled",
  communication: "businessTimezone, businessHoursStart, businessHoursEnd, quietHoursStart, quietHoursEnd",
  retention: "operationalLogsDays, temporaryExportsHours, supportHistoryDays, auditHistoryDays",
  legal_links: "termsUrl, privacyPolicyUrl, refundPolicyUrl, partnerAgreementUrl (HTTPS links only)",
};

async function sendJson(url: string, method: "PATCH" | "POST", payload: unknown) {
  const response = await fetch(url, { method, credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
  const result = await response.json().catch(() => null) as { data?: unknown; error?: { message?: string } } | null;
  if (!response.ok || !result?.data) throw new Error(result?.error?.message ?? "The request could not be saved.");
  return result?.data;
}

export function SystemSettingsWorkspace({ initialItems, initialVersions }: { initialItems: SettingItem[]; initialVersions: SettingVersion[] }) {
  const [items, setItems] = useState(initialItems);
  const [versions, setVersions] = useState(initialVersions);
  const [key, setKey] = useState("general");
  const [json, setJson] = useState(() => JSON.stringify(initialItems.find((item) => item.key === "general")?.value ?? {}, null, 2));
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  function choose(nextKey: string) {
    setKey(nextKey);
    setJson(JSON.stringify(items.find((item) => item.key === nextKey)?.value ?? {}, null, 2));
    setMessage("");
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    startTransition(async () => {
        try {
          const value = JSON.parse(json) as unknown;
          const result = await sendJson("/api/v1/platform/system/settings", "PATCH", { key, value, reason });
          const updated = { key, value: value as Record<string, unknown>, version: (result as { version: number }).version, updatedAt: new Date().toISOString() };
          setItems((current) => [...current.filter((item) => item.key !== key), updated]);
          setVersions((current) => [{ key, version: updated.version, value: updated.value, reason, actorName: "Current Admin", createdAt: updated.updatedAt }, ...current].slice(0, 50));
          setReason("");
          setMessage(`Saved version ${updated.version}.`);
        } catch (error) { setMessage(error instanceof Error ? error.message : "Invalid settings JSON."); }
    });
  }

  return <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
    <Card><CardHeader><CardTitle>Versioned platform configuration</CardTitle><p className="text-sm text-muted-foreground">Each save creates an append-only version and audit event. Secret values are rejected.</p></CardHeader>
      <CardContent><form onSubmit={save} className="space-y-4">
        <label className="grid gap-1 text-sm"><span className="font-medium">Settings group</span><select value={key} onChange={(event) => choose(event.target.value)} className="h-10 rounded-md border bg-background px-3">{Object.entries(settingLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">Configuration JSON</span><textarea value={json} onChange={(event) => setJson(event.target.value)} rows={13} spellCheck={false} className="rounded-md border bg-background p-3 font-mono text-xs" aria-label="Configuration JSON" /></label>
        <p className="text-xs text-muted-foreground">Supported fields: {settingFields[key]}. This record versions the configuration; connected business modules must consume a setting before it changes their runtime behavior.</p>
        <label className="grid gap-1 text-sm"><span className="font-medium">Reason for change</span><input required minLength={8} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} className="h-10 rounded-md border bg-background px-3" /></label>
        <div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={isPending}>{isPending ? "Saving…" : "Save version"}</Button><span role="status" className="text-sm text-muted-foreground">{message}</span></div>
      </form></CardContent>
    </Card>
    <Card><CardHeader><CardTitle>Recent settings history</CardTitle></CardHeader><CardContent className="space-y-3">
      {versions.length ? versions.map((version) => <div key={`${version.key}-${version.version}`} className="rounded-lg border p-3 text-sm"><div className="flex items-center justify-between gap-2"><span className="font-medium">{settingLabels[version.key] ?? version.key}</span><Badge variant="outline">v{version.version}</Badge></div><p className="mt-1 text-muted-foreground">{version.reason}</p><p className="mt-2 text-xs text-muted-foreground">{version.actorName ?? (version.actorId ? `Admin ${version.actorId.slice(0, 8)}` : "Admin")} · {new Date(version.createdAt).toLocaleString()}</p><button type="button" onClick={() => { setKey(version.key); setJson(JSON.stringify(version.value, null, 2)); setReason(`Restore settings from version ${version.version}`); setMessage("Previous values loaded. Save them to create a new version."); }} className="mt-2 text-xs font-medium text-primary hover:underline">Load values for restore</button></div>) : <p className="text-sm text-muted-foreground">No settings versions have been saved.</p>}
    </CardContent></Card>
  </div>;
}

export function BackupCenterWorkspace({ canEdit, schedules: initialSchedules, records, runner, infrastructureManifests }: { canEdit: boolean; schedules: BackupSchedule[]; records: BackupRecord[]; runner: { configured: boolean; executionProvider: string; detail: string }; infrastructureManifests: { configured: boolean; records: InfrastructureManifest[]; detail: string } }) {
  const [schedules, setSchedules] = useState(initialSchedules);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload = { name: String(form.get("name")), backupType: String(form.get("backupType")), source: String(form.get("source")), destinationRef: String(form.get("destinationRef")), frequency: String(form.get("frequency")), scheduleTime: String(form.get("scheduleTime")), scheduleExpression: String(form.get("scheduleExpression") ?? ""), timezone: String(form.get("timezone")), retentionDays: Number(form.get("retentionDays")), compressionEnabled: form.get("compressionEnabled") === "on", protectedStorage: form.get("protectedStorage") === "on", failureNotificationEnabled: form.get("failureNotificationEnabled") === "on", enabled: false };
    startTransition(async () => {
      try {
        await sendJson("/api/v1/platform/system/backups", "POST", payload);
        const response = await fetch("/api/v1/platform/system/backups", { credentials: "same-origin" });
        const result = await response.json() as { data?: { schedules?: BackupSchedule[] } };
        if (!response.ok || !result.data?.schedules) { setMessage("Draft saved. Reload to refresh the schedule list."); return; }
        setSchedules(result.data.schedules);
        setMessage("Draft schedule saved. It will not execute until an isolated scheduler heartbeat is available.");
        formElement.reset();
      } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save backup schedule."); }
    });
  }

  return <div className="space-y-5">
    <Card><CardHeader><CardTitle>Backup runner status</CardTitle></CardHeader><CardContent className="flex flex-wrap items-start justify-between gap-4"><div className="max-w-3xl"><p className="text-sm">{runner.detail}</p><p className="mt-2 text-xs text-muted-foreground">Provider: {runner.executionProvider}. Backups are considered verified only when integrity and isolated restore timestamps both exist.</p><Link href="/admin/readiness" className="mt-2 inline-block text-sm text-primary hover:underline">Open backup and deployment readiness checks</Link></div><Badge variant={runner.configured ? "warning" : "secondary"}>{runner.configured ? "Configured · unverified" : "Not configured"}</Badge></CardContent></Card>
    <div className="grid gap-3 sm:grid-cols-3">
      {[["Recent records",records.length],["Eligible for planning",records.filter(item=>item.eligible).length],["Failed",records.filter(item=>item.status === "FAILED").length]].map(([label,value])=>
        <div className="rounded-xl border bg-card p-4" key={label}><p className="text-xs text-muted-foreground">{label}</p><strong className="text-2xl">{value}</strong></div>)}
    </div>
    <div className={canEdit ? "grid gap-5 xl:grid-cols-2" : "grid gap-5"}>
      {canEdit && <Card><CardHeader><CardTitle>Save a backup schedule draft</CardTitle><p className="text-sm text-muted-foreground">Scheduling activation requires a deployed worker heartbeat. This form cannot launch a production backup.</p></CardHeader><CardContent><form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm sm:col-span-2">Schedule name<input name="name" required minLength={2} maxLength={140} defaultValue="Daily encrypted platform backup" className="h-10 rounded-md border bg-background px-3" /></label>
        <label className="grid gap-1 text-sm">Backup type<select name="backupType" className="h-10 rounded-md border bg-background px-3"><option value="COMPLETE">Complete platform</option><option value="DATABASE">PostgreSQL database</option><option value="FILES">Uploaded files</option><option value="SCHOOL_EXPORT">School export</option><option value="WEBSITE">Website and media</option><option value="CONFIGURATION">Platform configuration</option></select></label>
        <label className="grid gap-1 text-sm">Source<select name="source" className="h-10 rounded-md border bg-background px-3"><option value="PLATFORM">Platform services</option><option value="POSTGRESQL">PostgreSQL</option><option value="FILE_STORAGE">File storage</option></select></label>
        <label className="grid gap-1 text-sm">Destination reference<input name="destinationRef" required defaultValue="protected-primary" pattern="[a-zA-Z0-9][a-zA-Z0-9._/-]*" maxLength={120} className="h-10 rounded-md border bg-background px-3" /></label>
        <label className="grid gap-1 text-sm">Frequency<select name="frequency" className="h-10 rounded-md border bg-background px-3"><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option><option value="HOURLY">Hourly</option><option value="CUSTOM">Custom</option></select></label>
        <label className="grid gap-1 text-sm">Time<input name="scheduleTime" type="time" required defaultValue="02:00" className="h-10 rounded-md border bg-background px-3" /></label>
        <label className="grid gap-1 text-sm sm:col-span-2">Custom schedule expression<input name="scheduleExpression" maxLength={120} pattern="[0-9*/,-]+( [0-9*/,-]+){4}" placeholder="Minute hour day month weekday, for Custom frequency" className="h-10 rounded-md border bg-background px-3" /></label>
        <label className="grid gap-1 text-sm">Time zone<input name="timezone" required defaultValue="Asia/Kolkata" className="h-10 rounded-md border bg-background px-3" /></label>
        <label className="grid gap-1 text-sm">Retention days<input name="retentionDays" type="number" required min={1} max={3650} defaultValue={30} className="h-10 rounded-md border bg-background px-3" /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="compressionEnabled" defaultChecked className="size-4 accent-primary" />Compress archives</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="protectedStorage" defaultChecked className="size-4 accent-primary" />Require protected storage destination</label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="failureNotificationEnabled" defaultChecked className="size-4 accent-primary" />Notify Admin on failure</label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save draft schedule"}</Button><span role="status" className="text-sm text-muted-foreground">{message}</span></div>
      </form></CardContent></Card>}
      <Card><CardHeader><CardTitle>Configured schedules</CardTitle></CardHeader><CardContent className="space-y-3">
        {schedules.length ? schedules.map((schedule) => <div key={schedule.id} className="rounded-lg border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{schedule.name}</span><Badge variant={schedule.enabled ? "success" : "secondary"}>{schedule.enabled ? "Enabled" : "Draft"}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{schedule.backupType} from {schedule.source} · {schedule.frequency.toLowerCase()} at {schedule.scheduleTime} ({schedule.timezone}){schedule.scheduleExpression ? ` · ${schedule.scheduleExpression}` : ""}</p><p className="mt-1 text-xs text-muted-foreground">Retention {schedule.retentionDays} days · compression {schedule.compressionEnabled ? "on" : "off"} · protected storage {schedule.protectedStorage ? "required" : "not required"} · failure notification {schedule.failureNotificationEnabled ? "on" : "off"}</p></div>) : <p className="text-sm text-muted-foreground">No schedules have been created.</p>}
      </CardContent></Card>
    </div>
    <Card><CardHeader><CardTitle>Backup history</CardTitle></CardHeader><CardContent>
      {records.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-b text-xs text-muted-foreground"><tr><th className="py-2">Backup</th><th>Type</th><th>Status</th><th>Size</th><th>Integrity</th><th>Restore test</th><th>Started</th></tr></thead><tbody>{records.map((record) => <tr key={record.id} className="border-b last:border-0"><td className="py-3 font-mono text-xs">{record.id.slice(0, 8)}</td><td>{record.backupType}</td><td><Badge variant={record.status === "VERIFIED" ? "success" : record.status === "FAILED" ? "destructive" : "secondary"}>{record.status}</Badge>{record.failureSummary && <p className="max-w-52 break-words text-xs text-destructive">{record.failureSummary}</p>}</td><td>{record.sizeBytes ? `${(Number(record.sizeBytes) / (1024 ** 3)).toFixed(2)} GB` : "Unavailable"}</td><td>{record.integrityVerifiedAt ? "Verified" : "Pending"}</td><td>{record.restoreVerifiedAt ? "Verified" : "Pending"}</td><td>{new Date(record.startedAt).toLocaleString()}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No application-managed backup records exist. Existing infrastructure manifests are shown on the production readiness page.</p>}
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Infrastructure backup manifests</CardTitle><p className="text-sm text-muted-foreground">{infrastructureManifests.detail}</p></CardHeader><CardContent>{infrastructureManifests.records.length ? <div className="space-y-3">{infrastructureManifests.records.map((record) => <div key={record.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"><div><p className="font-medium">{record.storageReference}</p><p className="mt-1 text-xs text-muted-foreground">{record.timestamp} UTC · manifest {record.manifestAvailable ? "present" : "missing"}</p></div><Badge variant={record.verified ? "success" : record.status === "INCOMPLETE" ? "destructive" : "warning"}>{record.status.replaceAll("_", " ")}</Badge><p className="text-xs text-muted-foreground">DB {record.databaseBytes ? `${(record.databaseBytes / 1024 ** 3).toFixed(2)} GB` : "missing"} · files {record.storageBytes ? `${(record.storageBytes / 1024 ** 3).toFixed(2)} GB` : "missing"}</p></div>)}</div> : <p className="text-sm text-muted-foreground">No readable daily backup manifests were found.</p>}</CardContent></Card>
  </div>;
}

export function RestorePlanWorkspace({ canEdit, requests, backups, note }: { canEdit: boolean; requests: Record<string, unknown>[]; backups: RestoreBackup[]; note: string }) {
  const router = useRouter();
  const eligible = backups.filter(backup => backup.eligible && backup.status === "VERIFIED");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const formElement = event.currentTarget; const form = new FormData(formElement);
    const schoolId = String(form.get("schoolId") ?? "").trim();
    const payload = { backupId: String(form.get("backupId")), scope: String(form.get("scope")), schoolId: schoolId || null, targetEnvironment: String(form.get("targetEnvironment")), reason: String(form.get("reason")) };
    startTransition(async () => {
      try { await sendJson("/api/v1/platform/system/restore", "POST", payload); setMessage("Isolated recovery plan recorded. No data was restored."); formElement.reset(); router.refresh(); }
      catch (error) { setMessage(error instanceof Error ? error.message : "Could not save recovery plan."); }
    });
  }
  return <div className="space-y-5">
    <Card><CardHeader><CardTitle>Recovery safety</CardTitle></CardHeader><CardContent><p className="text-sm">{note}</p><p className="mt-2 text-xs text-muted-foreground">Only integrity-checked and isolated-restore-verified backup records may be selected. A plan never writes production data.</p></CardContent></Card>
    <Card><CardHeader><CardTitle>Prepare an isolated restore plan</CardTitle></CardHeader><CardContent>
      {!canEdit ? <p className="text-sm">Read-only access. Recovery plans require configuration permission.</p> : eligible.length ? <form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm sm:col-span-2">Verified backup<select name="backupId" required className="h-10 rounded-md border bg-background px-3">{eligible.map((backup) => <option value={backup.id} key={backup.id}>{backup.id.slice(0, 8)} · {backup.backupType}</option>)}</select></label>
        <label className="grid gap-1 text-sm">Recovery scope<select name="scope" className="h-10 rounded-md border bg-background px-3"><option value="PLATFORM">Full platform</option><option value="SCHOOL">One school</option><option value="FILES">Uploaded files</option><option value="WEBSITE">Website</option><option value="CONFIGURATION">Platform configuration</option></select></label>
        <label className="grid gap-1 text-sm">School ID for school scope<input name="schoolId" className="h-10 rounded-md border bg-background px-3" placeholder="Required only for school recovery" /></label>
        <label className="grid gap-1 text-sm">Target environment<select name="targetEnvironment" className="h-10 rounded-md border bg-background px-3"><option value="ISOLATED_QA">Isolated QA</option><option value="STAGING">Staging</option></select></label>
        <label className="grid gap-1 text-sm">Reason<input name="reason" required minLength={12} maxLength={500} className="h-10 rounded-md border bg-background px-3" /></label>
        <div className="flex items-center gap-3 sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Create recovery plan"}</Button><span role="status" className="text-sm text-muted-foreground">{message}</span></div>
      </form> : <p className="text-sm text-muted-foreground">No verified backup within its retention period is available for planning.</p>}
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Recovery plan history</CardTitle></CardHeader><CardContent>{requests.length ? <div className="space-y-3">{requests.map((request, index) => <div key={String(request.id ?? index)} className="rounded-lg border p-3 text-sm"><p className="font-medium">{String(request.scope)} · {String(request.status)}</p><p className="mt-1 text-muted-foreground">{String(request.reason ?? "")}</p><p className="mt-2 text-xs text-muted-foreground">Target: {String(request.targetEnvironment)} · {new Date(String(request.createdAt)).toLocaleString()}</p></div>)}</div> : <p className="text-sm text-muted-foreground">No recovery plans are recorded.</p>}</CardContent></Card>
  </div>;
}

type ReleaseRecord = { id: string; version: string; title: string; sourceRevision: string | null; environment: string; status: string; releaseNotes: string; migrationRequired: boolean; createdAt: string; deployedAt: string | null; verifiedAt: string | null; applicationCompatibility: string[]; knownIssues: string[] };

export function PlatformReleaseWorkspace({ canEdit, initialReleases }: { canEdit: boolean; initialReleases: ReleaseRecord[] }) {
  const [releases, setReleases] = useState(initialReleases);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const formElement = event.currentTarget; const form = new FormData(formElement);
    const lines = (name: string) => String(form.get(name) ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
    const payload = { version: String(form.get("version")), title: String(form.get("title")), sourceRevision: String(form.get("sourceRevision") ?? ""), environment: String(form.get("environment")), releaseNotes: String(form.get("releaseNotes")), migrationRequired: form.get("migrationRequired") === "on", applicationCompatibility: lines("applicationCompatibility"), knownIssues: lines("knownIssues") };
    startTransition(async () => {
      try {
        await sendJson("/api/v1/platform/system/releases", "POST", payload);
        const response = await fetch("/api/v1/platform/system/releases", { credentials: "same-origin" });
        const result = await response.json() as { data?: { releases?: ReleaseRecord[] } };
        if (!response.ok || !result.data?.releases) { setMessage("Draft saved. Reload to refresh the release list."); return; }
        setReleases(result.data.releases); setMessage("Release draft saved as unverified. No deployment was started."); formElement.reset();
      } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save release draft."); }
    });
  }
  return <div className="space-y-5">
    {canEdit && <Card><CardHeader><CardTitle>Record a release draft</CardTitle><p className="text-sm text-muted-foreground">Source records do not imply verification, approval or deployment. Those states require separate verified deployment evidence.</p></CardHeader><CardContent><form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">Version<input name="version" required maxLength={80} pattern="[A-Za-z0-9][A-Za-z0-9.+_-]*" placeholder="2027.05.13" className="h-10 rounded-md border bg-background px-3" /></label>
      <label className="grid gap-1 text-sm">Environment<select name="environment" className="h-10 rounded-md border bg-background px-3"><option>DEVELOPMENT</option><option>TEST</option><option>STAGING</option><option>PRODUCTION</option></select></label>
      <label className="grid gap-1 text-sm sm:col-span-2">Release title<input name="title" required minLength={3} maxLength={180} className="h-10 rounded-md border bg-background px-3" /></label>
      <label className="grid gap-1 text-sm sm:col-span-2">Source revision<input name="sourceRevision" maxLength={80} pattern="([A-Fa-f0-9]{7,80})?" placeholder="Git revision hash, if available" className="h-10 rounded-md border bg-background px-3" /></label>
      <label className="grid gap-1 text-sm sm:col-span-2">Release notes<textarea name="releaseNotes" maxLength={10000} rows={4} className="rounded-md border bg-background p-3" /></label>
      <label className="grid gap-1 text-sm">Application compatibility<textarea name="applicationCompatibility" rows={3} placeholder="One platform or app version per line" className="rounded-md border bg-background p-3" /></label>
      <label className="grid gap-1 text-sm">Known issues<textarea name="knownIssues" rows={3} placeholder="One issue per line" className="rounded-md border bg-background p-3" /></label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input name="migrationRequired" type="checkbox" className="size-4 accent-primary" />Database migration required</label>
      <div className="flex items-center gap-3 sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save unverified draft"}</Button><span role="status" className="text-sm text-muted-foreground">{message}</span></div>
    </form></CardContent></Card>}
    <Card><CardHeader><CardTitle>Release history</CardTitle></CardHeader><CardContent>{releases.length ? <div className="space-y-3">{releases.map((release) => <div key={release.id} className="rounded-lg border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-medium">{release.title}</p><p className="text-xs text-muted-foreground">v{release.version} · {release.environment}{release.sourceRevision ? ` · ${release.sourceRevision}` : ""}</p></div><Badge variant={release.status === "DEPLOYED" ? "success" : release.status === "FAILED" ? "destructive" : "secondary"}>{release.status}</Badge></div><p className="mt-2 text-sm text-muted-foreground">{release.releaseNotes || "No release notes."}</p><p className="mt-2 text-xs text-muted-foreground">{release.migrationRequired ? "Migration required" : "No migration declared"} · {release.verifiedAt ? `Verified ${new Date(release.verifiedAt).toLocaleString()}` : "Verification pending"} · {release.deployedAt ? `Deployed ${new Date(release.deployedAt).toLocaleString()}` : "Not deployed"}</p></div>)}</div> : <p className="text-sm text-muted-foreground">No platform release drafts have been recorded.</p>}</CardContent></Card>
  </div>;
}

type SystemAlertRule = { key: string; name: string; metric: string; threshold: string | null; durationSeconds: number; cooldownSeconds: number; severity: string; enabled: boolean; updatedAt: string };

type ApplicationErrorRecord = { id: string; service: string; module: string; severity: string; safeMessage: string; environment: string; applicationVersion: string | null; status: string; occurrenceCount: number; firstSeenAt: string; lastSeenAt: string; resolutionNotes: string | null };

export function PlatformApplicationErrorsWorkspace({ canEdit, initialErrors }: { canEdit: boolean; initialErrors: ApplicationErrorRecord[] }) {
  const [errors, setErrors] = useState(initialErrors);
  const [statusFilter, setStatusFilter] = useState("OPEN");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const visible = errors.filter((item) => (statusFilter === "ALL" || (statusFilter === "OPEN" ? !["RESOLVED", "IGNORED"].includes(item.status) : item.status === statusFilter)) && (severityFilter === "ALL" || item.severity === severityFilter));

  function update(event: FormEvent<HTMLFormElement>, record: ApplicationErrorRecord) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const status = String(form.get("status"));
    const resolutionNotes = String(form.get("resolutionNotes") ?? "");
    startTransition(async () => {
      try {
        await sendJson("/api/v1/platform/system/errors", "PATCH", { id: record.id, status, resolutionNotes });
        setErrors((current) => current.map((item) => item.id === record.id ? { ...item, status, resolutionNotes: resolutionNotes || item.resolutionNotes } : item));
        setMessages((current) => ({ ...current, [record.id]: "Incident status saved to the audit history." }));
      } catch (error) { setMessages((current) => ({ ...current, [record.id]: error instanceof Error ? error.message : "Could not update incident." })); }
    });
  }

  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm">Status filter<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 rounded-md border bg-background px-3"><option value="OPEN">Open incidents</option><option value="ALL">All statuses</option><option value="NEW">New</option><option value="ACKNOWLEDGED">Acknowledged</option><option value="INVESTIGATING">Investigating</option><option value="IN_PROGRESS">In progress</option><option value="RESOLVED">Resolved</option><option value="REOPENED">Reopened</option><option value="IGNORED">Ignored</option></select></label><label className="grid gap-1 text-sm">Severity filter<select value={severityFilter} onChange={(event) => setSeverityFilter(event.target.value)} className="h-10 rounded-md border bg-background px-3"><option value="ALL">All severities</option><option value="CRITICAL">Critical</option><option value="ERROR">Error</option><option value="WARNING">Warning</option><option value="INFORMATION">Information</option></select></label></div>
    {visible.length ? <div className="space-y-3">{visible.map((record) => <Card key={record.id}><CardHeader className="flex-row items-start justify-between gap-3"><div><CardTitle>{record.service} · {record.module}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{record.environment}{record.applicationVersion ? ` · ${record.applicationVersion}` : ""} · {record.occurrenceCount.toLocaleString()} occurrences · first {new Date(record.firstSeenAt).toLocaleString()} · last {new Date(record.lastSeenAt).toLocaleString()}</p></div><div className="flex gap-2"><Badge variant={record.severity === "CRITICAL" ? "destructive" : record.severity === "ERROR" ? "warning" : "secondary"}>{record.severity}</Badge><Badge variant="outline">{record.status}</Badge></div></CardHeader><CardContent><pre className="whitespace-pre-wrap break-words rounded-md bg-muted/50 p-3 text-sm">{record.safeMessage}</pre>{canEdit && <form onSubmit={(event) => update(event, record)} className="mt-3 grid gap-3 sm:grid-cols-[minmax(180px,0.5fr)_minmax(260px,1fr)_auto]"><label className="grid gap-1 text-sm">Update status<select name="status" defaultValue={record.status} className="h-10 rounded-md border bg-background px-3">{["NEW", "ACKNOWLEDGED", "INVESTIGATING", "IN_PROGRESS", "RESOLVED", "REOPENED", "IGNORED"].map((status) => <option value={status} key={status}>{status.replaceAll("_", " ")}</option>)}</select></label><label className="grid gap-1 text-sm">Resolution or investigation notes<textarea name="resolutionNotes" defaultValue={record.resolutionNotes ?? ""} maxLength={1000} rows={2} className="rounded-md border bg-background p-2" /></label><div className="flex flex-col justify-end gap-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save status"}</Button><span role="status" className="max-w-56 text-xs text-muted-foreground">{messages[record.id]}</span></div></form>}</CardContent></Card>)}</div> : <p className="rounded-lg border p-4 text-sm text-muted-foreground">{errors.length ? "No incidents match these filters." : "No sanitized incidents are recorded. Check the backend error collector for incoming reports."}</p>}
  </div>;
}

export function SystemAlertRulesWorkspace({ initialRules }: { initialRules: SystemAlertRule[] }) {
  const [rules, setRules] = useState(initialRules);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  function update(event: FormEvent<HTMLFormElement>, rule: SystemAlertRule) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const formElement = event.currentTarget;
    const rawThreshold = String(form.get("threshold") ?? "").trim();
    const payload = { key: rule.key, threshold: rawThreshold ? Number(rawThreshold) : null, durationSeconds: Number(form.get("durationSeconds")), cooldownSeconds: Number(form.get("cooldownSeconds")), reason: String(form.get("reason")) };
    startTransition(async () => {
      try {
        await sendJson("/api/v1/platform/system/alerts", "PATCH", payload);
        const response = await fetch("/api/v1/platform/system/alerts", { credentials: "same-origin" });
        const result = await response.json() as { data?: SystemAlertRule[] };
        if (!response.ok || !result.data) { setMessages(current=>({...current,[rule.key]:"Rule saved. Reload to refresh its settings."})); return; }
        setRules(result.data); setMessages((current) => ({ ...current, [rule.key]: "Rule configuration saved. Evaluation remains inactive until a matching telemetry collector is connected." })); formElement.reset();
      } catch (error) { setMessages((current) => ({ ...current, [rule.key]: error instanceof Error ? error.message : "Could not save alert rule." })); }
    });
  }
  if (!rules.length) return <p className="text-sm text-muted-foreground">No alert rules configured.</p>;
  return <div className="grid gap-4 lg:grid-cols-2">{rules.map((rule) => <Card key={rule.key + rule.updatedAt}><CardHeader className="flex-row items-start justify-between gap-3"><div><CardTitle>{rule.name}</CardTitle><p className="mt-1 text-xs text-muted-foreground">Metric: {rule.metric}</p></div><Badge variant={rule.enabled ? "success" : "secondary"}>{rule.enabled ? "Enabled" : "Disabled"}</Badge></CardHeader><CardContent><form onSubmit={(event) => update(event, rule)} className="grid gap-3 sm:grid-cols-2">
    <label className="grid gap-1 text-sm">Threshold<input name="threshold" type="number" min={0} max={1_000_000} step="0.001" defaultValue={rule.threshold ?? ""} placeholder="Event based" className="h-10 rounded-md border bg-background px-3" /></label>
    <label className="grid gap-1 text-sm">Duration (seconds)<input name="durationSeconds" type="number" min={0} max={86400} required defaultValue={rule.durationSeconds} className="h-10 rounded-md border bg-background px-3" /></label>
    <label className="grid gap-1 text-sm">Cooldown (seconds)<input name="cooldownSeconds" type="number" min={60} max={604800} required defaultValue={rule.cooldownSeconds} className="h-10 rounded-md border bg-background px-3" /></label>
    <label className="grid gap-1 text-sm">Change reason<input name="reason" required minLength={8} maxLength={500} className="h-10 rounded-md border bg-background px-3" /></label>
    <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><Button type="submit" disabled={pending}>Save rule configuration</Button><span role="status" className="text-xs text-muted-foreground">{messages[rule.key]}</span></div>
  </form></CardContent></Card>)}</div>;
}
