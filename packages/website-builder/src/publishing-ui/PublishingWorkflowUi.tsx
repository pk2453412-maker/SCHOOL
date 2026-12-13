"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  GitCompareArrows,
  Globe,
  History,
  Rocket,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type {
  ReleaseComparisonDiff,
  ReleaseLifecycleStatus,
  ReleaseValidationReport,
} from "../publishing";
import { formatReleaseVersionLabel } from "../publishing";

export interface ReleaseHistoryRow {
  id: string;
  version: number;
  label?: string | null;
  changeSummary?: string | null;
  status: ReleaseLifecycleStatus | string;
  pageCount: number;
  createdBy?: string | null;
  approvedBy?: string | null;
  publishedBy?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  isActivePublished?: boolean;
}

export interface PublicationTimelineEvent {
  id: string;
  eventType: string;
  actorId?: string | null;
  reason?: string | null;
  createdAt: string;
}

export function WebsiteHealthCard({
  health,
}: {
  health: {
    releaseActivated: boolean;
    routingAvailable: boolean;
    httpsVerified: boolean;
    healthChecksOk: boolean;
    checkedAt?: string | null;
    activeReleaseLabel?: string | null;
    primaryHostname?: string | null;
  } | null;
}) {
  if (!health) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        No publication health snapshot recorded yet. Publish a validated release to run domain and route health verification.
      </div>
    );
  }

  const rows = [
    { label: "Release Activated", ok: health.releaseActivated },
    { label: "Public Routing Ready", ok: health.routingAvailable },
    { label: "HTTPS Available", ok: health.httpsVerified },
    { label: "Health Checks Passed", ok: health.healthChecksOk },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-slate-100">
          <Globe className="h-4 w-4 text-indigo-600" />
          <span>Publication Operational Status</span>
        </div>
        {health.activeReleaseLabel ? (
          <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            {health.activeReleaseLabel}
          </span>
        ) : null}
      </div>
      {health.primaryHostname ? (
        <p className="text-slate-500">Canonical Target: {health.primaryHostname}</p>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800"
          >
            <span>{row.label}</span>
            {row.ok ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-label="Verified" />
            ) : (
              <XCircle className="h-4 w-4 text-amber-600" aria-label="Pending or failed" />
            )}
          </div>
        ))}
      </div>
      {health.checkedAt ? (
        <p className="text-[11px] text-slate-500">Last verified: {new Date(health.checkedAt).toLocaleString()}</p>
      ) : null}
    </div>
  );
}

export function PrePublishChecklist({
  report,
  onRerunValidation,
  busy = false,
}: {
  report: ReleaseValidationReport | null;
  onRerunValidation?: () => void;
  busy?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="h-4 w-4 text-indigo-600" />
          <span>Pre-Publish Validation Checklist</span>
        </div>
        {onRerunValidation ? (
          <button
            type="button"
            disabled={busy}
            onClick={onRerunValidation}
            className="h-8 rounded-md border border-slate-300 px-3 font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {busy ? "Validating..." : "Run Pre-Publish Validation"}
          </button>
        ) : null}
      </div>

      {!report ? (
        <p className="text-slate-600 dark:text-slate-400">
          Validation has not been executed for the current draft changes yet. Run validation before submitting or publishing.
        </p>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
              <div className="text-slate-500">Total Checks</div>
              <div className="text-lg font-bold">{report.totalChecks}</div>
            </div>
            <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
              <div className="text-slate-500">Passed</div>
              <div className="text-lg font-bold text-emerald-600">{report.passedChecks}</div>
            </div>
            <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
              <div className="text-slate-500">Blocking Errors</div>
              <div className="text-lg font-bold text-rose-600">{report.blockingErrors.length}</div>
            </div>
            <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
              <div className="text-slate-500">Warnings</div>
              <div className="text-lg font-bold text-amber-600">{report.warnings.length}</div>
            </div>
          </div>

          <div className="space-y-2">
            {report.blockingErrors.map((err, idx) => (
              <div key={`${err.code}-${idx}`} className="rounded-lg border border-rose-300 bg-rose-50/70 p-2.5 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                <p className="font-semibold">[BLOCKING · {err.category}] {err.message}</p>
                <p className="mt-0.5 text-[11px]">Remediation: {err.remediation}</p>
              </div>
            ))}
            {report.warnings.map((warn, idx) => (
              <div key={`${warn.code}-${idx}`} className="rounded-lg border border-amber-300 bg-amber-50/70 p-2.5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="font-semibold">[WARNING · {warn.category}] {warn.message}</p>
                <p className="mt-0.5 text-[11px]">Suggested fix: {warn.remediation}</p>
              </div>
            ))}
            {report.blockingErrors.length === 0 && report.warnings.length === 0 ? (
              <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-2.5 text-emerald-900">
                All required pre-publish checks passed. Internal SEO score: {report.seoScore}/100.
              </p>
            ) : null}
          </div>
          <p className="text-[11px] text-slate-500">Last validated: {new Date(report.checkedAt).toLocaleString()}</p>
        </>
      )}
    </div>
  );
}

export function PublicationApprovalPanel({
  releaseId,
  status,
  submittedByUserId,
  currentUserId,
  onSubmitForReview,
  onDecide,
}: {
  releaseId: string;
  status: string;
  submittedByUserId?: string | null;
  currentUserId?: string;
  onSubmitForReview?: (releaseId: string) => void;
  onDecide?: (releaseId: string, decision: "APPROVED" | "CHANGES_REQUESTED", comment: string) => void;
}) {
  const [comment, setComment] = useState("");
  const selfSubmitted = Boolean(submittedByUserId && currentUserId && submittedByUserId === currentUserId);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Release Publication Approval</span>
        <span className="rounded border border-slate-300 px-2 py-0.5 font-mono text-[11px]">{status}</span>
      </div>
      <p className="text-slate-600 dark:text-slate-400">
        Approval is cryptographically bound to the candidate release validation hash. Subsequent draft modifications require renewed approval.
      </p>
      {status === "DRAFT" || status === "VALIDATION_FAILED" ? (
        onSubmitForReview ? (
          <button
            type="button"
            onClick={() => onSubmitForReview(releaseId)}
            className="h-8 rounded-md bg-indigo-600 px-3 font-medium text-white hover:bg-indigo-700"
          >
            Submit Release for Review
          </button>
        ) : null
      ) : null}
      {status === "PENDING_APPROVAL" && onDecide ? (
        <div className="space-y-2 border-t border-slate-200 pt-2 dark:border-slate-800">
          {selfSubmitted ? (
            <p className="rounded border border-amber-300 bg-amber-50 px-2 py-1.5 text-amber-800">
              Separation-of-duties notice: reviewers other than the submitter are enforced for final publication sign-off.
            </p>
          ) : null}
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
            placeholder="Approval note or change feedback..."
            className="w-full rounded border border-slate-300 p-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onDecide(releaseId, "APPROVED", comment)}
              className="h-8 rounded bg-emerald-600 px-3 font-medium text-white hover:bg-emerald-700"
            >
              Approve Candidate Release
            </button>
            <button
              type="button"
              onClick={() => onDecide(releaseId, "CHANGES_REQUESTED", comment)}
              className="h-8 rounded border border-rose-400 px-3 font-medium text-rose-700 hover:bg-rose-50"
            >
              Request Changes
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function PublishDialog({
  releaseLabel,
  canPublish,
  disabledReason,
  onConfirmPublish,
  busy = false,
}: {
  releaseLabel: string;
  canPublish: boolean;
  disabledReason?: string;
  onConfirmPublish: () => void;
  busy?: boolean;
}) {
  const [confirmed, setConfirmed] = useState(false);

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 text-xs dark:border-indigo-900 dark:bg-indigo-950/30 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-indigo-950 dark:text-indigo-100">
        <Rocket className="h-4 w-4 text-indigo-600" />
        <span>Activate Production Release ({releaseLabel})</span>
      </div>
      {!canPublish ? (
        <p className="text-amber-800 dark:text-amber-300">
          {disabledReason ?? "Complete pre-publish validation and approval before activating this release."}
        </p>
      ) : (
        <>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            <span>I confirm activating {releaseLabel} as the live public website release.</span>
          </label>
          <button
            type="button"
            disabled={!confirmed || busy}
            onClick={onConfirmPublish}
            className="h-9 rounded-md bg-indigo-600 px-4 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {busy ? "Publishing..." : `Publish ${releaseLabel}`}
          </button>
        </>
      )}
    </div>
  );
}

export function SchedulePublicationDialog({
  releaseId,
  onSchedule,
  busy = false,
}: {
  releaseId: string;
  onSchedule: (payload: { releaseId: string; scheduledForIso: string; timezone: string }) => void;
  busy?: boolean;
}) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("09:00");
  const [timezone, setTimezone] = useState("Asia/Kolkata");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!date || !time) return;
        const iso = new Date(`${date}T${time}:00`).toISOString();
        onSchedule({ releaseId, scheduledForIso: iso, timezone });
      }}
      className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-3"
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <CalendarClock className="h-4 w-4 text-indigo-600" />
        <span>Schedule Approved Publication</span>
      </div>
      <div className="grid gap-2 md:grid-cols-3">
        <input required type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 rounded border border-slate-300 px-2.5 dark:border-slate-700 dark:bg-slate-950" aria-label="Schedule date" />
        <input required type="time" value={time} onChange={(e) => setTime(e.target.value)} className="h-9 rounded border border-slate-300 px-2.5 dark:border-slate-700 dark:bg-slate-950" aria-label="Schedule time" />
        <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="h-9 rounded border border-slate-300 px-2.5 dark:border-slate-700 dark:bg-slate-950" aria-label="Timezone">
          <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
          <option value="UTC">UTC</option>
          <option value="Asia/Dubai">Asia/Dubai (GST)</option>
          <option value="Europe/London">Europe/London</option>
          <option value="America/New_York">America/New_York</option>
        </select>
      </div>
      <button type="submit" disabled={busy || !date} className="h-8 rounded border border-indigo-600 px-3 font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50">
        {busy ? "Scheduling..." : "Schedule Release"}
      </button>
    </form>
  );
}

export function RollbackDialog({
  targetRelease,
  onConfirmRollback,
  busy = false,
}: {
  targetRelease: { id: string; version: number; label?: string | null };
  onConfirmRollback: (releaseId: string, reason: string) => void;
  busy?: boolean;
}) {
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 text-xs dark:border-amber-900 dark:bg-amber-950/30 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-amber-950 dark:text-amber-100">
        <RotateCcw className="h-4 w-4 text-amber-700" />
        <span>Confirm Website Rollback to {formatReleaseVersionLabel(targetRelease.version)}</span>
      </div>
      <p>
        Rollback re-validates component schemas and media publication consent so revoked photos or unsafe content are never restored. Student and ERP records are completely unaffected.
      </p>
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason for rollback audit log..."
        className="h-9 w-full rounded border border-amber-400 bg-white px-3 dark:bg-slate-950"
      />
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
        <span>I understand only the public website snapshot changes.</span>
      </label>
      <button
        type="button"
        disabled={!confirmed || reason.trim().length < 3 || busy}
        onClick={() => onConfirmRollback(targetRelease.id, reason)}
        className="h-9 rounded bg-amber-600 px-4 font-medium text-white hover:bg-amber-700 disabled:opacity-50"
      >
        {busy ? "Rolling Back..." : `Activate Rollback (${formatReleaseVersionLabel(targetRelease.version)})`}
      </button>
    </div>
  );
}

export function ReleaseHistoryTable({
  releases,
  onPreview,
  onSelectCompare,
  onRequestRollback,
}: {
  releases: readonly ReleaseHistoryRow[];
  onPreview?: (releaseId: string) => void;
  onSelectCompare?: (releaseId: string) => void;
  onRequestRollback?: (release: ReleaseHistoryRow) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <History className="h-4 w-4 text-indigo-600" />
        <span>Immutable Release History ({releases.length})</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
              <th className="py-2 pr-3">Version</th>
              <th className="py-2 pr-3">Summary / Label</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Pages</th>
              <th className="py-2 pr-3">Published At</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {releases.map((rel) => (
              <tr key={rel.id} className="border-b border-slate-100 dark:border-slate-800/60">
                <td className="py-2 pr-3 font-mono font-semibold">
                  {formatReleaseVersionLabel(rel.version)}
                  {rel.isActivePublished ? (
                    <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-800">LIVE</span>
                  ) : null}
                </td>
                <td className="py-2 pr-3">{rel.label ?? rel.changeSummary ?? "Website release snapshot"}</td>
                <td className="py-2 pr-3">
                  <span className="rounded border border-slate-300 px-1.5 py-0.5 text-[11px] dark:border-slate-700">
                    {rel.status}
                  </span>
                </td>
                <td className="py-2 pr-3">{rel.pageCount}</td>
                <td className="py-2 pr-3 text-slate-500">
                  {rel.publishedAt ? new Date(rel.publishedAt).toLocaleString() : "—"}
                </td>
                <td className="py-2">
                  <div className="flex flex-wrap gap-1.5">
                    {onPreview ? (
                      <button type="button" onClick={() => onPreview(rel.id)} className="rounded border border-slate-300 px-2 py-0.5 hover:bg-slate-50 dark:border-slate-700">
                        Inspect
                      </button>
                    ) : null}
                    {onSelectCompare ? (
                      <button type="button" onClick={() => onSelectCompare(rel.id)} className="rounded border border-slate-300 px-2 py-0.5 hover:bg-slate-50 dark:border-slate-700">
                        Compare
                      </button>
                    ) : null}
                    {onRequestRollback && !rel.isActivePublished ? (
                      <button type="button" onClick={() => onRequestRollback(rel)} className="rounded border border-amber-400 px-2 py-0.5 text-amber-700 hover:bg-amber-50">
                        Rollback
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReleaseComparison({
  baseLabel,
  targetLabel,
  diff,
}: {
  baseLabel: string;
  targetLabel: string;
  diff: ReleaseComparisonDiff;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <GitCompareArrows className="h-4 w-4 text-indigo-600" />
        <span>Structured Configuration Comparison: {baseLabel} → {targetLabel}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <span className="rounded bg-slate-100 px-2 py-1 dark:bg-slate-800">Theme changed: {diff.themeChanged ? "Yes" : "No"}</span>
        <span className="rounded bg-slate-100 px-2 py-1 dark:bg-slate-800">Header changed: {diff.headerChanged ? "Yes" : "No"}</span>
        <span className="rounded bg-slate-100 px-2 py-1 dark:bg-slate-800">Footer changed: {diff.footerChanged ? "Yes" : "No"}</span>
        <span className="rounded bg-slate-100 px-2 py-1 dark:bg-slate-800">Navigation changed: {diff.navigationChanged ? "Yes" : "No"}</span>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <p className="font-semibold text-emerald-700">Added Pages ({diff.addedPages.length})</p>
          <p className="text-slate-600">{diff.addedPages.join(", ") || "None"}</p>
        </div>
        <div>
          <p className="font-semibold text-rose-700">Removed Pages ({diff.removedPages.length})</p>
          <p className="text-slate-600">{diff.removedPages.join(", ") || "None"}</p>
        </div>
        <div>
          <p className="font-semibold text-indigo-700">Media Delta (+{diff.mediaAdded.length} / -{diff.mediaRemoved.length})</p>
          <p className="text-slate-600">Updated media asset references across snapshots</p>
        </div>
      </div>
      {diff.changedPages.length > 0 ? (
        <div className="space-y-1.5 border-t border-slate-200 pt-2 dark:border-slate-800">
          <p className="font-semibold">Modified Pages ({diff.changedPages.length})</p>
          {diff.changedPages.map((p) => (
            <div key={p.slug} className="rounded border border-slate-200 p-2 dark:border-slate-800">
              <strong>{p.title}</strong> ({p.slug}) — +{p.addedSections.length} / -{p.removedSections.length} sections
              {p.reordered ? " · reordered" : ""}{p.seoChanged ? " · SEO updated" : ""}{p.cmsBindingsChanged ? " · CMS bindings changed" : ""}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ReleaseTimeline({ events }: { events: readonly PublicationTimelineEvent[] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-2">
      <h4 className="text-sm font-semibold">Publication Lifecycle Audit Timeline ({events.length})</h4>
      {events.length === 0 ? (
        <p className="text-slate-500">No publication events recorded yet.</p>
      ) : (
        events.map((ev) => (
          <div key={ev.id} className="border-l-2 border-indigo-600 pl-3 py-1">
            <p className="font-semibold">{ev.eventType}</p>
            {ev.reason ? <p className="text-slate-600 dark:text-slate-400">{ev.reason}</p> : null}
            <p className="text-[11px] text-slate-500">{new Date(ev.createdAt).toLocaleString()}</p>
          </div>
        ))
      )}
    </div>
  );
}

export function PublicationDashboard({
  websiteName,
  publicationStatus,
  activeRelease,
  candidateRelease,
  validationReport,
  health,
  events,
  onCreateSnapshot,
  onValidate,
  onPublish,
  onUnpublish,
}: {
  websiteName: string;
  publicationStatus: string;
  activeRelease: ReleaseHistoryRow | null;
  candidateRelease: ReleaseHistoryRow | null;
  validationReport: ReleaseValidationReport | null;
  health: Parameters<typeof WebsiteHealthCard>[0]["health"];
  events: readonly PublicationTimelineEvent[];
  onCreateSnapshot?: () => void;
  onValidate?: () => void;
  onPublish?: (releaseId: string) => void;
  onUnpublish?: (reason: string) => void;
}) {
  const [unpublishReason, setUnpublishReason] = useState("");
  const canPublish = Boolean(
    candidateRelease && validationReport?.valid && candidateRelease.status === "APPROVED",
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-slate-500">Website Publication Control Center</p>
          <h3 className="text-base font-bold">{websiteName}</h3>
          <p className="text-slate-600">
            Status: <strong>{publicationStatus}</strong> · Live Release:{" "}
            <strong>{activeRelease ? formatReleaseVersionLabel(activeRelease.version) : "None"}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onCreateSnapshot ? (
            <button type="button" onClick={onCreateSnapshot} className="h-9 rounded-md border border-slate-300 px-3 font-medium hover:bg-slate-50 dark:border-slate-700">
              Create Candidate Release
            </button>
          ) : null}
        </div>
      </div>

      <WebsiteHealthCard health={health} />
      <PrePublishChecklist report={validationReport} onRerunValidation={onValidate} />

      {candidateRelease && onPublish ? (
        <PublishDialog
          releaseLabel={formatReleaseVersionLabel(candidateRelease.version)}
          canPublish={canPublish}
          disabledReason={
            candidateRelease.status !== "APPROVED"
              ? `Candidate ${formatReleaseVersionLabel(candidateRelease.version)} requires APPROVED workflow state (current: ${candidateRelease.status}).`
              : "Run passing pre-publish validation before activating."
          }
          onConfirmPublish={() => onPublish(candidateRelease.id)}
        />
      ) : null}

      {publicationStatus === "PUBLISHED" && onUnpublish ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 text-xs space-y-2 dark:border-rose-900 dark:bg-rose-950/20">
          <div className="flex items-center gap-2 font-semibold text-rose-800 dark:text-rose-200">
            <AlertTriangle className="h-4 w-4" />
            <span>Controlled Unpublish (Preserves All Drafts &amp; Releases)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={unpublishReason}
              onChange={(e) => setUnpublishReason(e.target.value)}
              placeholder="Reason for temporarily taking public site offline..."
              className="h-8 flex-1 min-w-60 rounded border border-rose-300 bg-white px-2.5 dark:bg-slate-950"
            />
            <button
              type="button"
              disabled={unpublishReason.trim().length < 4}
              onClick={() => onUnpublish(unpublishReason)}
              className="h-8 rounded border border-rose-500 px-3 font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              Unpublish Website
            </button>
          </div>
        </div>
      ) : null}

      <ReleaseTimeline events={events} />
    </div>
  );
}
