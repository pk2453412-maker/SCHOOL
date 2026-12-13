"use client";

import { useState } from "react";
import { CheckCircle2, Clock, FileWarning, History, ShieldCheck, XCircle } from "lucide-react";
import type { CmsApprovalStatus, CmsMediaConsentStatus, CmsRevisionRecord } from "../types";

export function ContentStatus({ status }: { status: CmsApprovalStatus }) {
  const styles: Record<CmsApprovalStatus, string> = {
    DRAFT: "border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
    IN_REVIEW: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    CHANGES_REQUESTED: "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
    APPROVED: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    ARCHIVED: "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles[status]}`}
      aria-label={`Content workflow status: ${status}`}
    >
      {status === "APPROVED" ? <CheckCircle2 className="h-3 w-3" /> : null}
      {status === "IN_REVIEW" ? <Clock className="h-3 w-3" /> : null}
      {status === "CHANGES_REQUESTED" ? <FileWarning className="h-3 w-3" /> : null}
      <span>{status.replaceAll("_", " ")}</span>
    </span>
  );
}

export function ContentApprovalPanel({
  entryId,
  status,
  authorUserId,
  currentUserId,
  onSubmitReview,
  onDecide,
}: {
  entryId: string;
  status: CmsApprovalStatus;
  authorUserId?: string | null;
  currentUserId?: string;
  onSubmitReview?: (entryId: string) => Promise<void> | void;
  onDecide?: (entryId: string, decision: "APPROVED" | "CHANGES_REQUESTED", comment: string) => Promise<void> | void;
}) {
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const selfAuthored = Boolean(authorUserId && currentUserId && authorUserId === currentUserId);

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-sm">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <span>Approval &amp; Review Workflow</span>
        </div>
        <ContentStatus status={status} />
      </div>
      <p className="text-muted-foreground">
        Approving marks this revision eligible for a future website release. Live published pages do not change automatically upon edit or approval.
      </p>

      {status === "DRAFT" || status === "CHANGES_REQUESTED" ? (
        onSubmitReview ? (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onSubmitReview(entryId);
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            Submit Draft for Review
          </button>
        ) : null
      ) : null}

      {status === "IN_REVIEW" && onDecide ? (
        <div className="space-y-2 border-t border-border pt-3">
          {selfAuthored ? (
            <p className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              Separation-of-duties notice: another authorized reviewer should approve changes you authored unless overridden by school policy.
            </p>
          ) : null}
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
            placeholder="Reviewer notes or requested change guidance..."
            aria-label="Approval reviewer comment"
            className="w-full rounded-md border border-border bg-background p-2 text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onDecide(entryId, "APPROVED", comment);
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex h-8 items-center rounded-md bg-emerald-600 px-3 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              Approve for Release Pool
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onDecide(entryId, "CHANGES_REQUESTED", comment);
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex h-8 items-center rounded-md border border-rose-300 px-3 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              Request Changes
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ContentRevisionHistory({
  revisions,
  onRestoreToDraft,
}: {
  revisions: readonly CmsRevisionRecord[];
  onRestoreToDraft?: (revisionId: string) => Promise<void> | void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(revisions[0]?.id ?? null);
  const activeRevision = revisions.find((r) => r.id === selectedId) ?? revisions[0];

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="flex items-center gap-2 font-semibold text-sm">
        <History className="h-4 w-4 text-primary" />
        <span>Immutable Revision History ({revisions.length})</span>
      </div>
      {revisions.length === 0 ? (
        <p className="text-muted-foreground">No historical revisions recorded yet.</p>
      ) : (
        <div className="space-y-2">
          {revisions.map((rev) => (
            <div
              key={rev.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded border p-2.5 ${
                activeRevision?.id === rev.id ? "border-primary bg-primary/5" : "border-border"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">v{rev.version}</span>
                  <ContentStatus status={rev.status} />
                </div>
                <p className="mt-0.5 text-muted-foreground">
                  {rev.changeSummary ?? "Saved snapshot"} · {new Date(rev.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedId(rev.id)}
                  className="rounded border border-border px-2 py-1 hover:bg-muted"
                >
                  Inspect
                </button>
                {onRestoreToDraft ? (
                  <button
                    type="button"
                    onClick={() => onRestoreToDraft(rev.id)}
                    className="rounded border border-primary/40 px-2 py-1 text-primary hover:bg-primary/10"
                  >
                    Restore into New Draft
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          {activeRevision ? (
            <pre className="max-h-48 overflow-auto rounded border border-border bg-muted/40 p-2 text-[11px]">
              {JSON.stringify(activeRevision.snapshot, null, 2)}
            </pre>
          ) : null}
        </div>
      )}
    </div>
  );
}

export interface MediaConsentItem {
  id: string;
  fileAssetId: string;
  filename: string;
  approvalStatus: CmsMediaConsentStatus;
  publicationPurpose: string;
  consentReference?: string | null;
  approvedAt?: string | null;
}

export function MediaApprovalPanel({
  items,
  onUpdateConsent,
}: {
  items: readonly MediaConsentItem[];
  onUpdateConsent?: (
    fileAssetId: string,
    status: CmsMediaConsentStatus,
    purpose: string,
    reason?: string,
  ) => Promise<void> | void;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Publication Consent &amp; Media Approval ({items.length})</span>
      </div>
      <p className="text-muted-foreground">
        Student or community media is never published without verified consent. Withdrawing approval removes delivery eligibility cleanly.
      </p>
      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-3">
            <div>
              <p className="font-medium text-foreground">{item.filename}</p>
              <p className="text-muted-foreground">Purpose: {item.publicationPurpose}</p>
              {item.consentReference ? <p className="text-[11px] text-muted-foreground">Ref: {item.consentReference}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                  item.approvalStatus === "VERIFIED"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : item.approvalStatus === "REVOKED"
                      ? "border-rose-300 bg-rose-50 text-rose-800"
                      : "border-amber-300 bg-amber-50 text-amber-800"
                }`}
              >
                {item.approvalStatus}
              </span>
              {onUpdateConsent ? (
                <>
                  {item.approvalStatus !== "VERIFIED" ? (
                    <button
                      type="button"
                      onClick={() => onUpdateConsent(item.fileAssetId, "VERIFIED", item.publicationPurpose)}
                      className="rounded border border-emerald-400 px-2 py-1 text-emerald-700 hover:bg-emerald-50"
                    >
                      Approve
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateConsent(item.fileAssetId, "REVOKED", item.publicationPurpose, "Publication consent withdrawn")
                      }
                      className="inline-flex items-center gap-1 rounded border border-rose-400 px-2 py-1 text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="h-3 w-3" /> Withdraw
                    </button>
                  )}
                </>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
