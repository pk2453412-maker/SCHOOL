"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type ChangePlan = {
  level: string;
  levelLabel: string;
  scope: string;
  expectedMinutes: number;
  levelAvailable: boolean;
  changedFiles: string[];
  omittedFileCount: number;
  affectedModules: string[];
  dependencies: string[];
  selectedProfileIds: string[];
  reasons: Array<{ ruleId: string; rationale: string; modules: string[]; dependencies: string[] }>;
  unmatchedFiles: string[];
  confidence: string;
  broadenedToAllRegisteredProfiles: boolean;
  unavailableSuites: string[];
  note: string;
};

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.error?.message ?? "The QA operation failed.");
  return payload?.data ?? payload;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="text-lg font-semibold">{title}</h3>{children}</section>;
}

export function CodeChangesPanel({ environmentStatus }: { environmentStatus: string }) {
  const [level, setLevel] = useState("CHANGED_MODULE");
  const [base, setBase] = useState("");
  const [head, setHead] = useState("");
  const [plan, setPlan] = useState<ChangePlan | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const query = useCallback(() => {
    const params = new URLSearchParams({ level });
    if (base || head) { params.set("base", base); params.set("head", head); }
    return `/api/platform/qa/code-changes?${params.toString()}`;
  }, [level, base, head]);
  const inspect = async () => {
    setBusy(true); setMessage("");
    try { setPlan(await requestJson<ChangePlan>(query())); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Git changes could not be inspected."); }
    finally { setBusy(false); }
  };
  const queue = async () => {
    setBusy(true); setMessage("");
    try {
      const result = await requestJson<{ queued: Array<{ profileId: string; runId: string; runKey: string }>; errors: Array<{ profileId: string; message: string }>; partial: boolean }>(query(), { method: "POST" });
      setMessage(`${result.queued.length} approved profile run(s) queued${result.partial ? `; ${result.errors.length} profile(s) were not queued` : ""}.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "The selected suites were not queued."); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    let active = true;
    void requestJson<ChangePlan>(query())
      .then((result) => { if (active) setPlan(result); })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Git changes could not be inspected."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [query]);

  return <div className="space-y-4">
    <Card title="Changed files and reviewed test selection">
      <p className="mt-1 text-sm text-slate-600">The server reads changed paths from this repository checkout or from a pair of commit IDs. Only fixed Phase 4 profile identifiers can be selected.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-xs font-medium">Execution level<select value={level} onChange={(event) => setLevel(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="CHANGED_MODULE">Changed module</option><option value="VISUAL_DOCUMENT">Visual and document</option><option value="QUICK_SMOKE">Quick smoke (unavailable)</option><option value="FUNCTIONAL_REGRESSION">Functional regression (unavailable)</option><option value="FULL_RELEASE">Full release (incomplete)</option></select></label>
        <label className="text-xs font-medium">Base commit (optional)<input value={base} onChange={(event) => setBase(event.target.value)} placeholder="7–40 character SHA" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
        <label className="text-xs font-medium">Head commit<input value={head} onChange={(event) => setHead(event.target.value)} placeholder="Required with base" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
        <div className="flex items-end gap-2"><button disabled={busy} onClick={() => void inspect()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50">Inspect</button><button disabled={busy || !plan?.levelAvailable || !plan.selectedProfileIds.length || environmentStatus !== "VERIFIED"} onClick={() => void queue()} className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white disabled:bg-slate-300">Queue profiles</button></div>
      </div>
      {message && <p role="status" className="mt-3 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900">{message}</p>}
      {plan && <div className="mt-4 space-y-3">
        <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-slate-100 px-2.5 py-1">Confidence: {plan.confidence}</span><span className="rounded-full bg-slate-100 px-2.5 py-1">~{plan.expectedMinutes} min at current worker limits</span><span className="rounded-full bg-slate-100 px-2.5 py-1">{plan.levelAvailable ? "Level available" : "Level unavailable"}</span></div>
        <p className="text-sm text-slate-700">{plan.note}</p>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold uppercase text-slate-500">Affected modules</p><p className="mt-1 text-sm">{plan.affectedModules.join(", ") || "No module matched"}</p><p className="mt-2 text-xs text-slate-500">Dependencies: {plan.dependencies.join(", ") || "None registered"}</p></div>
          <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold uppercase text-slate-500">Selected approved profiles</p><p className="mt-1 text-sm">{plan.selectedProfileIds.join(", ") || "No profile selected"}</p><p className="mt-2 text-xs text-amber-800">Missing suites: {plan.unavailableSuites.join(", ") || "None recorded"}</p></div>
        </div>
        <ul className="space-y-2">{plan.reasons.map((reason) => <li key={reason.ruleId} className="rounded-lg border border-slate-200 p-3"><p className="text-xs font-semibold uppercase text-indigo-700">{reason.ruleId}</p><p className="mt-1 text-sm text-slate-700">{reason.rationale}</p></li>)}</ul>
        <details className="rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-medium">Changed files ({plan.changedFiles.length}{plan.omittedFileCount ? ` + ${plan.omittedFileCount} omitted` : ""})</summary><ul className="mt-2 max-h-56 overflow-auto font-mono text-xs text-slate-600">{plan.changedFiles.map((file) => <li key={file} className="py-0.5">{file}</li>)}</ul></details>
      </div>}
    </Card>
    {environmentStatus !== "VERIFIED" && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Queued execution is disabled until PostgreSQL, Redis, the local app, storage, and the fresh isolation attestation are verified.</p>}
  </div>;
}

type Schedule = {
  id: string; name: string; profileId: string; cronExpression: string; timezone: string; enabled: boolean;
  notifyOnFailure: boolean; lastTriggeredAt: string | null; lastResult: string | null; nextRunAt: string | null;
  latestRun: { runKey: string; status: string; sourceRevision: string | null; createdAt: string } | null;
};

export function QaScheduleManager({ environmentStatus }: { environmentStatus: string }) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "Daily QA smoke source suite", profileId: "visual-primitives", cronExpression: "0 2 * * *", timezone: "Asia/Kolkata", notifyOnFailure: true });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => { setSchedules(await requestJson<Schedule[]>("/api/platform/qa/schedules")); }, []);
  useEffect(() => {
    let active = true;
    void requestJson<Schedule[]>("/api/platform/qa/schedules")
      .then((result) => { if (active) setSchedules(result); })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Schedules could not be loaded."); });
    return () => { active = false; };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      await requestJson(editing ? `/api/platform/qa/schedules/${editing}` : "/api/platform/qa/schedules", {
        method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      setMessage(editing ? "Schedule updated." : "Schedule saved paused. Enable it when the isolated QA environment is verified.");
      setEditing(null); await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "The schedule was not saved."); }
    finally { setBusy(false); }
  };
  const edit = (schedule: Schedule) => {
    setEditing(schedule.id);
    setForm({ name: schedule.name, profileId: schedule.profileId, cronExpression: schedule.cronExpression, timezone: schedule.timezone, notifyOnFailure: schedule.notifyOnFailure });
  };
  const toggle = async (schedule: Schedule) => {
    setBusy(true); setMessage("");
    try { await requestJson(`/api/platform/qa/schedules/${schedule.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: !schedule.enabled }) }); await refresh(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Schedule status was not changed."); }
    finally { setBusy(false); }
  };
  const remove = async (schedule: Schedule) => {
    if (!window.confirm(`Remove scheduled run “${schedule.name}”?`)) return;
    setBusy(true); setMessage("");
    try { await requestJson(`/api/platform/qa/schedules/${schedule.id}`, { method: "DELETE" }); await refresh(); setMessage("Schedule removed."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Schedule was not removed."); }
    finally { setBusy(false); }
  };

  return <div className="space-y-4">
    <Card title="Scheduled QA runs">
      <p className="mt-1 text-sm text-slate-600">Schedules use the existing isolated QA queue, run with worker concurrency one, and skip a tick while another QA run is active. Five-field cron and IANA time zones are supported.</p>
      <form onSubmit={submit} className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 md:grid-cols-2 xl:grid-cols-3">
        <label className="text-xs font-medium">Schedule name<input required minLength={3} maxLength={160} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
        <label className="text-xs font-medium">Approved profile<select value={form.profileId} onChange={(event) => setForm({ ...form, profileId: event.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="visual-primitives">Visual foundations</option><option value="student-documents">Student documents</option><option value="website-builder">Website builder</option><option value="accessibility-source">Accessibility source</option></select></label>
        <label className="text-xs font-medium">Cron (minute hour day month weekday)<input required value={form.cronExpression} onChange={(event) => setForm({ ...form, cronExpression: event.target.value })} placeholder="0 2 * * *" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" /></label>
        <label className="text-xs font-medium">Time zone<input required value={form.timezone} onChange={(event) => setForm({ ...form, timezone: event.target.value })} placeholder="Asia/Kolkata" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
        <label className="flex items-center gap-2 self-end rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"><input type="checkbox" checked={form.notifyOnFailure} onChange={(event) => setForm({ ...form, notifyOnFailure: event.target.checked })} />In-app failure notice</label>
        <div className="flex items-end gap-2"><button disabled={busy} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{editing ? "Save changes" : "Create paused schedule"}</button>{editing && <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Cancel edit</button>}</div>
      </form>
      {message && <p role="status" className="mt-3 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900">{message}</p>}
      {environmentStatus !== "VERIFIED" && <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Schedules can be configured paused. Enabling requires the verified isolated QA environment and reachable dedicated queue.</p>}
      <div className="mt-4 space-y-3">{schedules.map((schedule) => <article key={schedule.id} className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="font-semibold">{schedule.name}</h4><p className="mt-1 text-xs text-slate-600">{schedule.profileId} · {schedule.cronExpression} · {schedule.timezone}</p><p className="mt-1 text-xs text-slate-500">Next: {schedule.nextRunAt ? new Date(schedule.nextRunAt).toLocaleString() : "Paused"} · Last: {schedule.lastTriggeredAt ? `${new Date(schedule.lastTriggeredAt).toLocaleString()} (${schedule.lastResult ?? "unknown"})` : "Never"}</p><p className="mt-1 text-xs text-slate-500">Latest run: {schedule.latestRun ? `${schedule.latestRun.runKey} · ${schedule.latestRun.status}` : "None recorded"}</p></div><div className="flex flex-wrap gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${schedule.enabled ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{schedule.enabled ? "Enabled" : "Paused"}</span><button disabled={busy || (!schedule.enabled && environmentStatus !== "VERIFIED")} onClick={() => void toggle(schedule)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold disabled:opacity-50">{schedule.enabled ? "Pause" : "Enable"}</button><button disabled={busy} onClick={() => edit(schedule)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold">Edit</button><button disabled={busy} onClick={() => void remove(schedule)} className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700">Remove</button></div></div></article>)}{schedules.length === 0 && <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-500">No schedules have been configured.</p>}</div>
    </Card>
  </div>;
}

type RegressionComparison = {
  current: { runKey: string; profileId: string; sourceRevision: string | null; status: string; createdAt: string };
  previous: { runKey: string; sourceRevision: string | null; createdAt: string } | null;
  comparable: boolean;
  reason: string;
  truncated?: boolean;
  regression: null | { newlyFailed: unknown[]; newlySkipped: unknown[]; recovered: unknown[]; recurring: unknown[]; added: unknown[]; removed: unknown[]; durationChanges: Array<{ testKey: string; testName: string; previousMs: number; currentMs: number; deltaPercent: number }> };
};

export function RegressionPanel() {
  const [comparisons, setComparisons] = useState<RegressionComparison[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    void requestJson<{ comparisons: RegressionComparison[] }>("/api/platform/qa/regressions")
      .then((data) => { if (active) setComparisons(data.comparisons); })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Regression history could not load."); });
    return () => { active = false; };
  }, []);
  return <div className="space-y-4"><Card title="Equivalent-profile regression comparisons"><p className="mt-1 text-sm text-slate-600">Comparisons use the same approved profile and environment. Test duration changes are reported as deltas without an unreviewed pass/fail budget.</p>{message && <p role="alert" className="mt-3 text-sm text-rose-700">{message}</p>}<div className="mt-4 space-y-3">{comparisons.map((comparison) => <article key={comparison.current.runKey} className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap justify-between gap-2"><div><h4 className="font-semibold">{comparison.current.profileId} · {comparison.current.runKey}</h4><p className="mt-1 text-xs text-slate-500">{comparison.previous ? `${comparison.previous.runKey} → ${comparison.current.runKey}` : "No compatible earlier run"}</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">{comparison.current.status}</span></div><p className="mt-2 text-sm text-slate-600">{comparison.reason}</p>{comparison.regression && <div className="mt-3 grid gap-2 sm:grid-cols-3 xl:grid-cols-6">{[["New failures", comparison.regression.newlyFailed.length], ["Recovered", comparison.regression.recovered.length], ["Recurring", comparison.regression.recurring.length], ["New skipped", comparison.regression.newlySkipped.length], ["Added / removed", `${comparison.regression.added.length} / ${comparison.regression.removed.length}`], ["Duration deltas", comparison.regression.durationChanges.length]].map(([label, value]) => <div key={String(label)} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-semibold">{value}</p></div>)}</div>}<p className="mt-3 text-xs text-slate-500">Revisions: {comparison.previous?.sourceRevision ?? "unknown"} → {comparison.current.sourceRevision ?? "unknown"}{comparison.truncated ? " · results truncated at 5,000" : ""}</p></article>)}{comparisons.length === 0 && !message && <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-500">No comparable recorded runs yet. A single run is not a regression trend.</p>}</div></Card></div>;
}

type ManualItem = {
  key: string; title: string; requiredEnvironment: string; requiredEvidence: string; status: string;
  evidence: string; notes: string; assignedReviewerId: string | null; reviewedByUserId: string | null; reviewedAt: string | null;
  updatedAt: string | null;
};

export function ManualVerificationCenter() {
  const [releaseCandidate, setReleaseCandidate] = useState("unknown");
  const [items, setItems] = useState<ManualItem[]>([]);
  const [message, setMessage] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    const data = await requestJson<{ releaseCandidate: string; items: ManualItem[] }>("/api/platform/qa/manual-verification");
    setReleaseCandidate(data.releaseCandidate); setItems(data.items);
  }, []);
  useEffect(() => {
    let active = true;
    void requestJson<{ releaseCandidate: string; items: ManualItem[] }>("/api/platform/qa/manual-verification")
      .then((data) => { if (active) { setReleaseCandidate(data.releaseCandidate); setItems(data.items); } })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Manual checks could not load."); });
    return () => { active = false; };
  }, []);
  const update = async (item: ManualItem, status: string, evidence: string, notes: string) => {
    if (status === "VERIFIED" && !window.confirm("Confirm that you personally reviewed the supporting evidence for this release candidate?")) return;
    setBusyKey(item.key); setMessage("");
    try {
      await requestJson("/api/platform/qa/manual-verification", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ itemKey: item.key, status, evidence, notes, reviewed: status === "VERIFIED" }) });
      await refresh(); setMessage(`Manual check “${item.title}” updated for ${releaseCandidate}.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Manual evidence was not saved."); }
    finally { setBusyKey(null); }
  };
  return <div className="space-y-4"><Card title={`Manual verification · ${releaseCandidate}`}><p className="mt-1 text-sm text-slate-600">Each item is tied to the exact current build identifier. No item is completed automatically. Staging and sandbox evidence only; never submit production credentials or real customer data.</p>{message && <p role="status" className="mt-3 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900">{message}</p>}<div className="mt-4 space-y-3">{items.map((item) => <ManualItemEditor key={`${item.key}:${item.updatedAt ?? item.status}`} item={item} busy={busyKey === item.key} onSave={update} />)}</div></Card></div>;
}

function ManualItemEditor({ item, busy, onSave }: { item: ManualItem; busy: boolean; onSave: (item: ManualItem, status: string, evidence: string, notes: string) => void }) {
  const [status, setStatus] = useState(item.status);
  const [evidence, setEvidence] = useState(item.evidence);
  const [notes, setNotes] = useState(item.notes);
  return <article className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h4 className="font-semibold">{item.title}</h4><p className="mt-1 text-xs text-slate-500">Required environment: {item.requiredEnvironment}</p><p className="mt-1 text-xs text-slate-500">Evidence: {item.requiredEvidence}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.status === "VERIFIED" ? "bg-emerald-100 text-emerald-800" : item.status === "BLOCKED" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900"}`}>{item.status.replaceAll("_", " ")}</span></div><div className="mt-3 grid gap-3 md:grid-cols-3"><label className="text-xs font-medium">Reviewer status<select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="PENDING">Pending</option><option value="BLOCKED">Blocked</option><option value="VERIFIED">Verified with evidence</option></select></label><label className="text-xs font-medium md:col-span-2">Evidence<textarea value={evidence} onChange={(event) => setEvidence(event.target.value)} rows={2} maxLength={1_500} placeholder="Staging run ID, device evidence reference, or sanitized verification notes" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label><label className="text-xs font-medium md:col-span-2">Reviewer notes<textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} maxLength={1_500} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label><div className="flex items-end"><button disabled={busy} onClick={() => onSave(item, status, evidence, notes)} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save reviewed status"}</button></div></div>{item.reviewedAt && <p className="mt-2 text-xs text-slate-500">Reviewed {new Date(item.reviewedAt).toLocaleString()} by {item.reviewedByUserId ?? "authorized reviewer"} · assigned reviewer {item.assignedReviewerId ?? "not assigned"}</p>}</article>;
}

type TrendBucket = { period: string; executedTests: number; passed: number; failed: number; skipped: number; blocked: number; flaky: number; passRate: number | null; averageTestDurationMs: number | null; sourceRevisions: string[]; codeCoverage: number | null; featureCoverage: number | null; roleCoverage: number | null; moduleCoverage: number | null; insufficientData: boolean };

export function QualityTrendsPanel() {
  const [days, setDays] = useState("90");
  const [groupBy, setGroupBy] = useState("week");
  const [profileId, setProfileId] = useState("");
  const [moduleKey, setModuleKey] = useState("");
  const [roleKey, setRoleKey] = useState("");
  const [buildIdentifier, setBuildIdentifier] = useState("");
  const [series, setSeries] = useState<TrendBucket[]>([]);
  const [dataState, setDataState] = useState("LOADING");
  const [truncated, setTruncated] = useState(false);
  const [error, setError] = useState("");
  const buildQuery = useCallback(() => {
    const params = new URLSearchParams({ days, groupBy });
    if (profileId) params.set("profileId", profileId);
    if (moduleKey.trim()) params.set("moduleKey", moduleKey.trim());
    if (roleKey.trim()) params.set("roleKey", roleKey.trim());
    if (buildIdentifier.trim()) params.set("buildIdentifier", buildIdentifier.trim());
    return `/api/platform/qa/quality-trends?${params.toString()}`;
  }, [days, groupBy, profileId, moduleKey, roleKey, buildIdentifier]);
  const load = async () => {
    setError("");
    try {
      const result = await requestJson<{ series: TrendBucket[]; dataState: string; truncated: boolean }>(buildQuery());
      setSeries(result.series); setDataState(result.dataState); setTruncated(result.truncated);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Quality trends could not load."); }
  };
  useEffect(() => {
    let active = true;
    void requestJson<{ series: TrendBucket[]; dataState: string; truncated: boolean }>(buildQuery())
      .then((result) => { if (active) { setSeries(result.series); setDataState(result.dataState); setTruncated(result.truncated); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Quality trends could not load."); });
    return () => { active = false; };
  }, [buildQuery]);
  return <div className="space-y-4"><Card title="Recorded quality trends"><p className="mt-1 text-sm text-slate-600">Trends aggregate stored results and coverage snapshots. Buckets with fewer than two executed tests are labeled as insufficient data.</p><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-6"><label className="text-xs font-medium">Window<select value={days} onChange={(event) => setDays(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option><option value="365">365 days</option></select></label><label className="text-xs font-medium">Group by<select value={groupBy} onChange={(event) => setGroupBy(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option></select></label><label className="text-xs font-medium">Profile<select value={profileId} onChange={(event) => setProfileId(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">All</option><option value="visual-primitives">Visual foundations</option><option value="student-documents">Student documents</option><option value="website-builder">Website builder</option><option value="accessibility-source">Accessibility source</option></select></label><label className="text-xs font-medium">Module key<input value={moduleKey} onChange={(event) => setModuleKey(event.target.value)} placeholder="finance.fee_collection" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label><label className="text-xs font-medium">Role key<input value={roleKey} onChange={(event) => setRoleKey(event.target.value)} placeholder="SCHOOL_ADMIN" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label><label className="text-xs font-medium">Build SHA<input value={buildIdentifier} onChange={(event) => setBuildIdentifier(event.target.value)} placeholder="Optional commit SHA" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label></div><div className="mt-3"><button onClick={() => void load()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">Refresh trends</button></div>{error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}<p className="mt-3 text-xs text-slate-500">Data state: {dataState}{truncated ? " · response capped" : ""}</p><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{["Period", "Pass rate", "Passed / failed", "Skipped / blocked", "Flaky", "Avg duration", "Code coverage", "Feature / role / module"].map((heading) => <th key={heading} className="px-3 py-2">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{series.map((bucket) => <tr key={bucket.period}><td className="px-3 py-3">{bucket.period}{bucket.insufficientData && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">Insufficient data</span>}</td><td className="px-3 py-3">{bucket.passRate === null ? "Not recorded" : `${(bucket.passRate * 100).toFixed(1)}%`}</td><td className="px-3 py-3">{bucket.passed} / {bucket.failed}</td><td className="px-3 py-3">{bucket.skipped} / {bucket.blocked}</td><td className="px-3 py-3">{bucket.flaky}</td><td className="px-3 py-3">{bucket.averageTestDurationMs === null ? "Not recorded" : `${bucket.averageTestDurationMs} ms`}</td><td className="px-3 py-3">{bucket.codeCoverage === null ? "Not recorded" : `${(bucket.codeCoverage * 100).toFixed(1)}%`}</td><td className="px-3 py-3">{[bucket.featureCoverage, bucket.roleCoverage, bucket.moduleCoverage].map((value) => value === null ? "—" : `${(value * 100).toFixed(1)}%`).join(" / ")}</td></tr>)}</tbody></table></div>{series.length === 0 && <p className="mt-3 rounded-lg bg-slate-50 p-5 text-sm text-slate-500">No historical QA results or coverage snapshots match these filters.</p>}</Card></div>;
}

type NotificationPreferences = { RUN_FAILED: boolean; RUN_INTERRUPTED: boolean; REGRESSION: boolean; RECURRING_ISSUE: boolean; RELEASE_BLOCKER: boolean; REPAIR_VERIFIED: boolean; SCHEDULED_COMPLETE: boolean; SCHEDULE_FAILED: boolean };
type QaNotice = { id: string; category: string; severity: string; title: string; message: string; readAt: string | null; createdAt: string; runId: string | null };

export function QaNotificationsPanel() {
  const [items, setItems] = useState<QaNotice[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [message, setMessage] = useState("");
  const refresh = useCallback(async () => {
    const result = await requestJson<{ items: QaNotice[]; unreadCount: number; preferences: NotificationPreferences }>("/api/platform/qa/notifications");
    setItems(result.items); setUnreadCount(result.unreadCount); setPreferences(result.preferences);
  }, []);
  useEffect(() => {
    let active = true;
    void requestJson<{ items: QaNotice[]; unreadCount: number; preferences: NotificationPreferences }>("/api/platform/qa/notifications")
      .then((result) => { if (active) { setItems(result.items); setUnreadCount(result.unreadCount); setPreferences(result.preferences); } })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "QA notifications could not load."); });
    return () => { active = false; };
  }, []);
  const markRead = async (item: QaNotice) => {
    try { await requestJson(`/api/platform/qa/notifications/${item.id}/read`, { method: "POST" }); await refresh(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Notification could not be marked read."); }
  };
  const setPreference = async (category: keyof NotificationPreferences, value: boolean) => {
    setMessage("");
    try { await requestJson<NotificationPreferences>("/api/platform/qa/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [category]: value }) }); await refresh(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Preference could not be saved."); }
  };
  return <Card title={`In-app QA notifications · ${unreadCount} unread`}><p className="mt-1 text-sm text-slate-600">Notifications remain inside the authorized QA workspace. No external email, SMS, WhatsApp, or push delivery is configured.</p>{message && <p role="alert" className="mt-2 text-sm text-rose-700">{message}</p>}<details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Notification preferences</summary><div className="mt-2 grid gap-2 sm:grid-cols-2">{preferences && Object.entries(preferences).map(([category, enabled]) => <label key={category} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2 text-sm"><input type="checkbox" checked={enabled} onChange={(event) => void setPreference(category as keyof NotificationPreferences, event.target.checked)} />{category.replaceAll("_", " ")}</label>)}</div></details><div className="mt-3 max-h-96 space-y-2 overflow-auto">{items.map((item) => <article key={item.id} className={`rounded-lg border p-3 ${item.readAt ? "border-slate-200 bg-white" : "border-indigo-200 bg-indigo-50"}`}><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{item.title}</p><span className="text-[11px] font-semibold text-slate-500">{item.severity} · {item.category.replaceAll("_", " ")}</span></div><p className="mt-1 text-sm text-slate-600">{item.message}</p><div className="mt-2 flex items-center justify-between text-xs text-slate-500"><span>{new Date(item.createdAt).toLocaleString()}</span>{!item.readAt && <button onClick={() => void markRead(item)} className="font-semibold text-indigo-700">Mark read</button>}</div></article>)}{items.length === 0 && <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">No QA notifications.</p>}</div></Card>;
}

