import Link from "next/link";
import type { ReactNode } from "react";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getTwoFactorStatus, listUserActiveSessionsBySessionId } from "@arclivo/auth";
import { getVerifiedRequestSession } from "@/server/authorization-context";
import { PlatformAccountSettingsClient } from "@/features/platform/platform-account-settings";
import { ActivityHistory } from "@/features/platform/activity-history";
import { LoginHistory } from "@/features/platform/login-history";
import { listOperationalAlerts } from "@/server/platform/platform-operations.service";
import { getSystemTelemetry, getPlatformSecuritySummary, getPlatformSystemSnapshot, listPlatformApplicationErrors, listPlatformBackupCenter, listPlatformRestoreCenter, getPlatformIntegrationStatus, listPlatformReleaseRecords, listPlatformSystemAlertRules } from "@/server/platform/system-control.service";
import { BackupCenterWorkspace, PlatformApplicationErrorsWorkspace, PlatformReleaseWorkspace, RestorePlanWorkspace, SystemAlertRulesWorkspace } from "@/features/platform/system-control-workspaces";

export const dynamic = "force-dynamic";

const pages: Record<string, { title: string; description: string; permission: string }> = {
  health: { title: "System health", description: "Live application checks and current aggregated platform measurements.", permission: "platform.system.health" },
  servers: { title: "Infrastructure monitoring", description: "Application checks are shown separately from host metrics that require an infrastructure collector.", permission: "platform.system.health" },
  database: { title: "PostgreSQL monitoring", description: "Read-only database size, active connections, waiting work, migration ledger and platform module counts.", permission: "platform.system.health" },
  storage: { title: "Storage management", description: "Logical FileAsset usage and largest school consumers; physical disk capacity remains provider reported.", permission: "platform.system.health" },
  backups: { title: "Backup center", description: "Manage encrypted backup schedule drafts and inspect evidence-backed backup history.", permission: "platform.operations.view_backups" },
  restore: { title: "Restore center", description: "Prepare isolated recovery plans using verified backup evidence. Production restoration is disabled.", permission: "platform.operations.view_backups" },
  api: { title: "API monitoring", description: "Aggregated request telemetry is available when a metrics collector has recorded it.", permission: "platform.operations.view_logs" },
  errors: { title: "Error monitoring", description: "Sanitized incidents and errors from configured error collectors.", permission: "platform.operations.view_logs" },
  jobs: { title: "Background jobs", description: "Open the existing queue and workflow operations center for actual worker records.", permission: "platform.operations.view" },
  security: { title: "Security center", description: "Admin and Sales Partner account posture with aggregate session and MFA status.", permission: "platform.security.monitor" },
  logins: { title: "Login activity", description: "Review your authorized platform login history and current device sessions.", permission: "platform.security.monitor" },
  sessions: { title: "Active sessions", description: "Manage the current Admin account sessions without exposing cookies or authorization tokens.", permission: "platform.security.monitor" },
  audit: { title: "Audit logs", description: "Search the existing append-only platform activity history.", permission: "platform.activity.view" },
  features: { title: "Feature management", description: "School feature changes use subscription entitlements, dependency rules and the existing audited school control workflow.", permission: "platform.schools.view" },
  schools: { title: "School configuration", description: "Open the per-school configuration and allowance controls with tenant-safe usage data.", permission: "platform.schools.view" },
  integrations: { title: "Integration center", description: "Server-side configuration state and known provider limits; no secret values or test transactions are exposed.", permission: "platform.system.health" },
  maintenance: { title: "Maintenance mode", description: "Schedule and publish maintenance through the existing incident and announcement workflow.", permission: "platform.maintenance.manage" },
  alerts: { title: "System alerts", description: "Review operational alert state and the seeded configurable alert rule catalog.", permission: "platform.operations.manage_alerts" },
  data: { title: "Data management", description: "Open the existing authorized import, export and retention workflows.", permission: "platform.schools.reports.export" },
  qa: { title: "QA control center", description: "Review actual QA run records and isolated manual verification evidence.", permission: "platform.qa.view" },
  releases: { title: "Release history", description: "Review existing application releases and distinguish their deployment status from source changes.", permission: "platform.mobile.view" },
};


function Stat({ label, value, detail }: { label: string; value: ReactNode; detail?: string }) {
  return <div className="rounded-lg border p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold">{value}</p>{detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}</div>;
}

function Bytes({ value }: { value: string }) {
  const bytes = Number(value);
  if (!Number.isFinite(bytes)) return <>Unavailable</>;
  const units = ["B", "KB", "MB", "GB", "TB"];
  let amount = bytes; let index = 0;
  while (amount >= 1024 && index < units.length - 1) { amount /= 1024; index += 1; }
  return <>{amount.toLocaleString(undefined, { maximumFractionDigits: 2 })} {units[index]}</>;
}

export default async function PlatformSystemSectionPage({ params, searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>>; params: Promise<{ section: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const { section } = await params;
  const config = pages[section];
  if (!Object.hasOwn(pages,section) || !config) return <PageContainer><AccessDeniedState /></PageContainer>;
  const permission = await authorizePlatformPermission({ actor, permission: config.permission });
  if (!permission.allowed || permission.scope !== "PLATFORM") return <PageContainer><AccessDeniedState /></PageContainer>;

  if (section === "audit") return <ActivityHistory system searchParams={searchParams} />;
  if (section === "logins") return <LoginHistory system searchParams={searchParams} />;
  if (section === "sessions") {
    const verified = await getVerifiedRequestSession();
    if (!verified || verified.session.userId !== actor.userId) return <AccessDeniedState />;
    const sessions = await listUserActiveSessionsBySessionId(verified.session.sessionId);
    return <PageContainer className="space-y-5">
      <PageHeader title={config.title} description="Review devices signed in to your own account. Times are in UTC."/>
      <PlatformAccountSettingsClient initialSessions={sessions.map(s=>({
        id:s.id, deviceType:s.deviceType ?? "WEB", deviceName:s.deviceName, ipAddress:s.ipAddress,
        authenticationLevel:s.authenticationLevel, lastActivityAt:s.lastActivityAt, expiresAt:s.expiresAt, current:s.isCurrent,
      }))}/>
    </PageContainer>;
  }
  async function allowed(permission: string) {
    const decision = await authorizePlatformPermission({actor:actor!,permission});
    return decision.allowed && decision.scope === "PLATFORM";
  }
  if (section === "backups") {
    const data = await listPlatformBackupCenter(actor);
    return <PageContainer className="space-y-5"><PageHeader title={config.title} description={config.description} /><BackupCenterWorkspace canEdit={await allowed("platform.configuration.manage")} schedules={data.schedules as never} records={data.records as never} runner={data.runner} infrastructureManifests={data.infrastructureManifests as never} /></PageContainer>;
  }
  if (section === "restore") {
    const [data, backups] = await Promise.all([listPlatformRestoreCenter(actor), listPlatformBackupCenter(actor)]);
    return <PageContainer className="space-y-5"><PageHeader title={config.title} description={config.description} /><RestorePlanWorkspace canEdit={await allowed("platform.configuration.manage")} requests={data.requests} backups={backups.records as never} note={data.note} /></PageContainer>;
  }
  if (section === "integrations") {
    const { integrations, checkedAt } = await getPlatformIntegrationStatus(actor);
    return <PageContainer className="space-y-5"><PageHeader title={config.title} description={config.description} /><p className="text-xs text-muted-foreground">Collected {new Date(checkedAt).toLocaleString()}</p><section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{integrations.map((item) => <Card key={item.key}><CardHeader className="flex-row items-start justify-between gap-3"><div><CardTitle>{item.name}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{item.category}</p></div><Badge variant={item.status === "CONNECTED" ? "success" : item.status === "CONFIGURED_UNVERIFIED" ? "warning" : "secondary"}>{item.status.replaceAll("_", " ")}</Badge></CardHeader><CardContent><p className="text-sm text-muted-foreground">{item.detail}</p></CardContent></Card>)}</section></PageContainer>;
  }
  if (section === "releases") {
    const data = await listPlatformReleaseRecords(actor);
    return <PageContainer className="space-y-5"><PageHeader title={config.title} description={config.description} /><PlatformReleaseWorkspace canEdit={await allowed("platform.mobile.manage_releases")} initialReleases={data.releases as never} /></PageContainer>;
  }
  if (section === "alerts") {
    const filter = (await searchParams).state;
    const state = filter === "OPEN" || filter === "ACKNOWLEDGED" || filter === "RESOLVED" ? filter : undefined;
    const [alerts, rules] = await Promise.all([listOperationalAlerts(actor, state), listPlatformSystemAlertRules(actor)]);
    return <PageContainer className="space-y-5"><PageHeader title={config.title} description={config.description} /><nav className="flex flex-wrap gap-2" aria-label="Alert state">
      {["","OPEN","ACKNOWLEDGED","RESOLVED"].map(key=><Link key={key} href={key ? "?state="+key : "/admin/system/alerts"}
        aria-current={(state ?? "") === key ? "page" : undefined} className="rounded-lg border px-3 py-2 text-sm capitalize aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground">{key.toLowerCase() || "All alerts"}</Link>)}
    </nav><Card><CardHeader><CardTitle>Latest alerts · up to 100</CardTitle></CardHeader><CardContent>{alerts.length ? <div className="space-y-3">{alerts.map((alert) => <div key={alert.id} className="rounded-lg border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{alert.title}</p><div className="flex gap-2"><Badge variant={alert.severity === "CRITICAL" ? "destructive" : alert.severity === "WARNING" ? "warning" : "secondary"}>{alert.severity}</Badge><Badge variant="outline">{alert.status}</Badge></div></div><p className="mt-2 text-sm text-muted-foreground">{alert.safeSummary}</p><p className="mt-2 text-xs text-muted-foreground">Last seen {alert.lastSeenAt.toLocaleString()}</p></div>)}</div> : <p className="text-sm text-muted-foreground">No alerts match this view.</p>}</CardContent></Card><details className="space-y-3"><summary className="cursor-pointer font-medium">Configure alert rules</summary><Card><CardHeader><CardTitle>Alert configuration</CardTitle><p className="text-sm text-muted-foreground">Thresholds and cooldowns are versioned in audit history. Rules remain disabled because a metric evaluator and delivery adapter are not connected.</p></CardHeader><CardContent><SystemAlertRulesWorkspace initialRules={rules as never} /></CardContent></Card></details><Link href="/admin/operations" className="text-sm text-primary hover:underline">Open operations center</Link></PageContainer>;
  }
  const [snapshot, security, factor, telemetry, applicationErrors] = await Promise.all([
    ["health", "servers", "database", "storage"].includes(section) ? getPlatformSystemSnapshot(actor, section === "storage") : Promise.resolve(null),
    section === "security" ? getPlatformSecuritySummary(actor) : Promise.resolve(null),
    section === "security" ? getTwoFactorStatus(actor.userId) : null,
    ["api","errors"].includes(section) ? getSystemTelemetry(actor) : null,
    section === "errors" ? listPlatformApplicationErrors(actor) : Promise.resolve(null),
  ]);
  const db = snapshot?.database;
  const storage = snapshot?.storage;

  const existingLinks: Record<string, string[]> = {
    jobs: ["/admin/automation/workers", "/admin/automation/monitoring", "/admin/automation"],
    features: ["/admin/schools?view=modules", "/admin/billing/plans"], schools: ["/admin/schools", "/admin/schools/overview"],
    maintenance: ["/admin/maintenance", "/admin/announcements"], alerts: ["/admin/operations", "/admin/support/incidents"],
    data: ["/admin/schools/reports", "/admin/finance/reports", "/admin/activity"], qa: ["/admin/qa", "/admin/readiness"],
    releases: ["/admin/mobile-apps/releases", "/admin/mobile-apps/build-queue"],
  };

  return <PageContainer className="space-y-5">
    <PageHeader title={config.title} description={config.description} />
    {snapshot && <p className="text-xs text-muted-foreground">Aggregates collected {new Date(snapshot.collectedAt).toLocaleString()}. Database and logical file metrics come from read-only SQL. Host CPU and RAM are not reported without a host collector.</p>}
    {(section === "health" || section === "database") && snapshot && <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="Database size" value={db ? <Bytes value={db.sizeBytes} /> : "Unavailable"} detail={db?.name ?? "Database connection unavailable"} />
      <Stat label="Active connections" value={db ? `${db.activeConnections} / ${db.maxConnections}` : "Unavailable"} detail={db ? `${db.waitingConnections} currently waiting` : "No metric received"} />
      <Stat label="Schools" value={snapshot.schools.total.toLocaleString()} detail={`${snapshot.schools.active} active · ${snapshot.schools.trial} trial`} />
      <Stat label="Branches" value={snapshot.schools.branches.toLocaleString()} detail="Non-archived branch records" />
      <Stat label="PostgreSQL migration ledger" value={snapshot.migrations.applied === null ? "Unavailable" : String(snapshot.migrations.applied)} detail={snapshot.migrations.applied === null ? "Ledger not available" : `Completed, non-rolled-back migrations · latest ${snapshot.migrations.lastMigration ?? "unknown"}`} />
      <Stat label="Oldest active transaction" value={db?.oldestTransactionSeconds === null || !db ? "Unavailable" : `${db.oldestTransactionSeconds}s`} detail="Idle transactions are excluded" />
    </section>}
      {section === "storage" && storage && !storage.authorized && (
        <p>Storage totals require company admin access.</p>
      )}
      {section === "storage" && storage?.authorized && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="School files"
              value={<Bytes value={storage.usedBytes} />}
              detail={storage.fileCount.toLocaleString() + " active or uploading files"}
            />
            <Stat
              label="Reserved"
              value={<Bytes value={storage.reservedBytes} />}
              detail={storage.schools.toLocaleString() + " schools monitored"}
            />
            <Stat
              label="Storage volume free"
              value={
                storage.volume ? <Bytes value={storage.volume.availableBytes} /> : "Unavailable"
              }
              detail={
                storage.volume
                  ? storage.volume.percent + "% used across the volume"
                  : "Check the storage mount"
              }
            />
            <Stat
              label="Schools to review"
              value={storage.reviewCount.toLocaleString()}
              detail={storage.mismatchCount + " with counter differences"}
            />
          </section>
          {storage.volume && storage.volume.percent >= 80 && (
            <p role="alert" className="rounded-lg border p-3 font-medium">
              {storage.volume.percent >= 95
                ? "Critical disk usage."
                : "Storage volume is filling up."}{" "}
              Check free space before selling more packs.
            </p>
          )}
          {storage.reviewCount > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Storage checks · {storage.reviewCount}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-muted-foreground text-sm">
                  Limits use file records and unexpired reservations. Check differences before
                  changing counters. Showing up to 50 schools.
                </p>
                {storage.review.map((row) => (
                  <div
                    key={row.schoolId}
                    className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm"
                  >
                    <span>{row.schoolName}</span>
                    <span>
                      {[row.issue, row.mismatch ? "Counter differs from current usage" : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Storage by file category</CardTitle>
              </CardHeader>
              <CardContent>
                {storage.categories.length ? (
                  <div className="space-y-3">
                    {storage.categories.map((row) => (
                      <div
                        className="flex items-center justify-between gap-3 border-b pb-2 text-sm"
                        key={row.category}
                      >
                        <span>{row.category.replaceAll("_", " ")}</span>
                        <span className="text-muted-foreground">
                          <Bytes value={row.usedBytes} /> · {row.fileCount.toLocaleString()} files
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    No active file metadata was found.
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Largest storage consumers</CardTitle>
              </CardHeader>
              <CardContent>
                {storage.largestSchools.length ? (
                  <div className="space-y-3">
                    {storage.largestSchools.map((row) => (
                      <div
                        className="flex items-center justify-between gap-3 border-b pb-2 text-sm"
                        key={row.schoolId}
                      >
                        <span>{row.schoolName}</span>
                        <span className="text-muted-foreground">
                          <Bytes value={row.usedBytes} /> · {row.fileCount.toLocaleString()} files
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    No active school file usage was found.
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Storage by subscription plan</CardTitle>
              </CardHeader>
              <CardContent>
                {storage.byPlan.length ? (
                  <div className="space-y-3">
                    {storage.byPlan.map((row) => (
                      <div
                        className="flex items-center justify-between gap-3 border-b pb-2 text-sm"
                        key={row.planCode}
                      >
                        <span>
                          {row.planCode} · {row.schools} schools
                        </span>
                        <span className="text-muted-foreground">
                          <Bytes value={row.usedBytes} /> used ·{" "}
                          {row.missing ? (
                            row.missing + " missing limits"
                          ) : row.allowanceBytes === null ? (
                            "Includes unlimited"
                          ) : (
                            <>
                              <Bytes value={row.allowanceBytes} /> allowance
                            </>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    Current plan usage is unavailable.
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Schools at 80% or higher · {storage.nearCount}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  Includes unexpired reservations. Showing up to 50 schools.
                </p>
                {storage.nearLimit.length ? (
                  storage.nearLimit.map((row) => (
                    <div key={row.schoolId} className="border-b pb-2">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span>{row.schoolName}</span>
                        <span>
                          <Bytes value={row.allocatedBytes} /> /{" "}
                          <Bytes value={row.allowanceBytes!} /> · {row.utilizationPercent}%
                        </span>
                      </div>
                      <p className="text-muted-foreground">{row.warning}</p>
                    </div>
                  ))
                ) : (
                  <p>No schools have reached the warning threshold.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    {section === "api" && telemetry && <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><Stat label="Requests (24h)" value={telemetry.apiMetrics.requests24h === null ? "Unavailable" : telemetry.apiMetrics.requests24h.toLocaleString()} detail={telemetry.apiMetrics.requests24h === null ? "No API telemetry collector has written records" : "Aggregated request buckets"} /><Stat label="Successful requests" value={telemetry.apiMetrics.successes24h === null ? "Unavailable" : telemetry.apiMetrics.successes24h.toLocaleString()} /><Stat label="Failed requests" value={telemetry.apiMetrics.failures24h === null ? "Unavailable" : telemetry.apiMetrics.failures24h.toLocaleString()} /><Stat label="Timeouts" value={telemetry.apiMetrics.timeouts24h === null ? "Unavailable" : telemetry.apiMetrics.timeouts24h.toLocaleString()} /><Stat label="Average response" value={telemetry.apiMetrics.averageMs === null ? "Unavailable" : `${telemetry.apiMetrics.averageMs} ms`} detail="Percentiles need request duration samples" /></section>}
    {section === "errors" && telemetry && <><section className="grid gap-3 sm:grid-cols-2"><Stat label="Open grouped errors" value={telemetry.errors.open === null ? "Unavailable" : telemetry.errors.open.toLocaleString()} detail={telemetry.errors.open === null ? "No records have been collected" : "Sanitized grouped application errors"} /><Stat label="Critical errors" value={telemetry.errors.critical === null ? "Unavailable" : telemetry.errors.critical.toLocaleString()} /></section>{applicationErrors && <PlatformApplicationErrorsWorkspace canEdit={await allowed("platform.incidents.manage")} initialErrors={applicationErrors} />}</>}
    {section === "servers" && <section className="grid gap-3 sm:grid-cols-2"><Stat label="Application process" value="Available" detail="Page and database health checks use the current server" /><Stat label="Host CPU" value="Unavailable" detail="Requires an authorized host metrics provider" /><Stat label="Host memory" value="Unavailable" detail="Requires an authorized host metrics provider" /><Stat label="Worker heartbeat" value="Unavailable" detail="Queue worker heartbeat collector is not connected" /></section>}
    {section === "security" && security && factor && <section className="rounded-xl bg-slate-950 p-5 text-white">
      <h2 className="text-lg font-semibold">Account protection</h2>
      <p className="my-2 text-sm text-slate-300">Your account · {factor.enabled ? "Two-factor authentication enabled" : "No enrolled second factor"}</p>
      <p className="text-sm text-amber-300">{Math.max(0,security.accounts.admins-security.accounts.enrolledMfa)} active admin accounts without MFA enrollment</p>
      <div className="mt-4 flex flex-wrap gap-4 text-sm underline underline-offset-4">
        <Link href="/admin/settings">My security settings</Link>
        <Link href="/admin/system/sessions">Review devices</Link>
        {await allowed("platform.roles.view") && <Link href="/platform/roles">Review roles</Link>}
      </div>
    </section>}
    {section === "security" && security && <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><Stat label="Active Admin accounts" value={security.accounts.admins.toLocaleString()} /><Stat label="Active Sales Partner accounts" value={security.accounts.partners.toLocaleString()} /><Stat label="Suspended platform accounts" value={security.accounts.suspended.toLocaleString()} /><Stat label="Admin MFA enrolled" value={`${security.accounts.enrolledMfa} / ${security.accounts.admins}`} /><Stat label="Active Admin sessions" value={security.sessions.activeAdminSessions.toLocaleString()} /><Stat label="Admin logins (24h)" value={security.sessions.recentAdminSessions.toLocaleString()} /></section>}
    {existingLinks[section] && <Card><CardHeader><CardTitle>Open the existing management workflow</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-x-5 gap-y-2 text-sm">{existingLinks[section].map((href) => <Link key={href} href={href} className="text-primary hover:underline">{href.split("?")[0].split("/").filter(Boolean).slice(-2).join(" / ")}</Link>)}</CardContent></Card>}
  </PageContainer>;
}
