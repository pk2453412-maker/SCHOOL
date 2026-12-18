"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { CodeChangesPanel, ManualVerificationCenter, QaNotificationsPanel, QaScheduleManager, QualityTrendsPanel, RegressionPanel } from "./continuous-qa-panels";

type CoverageCounts = { total: number; passed: number; failed: number; skipped: number; blocked: number };
type CoverageRow = { key: string; name: string; route?: string; group?: string; health?: string; state?: string; total?: number; passed?: number; failed?: number; skipped?: number; blocked?: number; counts?: CoverageCounts | null };
type CoverageRoute = { route: string; sourceFile: string; featureId: string | null; module: string | null; state: string; counts: CoverageCounts | null };
type ApiRow = { [key: string]: unknown };
type RunView = { id: string; runKey: string; profileId: string; profileName: string; status: string; stage?: string; sourceRevision?: string | null; expectedTests?: number | null; completedTests?: number; passedTests?: number; failedTests?: number; skippedTests?: number; blockedTests?: number; pendingTests?: number; flakyTests?: number; durationMs?: number | null; createdAt: string; startedAt?: string | null; finishedAt?: string | null; currentTest?: string | null; retryCount?: number };
type RunTrend = { runId: string; runKey: string; profileName: string; createdAt: string; passed: number; failed: number; skipped: number; blocked: number; status: string };
type QaFailure = { id: string; testName: string; testType: string; failureMessage: string | null; createdAt: string };
type ReleaseGate = { key: string; required: boolean; verified: boolean; passed: boolean; summary: string };
type QaArtifact = { id: string; artifactKey: string; artifactType: string; contentType: string; sizeBytes: string; sha256: string; createdAt: string };
type BugRecord = ApiRow & { id: string; bugKey: string; title: string; description: string; severity: string; priority: string; status: string; classification: string; failureType?: string; occurrenceCount: number; lastDetectedAt: string; updatedAt: string };
type QaReleaseReport = { id: string; readinessStatus: string; sourceRevision: string | null; summary: string; createdAt: string };

type Dashboard = {
  generatedAt: string;
  reportWindowDays: number;
  dataState: string;
  currentBuildRevision: string | null;
  environment: { status: string; targetLabel: string; verifiedAt: string | null; expiresAt: string | null; checks: Array<{ key: string; state: string; summary: string }> };
  inventory: Record<string, number | string>;
  metrics: { totalDiscoveredTests: number | null; totalExecutedTests: number; passedTests: number; failedTests: number; skippedTests: number; blockedTests: number; flakyTests: number; pendingTests: number; passRate: number | null; completedTests: number; runCount: number; averageRunDurationMs: number | null };
  coverage: {
    code: { ratio: number | null; sourceRevision?: string | null };
    roles: { covered: number; total: number; ratio: number | null };
    modules: { covered: number; total: number; ratio: number | null };
    features: { covered: number; total: number; ratio: number | null; unlinkedRoutes: number; state: string };
    routes: { covered: number; total: number; ratio: number | null };
    browsers: { recordedProfiles: number; profiles?: string[] };
    responsive: { recordedProfiles: number; profiles?: string[]; requiredViewports: number; state: string };
    websiteTemplates: { covered: number; total: number; ratio: number | null; state: string };
    documents: { generatedArtifacts: number; testResults: number; failedResults: number };
    accessibility: { failedRules: number; testResults: number };
  };
  issueSummary: { openBugs: number; visualRegressions: number; accessibilityIssues: number; bySeverity?: Record<string, number> };
  activeRun: RunView | null;
  latestRun: RunView | null;
  recentRuns: RunTrend[];
  recentFailures: QaFailure[];
  roleHealth: CoverageRow[];
  moduleHealth: CoverageRow[];
  releaseReadiness: { status: string; blockers: string[]; gates: ReleaseGate[] };
};

type Profile = { id: string; name: string; description: string; expectedDurationMinutes: number; knownTestCount: number | null; requiresIsolatedEnvironment: boolean };
type SectionData = { error?: string; items?: ApiRow[]; artifacts?: QaArtifact[]; roles?: CoverageRow[]; modules?: CoverageRow[]; routes?: CoverageRoute[]; features?: CoverageRow[]; reports?: QaReleaseReport[]; readiness?: { status: string } };
type RunEvent = { id: string; sequence: number; message: string; stage: string; createdAt: string };

const sections = [
  ["overview", "Overview"], ["test-runs", "Test runs"], ["roles", "Role coverage"], ["modules", "Module coverage"], ["coverage", "Coverage gaps"],
  ["visual", "Visual QA"], ["templates", "Website templates"], ["documents", "Documents"],
  ["accessibility", "Accessibility"], ["bugs", "Bug register"], ["history", "Run history"],
  ["continuous", "Continuous QA"], ["code-changes", "Code changes"], ["regressions", "Regressions"],
  ["schedules", "Schedules"], ["quality-gates", "Quality gates"], ["quality-trends", "Quality trends"],
  ["repair-workflow", "Repair workflow"], ["manual-verification", "Manual verification"],
  ["notifications", "Notifications"],
  ["releases", "Release readiness"], ["settings", "Environment & settings"],
] as const;

const number = (value: unknown) => typeof value === "number" ? value.toLocaleString() : "—";
const percent = (value: unknown) => typeof value === "number" ? `${(value * 100).toFixed(1)}%` : "Not recorded";
const displayDate = (value: unknown) => typeof value === "string" ? new Date(value).toLocaleString() : "—";

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.error?.message ?? payload?.error ?? "The QA request failed.");
  return payload?.data ?? payload;
}

function Metric({ label, value, detail }: { label: string; value: React.ReactNode; detail?: string }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p>{detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}</div>;
}

function StatePill({ state }: { state: unknown }) {
  const value = typeof state === "string" ? state : "UNKNOWN";
  const color = ["VERIFIED", "PASSED", "COMPLETED", "READY", "APPROVED_FOR_RELEASE"].includes(value) ? "bg-emerald-100 text-emerald-800" : ["FAILED", "BLOCKED", "NOT_READY"].includes(value) ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>{value.replaceAll("_", " ")}</span>;
}

export function QaControlCenter({ section }: { section: string }) {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [sectionData, setSectionData] = useState<SectionData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyProfile, setBusyProfile] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [liveEvents, setLiveEvents] = useState<RunEvent[]>([]);
  const lastEventSequence = useRef(0);
  const lastEventRunId = useRef<string | null>(null);
  const title = sections.find(([key]) => key === section)?.[1] ?? "Overview";
  const sectionHref = useMemo(() => (key: string) => key === "overview" ? "/admin/qa" : `/admin/qa/${key}`, []);

  const refresh = useCallback(async () => {
    try {
      const next = await getJson<Dashboard>("/api/platform/qa/dashboard");
      setDashboard(next);
      setError(null);
      if (next.activeRun?.id) {
        if (lastEventRunId.current !== next.activeRun.id) {
          lastEventRunId.current = next.activeRun.id;
          lastEventSequence.current = 0;
          setLiveEvents([]);
        }
        const eventPayload = await getJson<RunEvent[]>(`/api/platform/qa/runs/${next.activeRun.id}/events?after=${lastEventSequence.current}`);
        if (Array.isArray(eventPayload) && eventPayload.length) {
          lastEventSequence.current = eventPayload[eventPayload.length - 1].sequence;
          setLiveEvents((current) => [...current, ...eventPayload].slice(-8));
        }
      } else { setLiveEvents([]); lastEventSequence.current = 0; lastEventRunId.current = null; }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The QA dashboard could not load.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      getJson<Dashboard>("/api/platform/qa/dashboard"),
      getJson<Profile[]>("/api/platform/qa/profiles"),
    ]).then(([data, availableProfiles]) => {
      if (!active) return;
      setDashboard(data);
      setProfiles(availableProfiles);
      setError(null);
    }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "The QA dashboard could not load."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        let result: SectionData | null = null;
        if (["roles", "modules"].includes(section)) result = await getJson("/api/platform/qa/coverage");
        if (section === "coverage") result = await getJson("/api/platform/qa/coverage");
        if (["test-runs", "history"].includes(section)) result = await getJson("/api/platform/qa/runs?page=0&pageSize=50");
        if (["bugs", "repair-workflow"].includes(section)) result = await getJson("/api/platform/qa/bugs?page=0&pageSize=50");
        if (section === "releases") result = await getJson("/api/platform/qa/releases");
        if (["documents", "visual"].includes(section)) {
          const history = await getJson<SectionData>("/api/platform/qa/runs?page=0&pageSize=1");
          const latest = history.items?.[0];
          result = latest && typeof latest.id === "string" ? await getJson<SectionData>(`/api/platform/qa/runs/${latest.id}`) : { artifacts: [] };
        }
        setSectionData(result);
      } catch (cause) { setSectionData({ error: cause instanceof Error ? cause.message : "This section could not load." }); }
    };
    void load();
  }, [section]);

  const activeRunId = dashboard?.activeRun?.id;
  useEffect(() => {
    if (!activeRunId) return;
    const timer = window.setInterval(() => void refresh(), 5_000);
    return () => window.clearInterval(timer);
  }, [activeRunId, refresh]);

  const startRun = async (profile: Profile) => {
    if (!window.confirm(`Start “${profile.name}” in the dedicated QA environment? The worker will verify database, Redis, app target and storage isolation before running tests.`)) return;
    setBusyProfile(profile.id);
    setNotice(null);
    try {
      await getJson(`/api/platform/qa/runs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: profile.id, idempotencyKey: crypto.randomUUID() }),
      } as RequestInit);
      setNotice("The approved QA profile was queued. Live progress will appear here.");
      await refresh();
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : "The QA profile could not be queued."); }
    finally { setBusyProfile(null); }
  };

  const cancelRun = async () => {
    if (!dashboard?.activeRun?.id) return;
    setNotice(null);
    try {
      await getJson(`/api/platform/qa/runs/${dashboard.activeRun.id}/cancel`, { method: "POST" } as RequestInit);
      setNotice("Cancellation requested. The active test will stop gracefully.");
      await refresh();
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : "Cancellation could not be requested."); }
  };

  const retryRun = async (runId: string) => {
    try {
      await getJson(`/api/platform/qa/runs/${runId}/retry`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idempotencyKey: crypto.randomUUID() }) });
      setNotice("A linked retry run was queued.");
      await refresh();
      setSectionData(await getJson<SectionData>("/api/platform/qa/runs?page=0&pageSize=50"));
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : "The run could not be retried."); }
  };

  const createRelease = async () => {
    try {
      const report = await getJson<QaReleaseReport>("/api/platform/qa/releases", { method: "POST" });
      setNotice(`Release report saved with status ${report.readinessStatus}.`);
      const updated = await getJson<SectionData>("/api/platform/qa/releases");
      setSectionData(updated);
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : "Release report could not be saved."); }
  };

  const reviewLatestRelease = async (decision: "APPROVE" | "REJECT") => {
    const report = sectionData?.reports?.[0] as (QaReleaseReport & { id?: string }) | undefined;
    if (!report?.id || report.readinessStatus !== "READY_FOR_REVIEW") return;
    const notes = window.prompt(`Record why you ${decision === "APPROVE" ? "approve" : "reject"} this exact tested build. Minimum 10 characters:`);
    if (!notes || notes.trim().length < 10) return;
    if (!window.confirm(`${decision === "APPROVE" ? "Approve" : "Reject"} release candidate ${report.sourceRevision ?? "unknown revision"}? This records review only and does not deploy.`)) return;
    try {
      await getJson(`/api/platform/qa/releases/${report.id}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision, notes }) });
      setNotice(decision === "APPROVE" ? "The exact tested build was approved for release review. No deployment was started." : "The release candidate was rejected with your review note. No deployment was started.");
      setSectionData(await getJson<SectionData>("/api/platform/qa/releases"));
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : "Release review could not be saved."); }
  };

  if (!sections.some(([key]) => key === section) && section !== "overview") return <main className="mx-auto max-w-7xl p-6"><p>Unknown QA section.</p></main>;

  return <main className="min-h-screen bg-slate-50 text-slate-900">
    <div className="mx-auto grid max-w-[1500px] gap-6 p-4 lg:grid-cols-[240px_minmax(0,1fr)] lg:p-8">
      <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-5 lg:h-fit">
        <Link href="/admin" className="text-xs font-medium text-slate-500">← Platform admin</Link>
        <div className="mt-4"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Arclivo QA</p><h1 className="mt-1 text-xl font-bold">Control Center</h1><p className="mt-1 text-xs text-slate-500">Super Admin workspace</p></div>
        <nav className="mt-6 space-y-1" aria-label="QA Control Center sections">
          {sections.map(([key, label]) => <Link key={key} href={sectionHref(key)} className={`block rounded-lg px-3 py-2 text-sm ${section === key ? "bg-indigo-50 font-semibold text-indigo-800" : "text-slate-600 hover:bg-slate-50"}`}>{label}</Link>)}
        </nav>
        <div className="mt-6 rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Environment</p><div className="mt-2"><StatePill state={dashboard?.environment?.status ?? "LOADING"} /></div><p className="mt-2 text-xs text-slate-500">{dashboard?.environment?.targetLabel ?? "Loading verified target…"}</p></div>
      </aside>

      <section className="min-w-0 space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Enterprise QA</p><h2 className="mt-1 text-3xl font-bold tracking-tight">{title}</h2><p className="mt-1 text-sm text-slate-500">Recorded results from approved suites and the isolated QA runtime.</p></div>
          <div className="flex items-center gap-2"><StatePill state={dashboard?.releaseReadiness?.status ?? "LOADING"} /><a href={`/api/platform/qa/reports?type=${section === "overview" ? "summary" : section === "bugs" ? "bugs" : section === "history" || section === "test-runs" ? "run-history" : section === "releases" ? "release-readiness" : section === "roles" || section === "modules" || section === "coverage" || section === "templates" ? "coverage" : section}`} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-100">Export JSON</a><button onClick={() => void refresh()} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-100">Refresh</button></div>
        </header>

        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
        {notice && <div role="status" className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900">{notice}</div>}

        {dashboard && <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Test results · 30 days" value={number(dashboard.metrics.completedTests)} detail={`${number(dashboard.metrics.runCount)} runs recorded`} />
            <Metric label="Discovered tests" value={number(dashboard.metrics.totalDiscoveredTests)} detail="Count reported by the runner when a profile executes" />
            <Metric label="Pass rate" value={percent(dashboard.metrics.passRate)} detail={`${number(dashboard.metrics.passedTests)} passed · ${number(dashboard.metrics.failedTests)} failed`} />
            <Metric label="Open bugs" value={number(dashboard.issueSummary.openBugs)} detail={`${number(dashboard.issueSummary.visualRegressions)} visual regressions`} />
            <Metric label="Role coverage" value={`${number(dashboard.coverage.roles?.covered)} / ${number(dashboard.coverage.roles?.total)}`} detail="Roles with at least one recorded result" />
            <Metric label="Untested routes" value={number(dashboard.coverage.routes.total - dashboard.coverage.routes.covered)} detail={`${number(dashboard.coverage.routes.covered)} of ${number(dashboard.coverage.routes.total)} have results`} />
            <Metric label="Untested modules" value={number(dashboard.coverage.modules.total - dashboard.coverage.modules.covered)} detail={`${number(dashboard.coverage.modules.covered)} of ${number(dashboard.coverage.modules.total)} have results`} />
          </section>

          {section === "overview" && <>
            <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">Run an approved suite</h3><p className="mt-1 text-sm text-slate-500">Each run repeats environment isolation checks before launching the registered test config.</p></div><StatePill state={dashboard.environment.status} /></div>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {profiles.map((profile) => <article key={profile.id} className="rounded-xl border border-slate-200 p-4"><h4 className="font-semibold">{profile.name}</h4><p className="mt-1 min-h-10 text-sm text-slate-600">{profile.description}</p><div className="mt-3 flex items-center justify-between gap-2"><span className="text-xs text-slate-500">~{profile.expectedDurationMinutes} min · {profile.knownTestCount ?? "count at runtime"} tests</span><button disabled={Boolean(dashboard.activeRun) || dashboard.environment.status !== "VERIFIED" || busyProfile !== null} onClick={() => void startRun(profile)} className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300">{busyProfile === profile.id ? "Queueing…" : "Run suite"}</button></div></article>)}
                </div>
                {dashboard.activeRun && <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">Live run · {dashboard.activeRun.profileName}</p><p className="mt-1 font-medium">{dashboard.activeRun.currentTest ?? dashboard.activeRun.stage ?? dashboard.activeRun.status}</p><p className="mt-1 text-xs text-slate-600">{number(dashboard.activeRun.completedTests)} completed of {dashboard.activeRun.expectedTests ?? "unknown total"} · {displayDate(dashboard.activeRun.startedAt ?? dashboard.activeRun.createdAt)}</p></div><button onClick={() => void cancelRun()} className="rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm font-medium text-rose-700">Cancel run</button></div>{liveEvents.length > 0 && <ol className="mt-3 space-y-1 border-l border-indigo-200 pl-3 text-xs text-slate-600">{liveEvents.slice(-5).map((event) => <li key={event.id}>{event.message}</li>)}</ol>}</div>}
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><h3 className="text-lg font-semibold">Release readiness</h3><p className="mt-1 text-sm text-slate-500">Gates use evidence attached to this build.</p></div><StatePill state={dashboard.releaseReadiness.status} /></div><ul className="mt-4 space-y-2">{dashboard.releaseReadiness.gates.slice(0, 7).map((gate) => <li key={gate.key} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 text-sm"><span className="capitalize">{gate.key.replaceAll("-", " ")}</span><StatePill state={!gate.verified ? "NOT_VERIFIED" : gate.passed ? "PASSED" : "NOT_READY"} /></li>)}</ul><button onClick={() => void createRelease()} className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">Save readiness report</button></section>
            </div>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="text-lg font-semibold">Verified environment</h3><p className="mt-1 text-sm text-slate-500">The test runner stays disabled until every isolation check has a fresh attestation.</p><div className="mt-4 grid gap-2 sm:grid-cols-2">{dashboard.environment.checks.map((check) => <div key={check.key} className="flex gap-3 rounded-lg bg-slate-50 p-3"><StatePill state={check.state} /><div><p className="text-sm font-medium capitalize">{check.key}</p><p className="mt-1 text-xs text-slate-600">{check.summary}</p></div></div>)}</div></section>
            <QaNotificationsPanel />
            <div className="grid gap-4 xl:grid-cols-2"><RunTable runs={dashboard.recentRuns} /><FailureList failures={dashboard.recentFailures} /></div>
            <RunTrendChart runs={dashboard.recentRuns} />
          </>}

          {section === "test-runs" && <><DataSection title="Recent and active executions" data={sectionData} rows={sectionData?.items} columns={["profileName", "status", "stage", "completedTests", "expectedTests", "createdAt"]} onRetry={retryRun} /><ResultsExplorer /></>}
          {section === "history" && <><DataSection title="Run history" data={sectionData} rows={sectionData?.items} columns={["runKey", "profileName", "status", "sourceRevision", "durationMs", "createdAt"]} onRetry={retryRun} /><RunComparison rows={sectionData?.items ?? []} /></>}
          {section === "roles" && <CoverageList title="Role coverage from recorded results" rows={sectionData?.roles} />}
          {section === "modules" && <CoverageList title="Module coverage from recorded results" rows={sectionData?.modules} />}
          {section === "coverage" && <><div className="grid gap-3 md:grid-cols-3"><Metric label="Routes covered" value={`${number(dashboard.coverage.routes.covered)} / ${number(dashboard.coverage.routes.total)}`} /><Metric label="Role coverage" value={`${number(dashboard.coverage.roles.covered)} / ${number(dashboard.coverage.roles.total)}`} /><Metric label="Module coverage" value={`${number(dashboard.coverage.modules.covered)} / ${number(dashboard.coverage.modules.total)}`} /><Metric label="Discovered features tested" value={`${number(dashboard.coverage.features.covered)} / ${number(dashboard.coverage.features.total)}`} detail={`${number(dashboard.coverage.features.unlinkedRoutes)} routes lack feature links`} /><Metric label="Feature-linked routes" value={`${number(dashboard.inventory.linkedRoutes)} / ${number(dashboard.inventory.routes)}`} detail="Registry mapping; it does not imply executed tests" /><Metric label="Browser profiles" value={number(dashboard.coverage.browsers.recordedProfiles)} detail="Recorded from actual result rows" /><Metric label="Responsive profiles" value={`${number(dashboard.coverage.responsive.recordedProfiles)} / ${number(dashboard.coverage.responsive.requiredViewports)}`} detail="No profile is inferred from a viewport registry" /><Metric label="Website templates tested" value={`${number(dashboard.coverage.websiteTemplates.covered)} / ${number(dashboard.coverage.websiteTemplates.total)}`} detail={dashboard.coverage.websiteTemplates.state} /><Metric label="Document artifacts" value={number(dashboard.coverage.documents.generatedArtifacts)} detail={`${number(dashboard.coverage.documents.testResults)} test results`} /><Metric label="Accessibility checks" value={number(dashboard.coverage.accessibility.testResults)} detail={`${number(dashboard.coverage.accessibility.failedRules)} failed`} /></div><CoverageList title="Discovered features and test status" rows={sectionData?.features} /><CoverageList title="Discovered routes and test status" rows={sectionData?.routes?.map((row) => ({ key: row.route, name: row.route, route: row.route, state: row.state, total: row.counts?.total ?? 0, passed: row.counts?.passed ?? 0, failed: row.counts?.failed ?? 0, skipped: row.counts?.skipped ?? 0, blocked: row.counts?.blocked ?? 0 }))} /><div className="rounded-xl border border-slate-200 bg-white p-4"><h3 className="font-semibold">Code coverage</h3><p className="mt-1 text-sm text-slate-600">{dashboard.coverage.code.ratio == null ? "No code coverage snapshot has been recorded." : `${percent(dashboard.coverage.code.ratio)} on revision ${dashboard.coverage.code.sourceRevision ?? "unknown"}`}</p><p className="mt-1 text-xs text-slate-500">Workflow coverage has no existing test catalog. Code coverage and feature test coverage use separate denominators.</p></div></>}
          {section === "visual" && <><div className="grid gap-4 md:grid-cols-2"><Metric label="Registered scenarios" value={number(dashboard.inventory.visualScenarios)} detail="Generated from route, role and viewport registries" /><Metric label="Visual failures" value={number(dashboard.issueSummary.visualRegressions)} detail="Failed visual QA results recorded in the last 30 days" /><Metric label="Required viewport widths" value={number(dashboard.inventory.viewportWidths)} /><Metric label="Browser profiles recorded" value={number(dashboard.coverage.browsers?.recordedProfiles)} detail="No browser evidence is inferred from source tests" /></div><ArtifactGallery artifacts={sectionData?.artifacts ?? []} empty="No actual visual screenshot artifacts are recorded. Baseline comparison is not available until reviewed baselines and browser captures are registered." /></>}
          {section === "templates" && <div className="grid gap-4 md:grid-cols-2"><Metric label="Registered templates" value={number(dashboard.inventory.websiteTemplates)} /><Metric label="Registered page sections" value={number(dashboard.inventory.websiteSections)} /><Metric label="Headers / footers" value={`${number(dashboard.inventory.headers)} / ${number(dashboard.inventory.footers)}`} /><p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Template render coverage is not recorded yet. Registry size is shown separately from executed test coverage.</p></div>}
          {section === "documents" && <><div className="grid gap-4 md:grid-cols-2"><Metric label="Generated document artifacts" value={number(dashboard.coverage.documents?.generatedArtifacts)} /><Metric label="Document test results" value={number(dashboard.coverage.documents?.testResults)} /><Metric label="Document test failures" value={number(dashboard.coverage.documents?.failedResults)} /><p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Only generated PDFs and PNG previews from approved runs are registered. QR scanning and physical print checks require separate evidence.</p></div><ArtifactGallery artifacts={sectionData?.artifacts ?? []} empty="No real generated document files are recorded yet." /></>}
          {section === "accessibility" && <div className="grid gap-4 md:grid-cols-2"><Metric label="Accessibility results" value={number(dashboard.coverage.accessibility?.testResults)} /><Metric label="Failed accessibility checks" value={number(dashboard.issueSummary.accessibilityIssues)} /><p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Source level tests do not establish page-level screen reader or keyboard accessibility. Browser scans and manual checks remain unverified until evidence is recorded.</p></div>}
          {section === "bugs" && (sectionData ? <BugRegister initialData={{ error: sectionData.error, items: (sectionData.items ?? []) as unknown as BugRecord[] }} /> : <p className="rounded-xl bg-white p-5 text-sm text-slate-500">Loading bug records…</p>)}
          {section === "continuous" && <div className="space-y-5"><CodeChangesPanel environmentStatus={dashboard.environment.status} /><RegressionPanel /><QaScheduleManager environmentStatus={dashboard.environment.status} /></div>}
          {section === "code-changes" && <CodeChangesPanel environmentStatus={dashboard.environment.status} />}
          {section === "regressions" && <RegressionPanel />}
          {section === "schedules" && <QaScheduleManager environmentStatus={dashboard.environment.status} />}
          {section === "quality-gates" && <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="text-lg font-semibold">Required release evidence</h3><p className="mt-1 text-sm text-slate-600">Every required gate is evaluated independently. A high pass rate cannot override a missing or failed gate.</p><ul className="mt-4 space-y-3">{dashboard.releaseReadiness.gates.map((gate) => <li key={gate.key} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 p-3"><div><p className="font-medium">{gate.key.replaceAll("-", " ")}{gate.required ? " · required" : " · optional"}</p><p className="mt-1 text-sm text-slate-600">{gate.summary}</p></div><StatePill state={!gate.verified ? "NOT_VERIFIED" : gate.passed ? "PASSED" : "NOT_READY"} /></li>)}</ul><p className="mt-4 text-sm font-semibold">Release readiness: {dashboard.releaseReadiness.status}</p></section>}
          {section === "quality-trends" && <QualityTrendsPanel />}
          {section === "repair-workflow" && (sectionData ? <BugRegister initialData={{ error: sectionData.error, items: (sectionData.items ?? []) as unknown as BugRecord[] }} /> : <p className="rounded-xl bg-white p-5 text-sm text-slate-500">Loading reviewed repair records…</p>)}
          {section === "manual-verification" && <ManualVerificationCenter />}
          {section === "notifications" && <QaNotificationsPanel />}
          {section === "releases" && <><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">Reports apply to one source revision. Approval requires every configured mandatory gate and a human review note.</p><div className="flex flex-wrap gap-2"><button onClick={() => void createRelease()} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white">Generate release report</button><button disabled={(sectionData?.reports?.[0] as QaReleaseReport | undefined)?.readinessStatus !== "READY_FOR_REVIEW"} onClick={() => void reviewLatestRelease("APPROVE")} className="rounded-lg border border-emerald-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-40">Approve latest build</button><button disabled={(sectionData?.reports?.[0] as QaReleaseReport | undefined)?.readinessStatus !== "READY_FOR_REVIEW"} onClick={() => void reviewLatestRelease("REJECT")} className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-800 disabled:opacity-40">Reject latest build</button></div></div><DataSection title="Saved release reports" data={sectionData} rows={sectionData?.reports} columns={["readinessStatus", "sourceRevision", "summary", "createdAt"]} /></>}
          {section === "settings" && <><DataSection title="Environment verification" data={dashboard.environment} rows={dashboard.environment.checks as unknown as ApiRow[]} columns={["key", "state", "summary"]} /><div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Approved profiles and worker concurrency are fixed in code. Database URLs, Redis credentials and secrets are never returned by these settings endpoints.</div></>}
        </>}
      </section>
    </div>
  </main>;
}

function RunTable({ runs }: { runs: RunTrend[] }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Recent runs</h3><Link href="/admin/qa/history" className="text-sm font-medium text-indigo-700">View history →</Link></div><div className="mt-3 divide-y divide-slate-100">{runs.slice(-6).reverse().map((run) => <div key={run.runId} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{run.profileName}</p><p className="mt-0.5 text-xs text-slate-500">{displayDate(run.createdAt)} · {number(run.passed)} passed · {number(run.failed)} failed</p></div><StatePill state={run.status} /></div>)}{runs.length === 0 && <p className="py-6 text-sm text-slate-500">No runs recorded yet.</p>}</div></section>;
}

function FailureList({ failures }: { failures: QaFailure[] }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Recent failures</h3><Link href="/admin/qa/bugs" className="text-sm font-medium text-indigo-700">Bug register →</Link></div><div className="mt-3 space-y-3">{failures.map((failure) => <div key={failure.id} className="rounded-lg bg-rose-50 p-3"><p className="text-sm font-semibold text-rose-900">{failure.testName}</p><p className="mt-1 line-clamp-2 text-xs text-rose-800">{failure.failureMessage ?? "Failure details were not recorded."}</p><p className="mt-1 text-[11px] text-rose-700">{failure.testType} · {displayDate(failure.createdAt)}</p></div>)}{failures.length === 0 && <p className="py-6 text-sm text-slate-500">No failures recorded in the current window.</p>}</div></section>;
}

function RunTrendChart({ runs }: { runs: RunTrend[] }) {
  const recent = runs.slice(-8);
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div><h3 className="text-lg font-semibold">Recorded run trend</h3><p className="mt-1 text-xs text-slate-500">Bars show passed and failed results for each recent run. Empty runs do not create a bar.</p></div><div className="mt-5 flex min-h-44 items-end gap-3 overflow-x-auto border-b border-slate-200 px-2">{recent.map((run) => {
    const total = run.passed + run.failed + run.skipped + run.blocked;
    const height = total ? Math.max(12, Math.round((run.passed + run.failed) / total * 100)) : 0;
    const passedHeight = total ? Math.round(run.passed / Math.max(run.passed + run.failed, 1) * height) : 0;
    return <div key={run.runId} className="flex min-w-16 flex-col items-center gap-2 text-center"><div className="flex h-32 w-8 items-end overflow-hidden rounded-t bg-slate-100" title={`${run.passed} passed, ${run.failed} failed`}><div className="w-full bg-rose-500" style={{ height: `${height - passedHeight}%` }} /><div className="w-full bg-emerald-500" style={{ height: `${passedHeight}%` }} /></div><span className="max-w-20 truncate text-[10px] text-slate-500">{run.profileName}</span></div>;
  })}{recent.length === 0 && <p className="mb-4 text-sm text-slate-500">No run trend is recorded.</p>}</div></section>;
}

function CoverageList({ title, rows }: { title: string; rows?: CoverageRow[] }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="text-lg font-semibold">{title}</h3><div className="mt-4 divide-y divide-slate-100">{(rows ?? []).map((row) => <div key={row.key} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="text-sm font-medium">{row.name}</p><p className="text-xs text-slate-500">{row.key}{row.route ? ` · ${row.route}` : ""}</p></div><div className="flex items-center gap-3"><span className="text-xs text-slate-500">{number(row.passed)} pass · {number(row.failed)} fail · {number(row.total)} total</span><StatePill state={row.health ?? row.state} /></div></div>)}</div></section>;
}

function ArtifactGallery({ artifacts, empty }: { artifacts: QaArtifact[]; empty: string }) {
  const supported = artifacts.filter((artifact) => ["application/pdf", "image/png"].includes(artifact.contentType));
  if (!supported.length) return <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">{empty}</p>;
  return <section className="grid gap-4 xl:grid-cols-2">{supported.map((artifact) => {
    const src = `/api/platform/qa/artifacts/${artifact.id}`;
    return <article key={artifact.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-3"><div><p className="text-sm font-semibold">{artifact.artifactKey}</p><p className="mt-1 text-xs text-slate-500">{artifact.contentType} · {artifact.sizeBytes ? `${(Number(artifact.sizeBytes) / 1024).toFixed(1)} KB` : "size unavailable"}</p></div><a href={src} target="_blank" rel="noreferrer" className="text-sm font-medium text-indigo-700">Open file</a></div>
      {artifact.contentType === "application/pdf" ? <iframe src={src} title={`Preview ${artifact.artifactKey}`} className="h-[560px] w-full" /> : <div className="flex min-h-64 items-center justify-center bg-slate-100 p-4"><Image src={src} alt={`QA artifact ${artifact.artifactKey}`} width={1200} height={900} unoptimized className="h-auto max-h-[560px] w-auto max-w-full object-contain" /></div>}
    </article>;
  })}</section>;
}

function BugRegister({ initialData }: { initialData: { error?: string; items: BugRecord[] } }) {
  const [items, setItems] = useState<BugRecord[]>(initialData.items);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState("P2");
  const [classification, setClassification] = useState("FUNCTIONAL");
  const [prompt, setPrompt] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(initialData?.error ?? null);
  const [saving, setSaving] = useState(false);
  const reload = async () => setItems(((await getJson<SectionData>("/api/platform/qa/bugs?page=0&pageSize=50")).items ?? []) as unknown as BugRecord[]);
  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setMessage(null);
    try {
      await getJson("/api/platform/qa/bugs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, description, severity, priority: severity, classification }) });
      setTitle(""); setDescription(""); setMessage("Bug record saved."); await reload();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Could not save bug."); }
    finally { setSaving(false); }
  };
  const generatePrompt = async (bugId: string) => {
    try { setPrompt((await getJson<{ prompt: string }>(`/api/platform/qa/bugs/${bugId}/prompt`, { method: "POST" })).prompt); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Prompt could not be generated."); }
  };
  const updateStatus = async (bugId: string, status: string) => {
    try { await getJson(`/api/platform/qa/bugs/${bugId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) }); await reload(); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Bug status could not be updated."); }
  };
  const verifyBug = async (bugId: string) => {
    const runId = window.prompt("Enter the completed QA run ID to verify this bug's linked test:");
    if (!runId) return;
    try { await getJson(`/api/platform/qa/bugs/${bugId}/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId }) }); await reload(); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Bug verification could not be recorded."); }
  };
  return <div className="space-y-4">
    {message && <p role="status" className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">{message}</p>}
    <form onSubmit={create} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
      <div className="md:col-span-2"><h3 className="text-lg font-semibold">Create QA bug record</h3><p className="mt-1 text-sm text-slate-500">Manual entries are stored as QA reports. Repeated stable test keys are deduplicated by the server.</p></div>
      <label className="text-sm font-medium">Title<input required minLength={4} maxLength={240} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" /></label>
      <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Severity<select value={severity} onChange={(event) => setSeverity(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal">{["P0", "P1", "P2", "P3", "P4"].map((value) => <option key={value}>{value}</option>)}</select></label><label className="text-sm font-medium">Type<select value={classification} onChange={(event) => setClassification(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal">{["FUNCTIONAL", "VISUAL", "ACCESSIBILITY", "SECURITY", "PERFORMANCE", "DATA", "ENVIRONMENT", "UNKNOWN"].map((value) => <option key={value}>{value}</option>)}</select></label></div>
      <label className="text-sm font-medium md:col-span-2">Description<textarea required minLength={8} maxLength={8000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" /></label>
      <button disabled={saving} className="w-fit rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:bg-slate-300">{saving ? "Saving…" : "Save bug"}</button>
    </form>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-200 p-5"><h3 className="text-lg font-semibold">Persistent QA bug register</h3><p className="mt-1 text-xs text-slate-500">Automated occurrences are grouped by stable test key and provisional failure class. Review classifications before proposing fixes.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{["Bug", "Severity", "Status", "Occurrences", "Last detected", "Actions"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{items.map((bug) => <tr key={bug.id}><td className="max-w-[360px] px-4 py-3"><p className="font-semibold">{bug.bugKey} · {bug.title}</p><p className="mt-1 text-[11px] text-indigo-700">{bug.classification}{bug.failureType ? ` · ${bug.failureType}` : ""}</p><p className="mt-1 line-clamp-2 text-xs text-slate-500">{bug.description}</p></td><td className="px-4 py-3"><StatePill state={bug.severity} /></td><td className="px-4 py-3"><StatePill state={bug.status} /></td><td className="px-4 py-3">{number(bug.occurrenceCount)}</td><td className="px-4 py-3 text-xs">{displayDate(bug.lastDetectedAt)}</td><td className="px-4 py-3"><BugWorkflowActions bug={bug} onPrompt={() => void generatePrompt(bug.id)} onUpdate={(status) => void updateStatus(bug.id, status)} onVerify={() => void verifyBug(bug.id)} /></td></tr>)}</tbody></table>{items.length === 0 && <p className="p-6 text-sm text-slate-500">No bug records are stored.</p>}</div></section>
    {prompt && <section className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4"><div className="flex items-center justify-between gap-3"><h3 className="font-semibold">Human review repair prompt</h3><button onClick={() => void navigator.clipboard.writeText(prompt).then(() => setMessage("Repair prompt copied."))} className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white">Copy prompt</button></div><textarea aria-label="Generated repair prompt" readOnly value={prompt} rows={12} className="mt-3 w-full rounded-lg border border-indigo-200 bg-white p-3 font-mono text-xs leading-5" /><p className="mt-2 text-xs text-indigo-900">This text is for human review and use in Codex. It is not executed from the QA Control Center.</p></section>}
  </div>;
}

function BugWorkflowActions({ bug, onPrompt, onUpdate, onVerify }: { bug: BugRecord; onPrompt: () => void; onUpdate: (status: string) => void; onVerify: () => void }) {
  const transitions: Record<string, Array<{ label: string; status: string }>> = {
    NEW: [{ label: "Review", status: "UNDER_REVIEW" }, { label: "Defer", status: "DEFERRED" }],
    UNDER_REVIEW: [{ label: "Confirm", status: "CONFIRMED" }, { label: "Defer", status: "DEFERRED" }],
    CONFIRMED: [{ label: "Propose repair", status: "REPAIR_PROPOSED" }, { label: "Start work", status: "IN_PROGRESS" }],
    REPAIR_PROPOSED: [{ label: "Start work", status: "IN_PROGRESS" }],
    IN_PROGRESS: [{ label: "Await verification", status: "AWAITING_VERIFICATION" }],
    AWAITING_VERIFICATION: [],
    RESOLVED: [{ label: "Reopen", status: "REOPENED" }],
    REOPENED: [{ label: "Review", status: "UNDER_REVIEW" }, { label: "Start work", status: "IN_PROGRESS" }],
    DEFERRED: [{ label: "Review", status: "UNDER_REVIEW" }, { label: "Start work", status: "IN_PROGRESS" }],
  };
  return <div className="flex flex-wrap gap-2"><button onClick={onPrompt} className="text-xs font-semibold text-indigo-700">Repair prompt</button>{bug.status === "AWAITING_VERIFICATION" && <button onClick={onVerify} className="text-xs font-semibold text-emerald-700">Verify run</button>}{(transitions[bug.status] ?? []).map((transition) => <button key={transition.status} onClick={() => onUpdate(transition.status)} className="text-xs text-slate-600">{transition.label}</button>)}</div>;
}

function ResultsExplorer() {
  const [filters, setFilters] = useState({ search: "", runId: "", status: "", testType: "", roleKey: "", moduleKey: "", browser: "", deviceProfile: "", severity: "" });
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<{ items: ApiRow[]; total: number; page: number; pageSize: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let current = true;
    getJson<{ items: ApiRow[]; total: number; page: number; pageSize: number }>(`/api/platform/qa/results?${query}&page=${page}&pageSize=50`)
      .then((value) => { if (current) { setResult(value); setError(null); } })
      .catch((cause: unknown) => { if (current) setError(cause instanceof Error ? cause.message : "Results could not load."); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [query, page]);
  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (value.trim()) params.set(key, value.trim());
    const nextQuery = params.toString();
    if (nextQuery !== query || page !== 0) setLoading(true);
    setPage(0);
    setQuery(nextQuery);
  };
  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="border-b border-slate-200 p-5"><h3 className="text-lg font-semibold">Test results explorer</h3><p className="mt-1 text-xs text-slate-500">Filter persisted results by test, run, role, module, browser, device, duration, and bug severity.</p></div>
    <form onSubmit={search} className="grid gap-2 border-b border-slate-100 bg-slate-50 p-4 sm:grid-cols-2 xl:grid-cols-4">
      <input aria-label="Search tests" placeholder="Test name or failure text" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      <input aria-label="Run ID" placeholder="Run ID" value={filters.runId} onChange={(event) => setFilters({ ...filters, runId: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      <select aria-label="Test status" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">All statuses</option>{["PASSED", "FAILED", "SKIPPED", "BLOCKED", "PENDING"].map((value) => <option key={value}>{value}</option>)}</select>
      <input aria-label="Test type" placeholder="Test type" value={filters.testType} onChange={(event) => setFilters({ ...filters, testType: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      <input aria-label="Role key" placeholder="Role key" value={filters.roleKey} onChange={(event) => setFilters({ ...filters, roleKey: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      <input aria-label="Module key" placeholder="Module key" value={filters.moduleKey} onChange={(event) => setFilters({ ...filters, moduleKey: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      <input aria-label="Browser" placeholder="Browser" value={filters.browser} onChange={(event) => setFilters({ ...filters, browser: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      <input aria-label="Device profile" placeholder="Device profile" value={filters.deviceProfile} onChange={(event) => setFilters({ ...filters, deviceProfile: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      <select aria-label="Severity" value={filters.severity} onChange={(event) => setFilters({ ...filters, severity: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">All severities</option>{["P0", "P1", "P2", "P3", "P4"].map((value) => <option key={value}>{value}</option>)}</select>
      <button className="w-fit rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white">Apply filters</button>
    </form>
    {error && <p role="alert" className="m-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {loading && <p className="p-4 text-xs text-slate-500">Loading results…</p>}
    {result && <><DataSection title={`${number(result.total)} matching results`} data={{}} rows={result.items} columns={["testName", "testType", "status", "roleKey", "moduleKey", "browser", "deviceProfile", "durationMs", "failureMessage", "sourceFile", "createdAt"]} /><div className="flex items-center justify-between p-4 text-sm"><span>Page {page + 1} of {totalPages}</span><div className="flex gap-2"><button disabled={page === 0} onClick={() => { setLoading(true); setPage((value) => Math.max(0, value - 1)); }} className="rounded-lg border border-slate-300 px-3 py-2 disabled:opacity-40">Previous</button><button disabled={page + 1 >= totalPages} onClick={() => { setLoading(true); setPage((value) => Math.min(totalPages - 1, value + 1)); }} className="rounded-lg border border-slate-300 px-3 py-2 disabled:opacity-40">Next</button></div></div></>}
  </section>;
}

type RunComparisonResult = { testKey: string; testName: string; status: string };
type QaRunComparison = {
  before: { id: string; runKey: string; profileName: string; sourceRevision: string | null };
  after: { id: string; runKey: string; profileName: string; sourceRevision: string | null };
  sameRevision: boolean;
  truncated: boolean;
  newlyFailed: RunComparisonResult[];
  recovered: RunComparisonResult[];
  recurring: RunComparisonResult[];
  added: RunComparisonResult[];
  removed: RunComparisonResult[];
};

function RunComparison({ rows }: { rows: ApiRow[] }) {
  const runs = rows.filter((row): row is ApiRow & { id: string; runKey: string; profileName: string } => typeof row.id === "string" && typeof row.runKey === "string" && typeof row.profileName === "string");
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [comparison, setComparison] = useState<QaRunComparison | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const compare = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setLoading(true); setError(null);
    try {
      const params = new URLSearchParams({ before, after });
      setComparison(await getJson<QaRunComparison>(`/api/platform/qa/runs/compare?${params}`));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Run comparison failed."); }
    finally { setLoading(false); }
  };
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div><h3 className="text-lg font-semibold">Compare two QA runs</h3><p className="mt-1 text-xs text-slate-500">Stable test keys show new failures, recovered tests, recurring failures, additions and removals. Revision changes are called out.</p></div><form onSubmit={compare} className="flex flex-wrap items-end gap-3"><label className="text-xs font-medium">Earlier run<select required value={before} onChange={(event) => setBefore(event.target.value)} className="mt-1 block min-w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">Select run</option>{runs.map((run) => <option key={run.id} value={run.id}>{run.runKey} · {run.profileName}</option>)}</select></label><label className="text-xs font-medium">Later run<select required value={after} onChange={(event) => setAfter(event.target.value)} className="mt-1 block min-w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">Select run</option>{runs.map((run) => <option key={run.id} value={run.id}>{run.runKey} · {run.profileName}</option>)}</select></label><button disabled={loading || !before || !after} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:bg-slate-300">{loading ? "Comparing…" : "Compare runs"}</button></form>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {comparison && <><p className="text-sm text-slate-600">{comparison.sameRevision ? "Both runs tested the same revision." : "Runs tested different or unknown revisions; compare changes with that limitation in mind."}{comparison.truncated ? " The comparison was bounded to 10,000 results per run." : ""}</p><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{(["newlyFailed", "recovered", "recurring", "added", "removed"] as const).map((key) => <DataSection key={key} title={`${key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)} (${comparison[key].length})`} data={{}} rows={comparison[key] as unknown as ApiRow[]} columns={["testKey", "testName", "status"]} />)}</div></>}
  </section>;
}

function DataSection({ title, data, rows, columns, onRetry }: { title: string; data: SectionData | Dashboard["environment"] | null | undefined; rows?: ApiRow[]; columns: string[]; onRetry?: (runId: string) => void }) {
  if (data && "error" in data && typeof data.error === "string" && data.error) return <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{data.error}</p>;
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-200 p-5"><h3 className="text-lg font-semibold">{title}</h3><p className="mt-1 text-xs text-slate-500">Showing recorded QA data. Empty sections stay empty until results are stored.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{columns.map((column) => <th key={column} className="px-4 py-3 font-semibold">{column.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}</th>)}{onRetry && <th className="px-4 py-3 font-semibold">Actions</th>}</tr></thead><tbody className="divide-y divide-slate-100">{(rows ?? []).map((row, index) => <tr key={String(row.id ?? row.runId ?? row.bugKey ?? row.key ?? index)} className="align-top">{columns.map((column) => <td key={column} className="max-w-[360px] px-4 py-3 text-slate-700">{column.toLowerCase().includes("at") ? displayDate(row[column]) : typeof row[column] === "object" && row[column] !== null ? JSON.stringify(row[column]) : String(row[column] ?? "—")}</td>)}{onRetry && <td className="px-4 py-3">{typeof row.id === "string" && ["COMPLETED", "COMPLETED_WITH_FAILURES", "CANCELLED", "BLOCKED", "INTERRUPTED", "FAILED"].includes(String(row.status)) && Number(row.retryCount ?? 0) < 2 && <button onClick={() => onRetry(String(row.id))} className="text-xs font-semibold text-indigo-700">Retry suite</button>}</td>}</tr>)}</tbody></table></div>{(!rows || rows.length === 0) && <p className="p-6 text-sm text-slate-500">No records yet.</p>}</section>;
}
