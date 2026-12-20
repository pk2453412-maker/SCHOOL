"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Paperclip,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import { formatShortDate } from "../student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentPageHeader,
  StudentSearchInput,
  StudentSkeleton,
  StudentTabs,
  useStudentT,
} from "../StudentPrimitives";

type UploadedAttachment = {
  fileAssetId: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes?: number;
};

type AssignmentSubmission = {
  id: string;
  status: string;
  revisionNumber?: number;
  responseText?: string | null;
  submittedAt?: string | null;
  updatedAt?: string | null;
  attachments?: Array<{ fileAssetId?: string; id?: string; originalFilename?: string; fileName?: string }>;
  grade?: {
    obtainedMarks: unknown;
    maxMarksSnapshot: unknown;
    letterGrade: string | null;
  } | null;
  feedbacks: Array<{ id: string; feedbackText: string; createdAt: string }>;
};

type Assignment = {
  id: string;
  title: string;
  assignedAt?: string | null;
  dueAt?: string | null;
  maxMarks?: number | string | null;
  instructions: string;
  submissionMode: string;
  allowResubmission: boolean;
  allowLateSubmission?: boolean;
  subject?: { id?: string; name: string } | null;
  teacher?: { displayName?: string; name?: string } | null;
  submissions?: AssignmentSubmission[];
};

type AssignmentState =
  | "OVERDUE"
  | "DUE_TODAY"
  | "UPCOMING"
  | "DRAFT"
  | "SUBMITTED"
  | "REVIEWED"
  | "RETURNED";

type FilterTab =
  | "pending"
  | "due_today"
  | "overdue"
  | "draft"
  | "submitted"
  | "reviewed"
  | "returned"
  | "all";

function deriveState(item: Assignment, todayIso: string): AssignmentState {
  const latest = item.submissions?.[0];
  if (latest) {
    const st = latest.status.toUpperCase();
    if (st === "DRAFT") return "DRAFT";
    if (st === "RETURNED" || st === "RESUBMISSION_REQUIRED" || st === "RETURNED_FOR_CORRECTION") {
      return "RETURNED";
    }
    if (st === "GRADED" || st === "REVIEWED" || latest.grade) return "REVIEWED";
    if (st === "SUBMITTED" || st === "SUBMITTED_LATE" || st === "LATE_SUBMITTED") return "SUBMITTED";
  }
  if (item.dueAt) {
    const dueDate = item.dueAt.slice(0, 10);
    if (dueDate < todayIso) return "OVERDUE";
    if (dueDate === todayIso) return "DUE_TODAY";
  }
  return "UPCOMING";
}

export function StudentHomeworkView() {
  const { t, locale } = useStudentT();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>("pending");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"due" | "title">("due");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [draftTextById, setDraftTextById] = useState<Record<string, string>>({});
  const [attachmentsById, setAttachmentsById] = useState<Record<string, UploadedAttachment[]>>({});
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const todayIso = new Date().toISOString().slice(0, 10);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await portalApi.get<{ assignments: Assignment[] }>(
        "/api/v1/school/self-service/student/homework",
        { signal },
      );
      const list = Array.isArray(payload.assignments) ? payload.assignments : [];
      setAssignments(list);
      setDraftTextById((prev) => {
        const next = { ...prev };
        for (const a of list) {
          if (next[a.id] === undefined && a.submissions?.[0]?.responseText) {
            next[a.id] = a.submissions[0].responseText;
          }
        }
        return next;
      });
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load homework.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const subjects = useMemo(() => {
    const names = new Set<string>();
    for (const a of assignments) {
      if (a.subject?.name) names.add(a.subject.name);
    }
    return [...names].sort();
  }, [assignments]);

  const enriched = useMemo(
    () => assignments.map((item) => ({ item, state: deriveState(item, todayIso) })),
    [assignments, todayIso],
  );

  const counts = useMemo(
    () => ({
      pending: enriched.filter((e) =>
        ["OVERDUE", "DUE_TODAY", "UPCOMING", "DRAFT", "RETURNED"].includes(e.state),
      ).length,
      due_today: enriched.filter((e) => e.state === "DUE_TODAY").length,
      overdue: enriched.filter((e) => e.state === "OVERDUE").length,
      draft: enriched.filter((e) => e.state === "DRAFT").length,
      submitted: enriched.filter((e) => e.state === "SUBMITTED").length,
      reviewed: enriched.filter((e) => e.state === "REVIEWED").length,
      returned: enriched.filter((e) => e.state === "RETURNED").length,
      all: enriched.length,
    }),
    [enriched],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched
      .filter(({ state }) => {
        if (tab === "pending") {
          return ["OVERDUE", "DUE_TODAY", "UPCOMING", "DRAFT", "RETURNED"].includes(state);
        }
        if (tab === "due_today") return state === "DUE_TODAY";
        if (tab === "overdue") return state === "OVERDUE";
        if (tab === "draft") return state === "DRAFT";
        if (tab === "submitted") return state === "SUBMITTED";
        if (tab === "reviewed") return state === "REVIEWED";
        if (tab === "returned") return state === "RETURNED";
        return true;
      })
      .filter(({ item }) => subjectFilter === "ALL" || item.subject?.name === subjectFilter)
      .filter(({ item }) =>
        q
          ? `${item.title} ${item.subject?.name ?? ""} ${item.instructions}`
              .toLowerCase()
              .includes(q)
          : true,
      )
      .sort((a, b) => {
        if (sortBy === "title") return a.item.title.localeCompare(b.item.title);
        return (a.item.dueAt ?? "9999").localeCompare(b.item.dueAt ?? "9999");
      });
  }, [enriched, tab, subjectFilter, query, sortBy]);

  async function handleFileUpload(assignmentId: string, file: File) {
    const allowed = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
    if (!allowed.has(file.type)) {
      setError("Only JPEG, PNG, WebP images and PDF documents are supported.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError("Attachment must be 20 MB or smaller.");
      return;
    }
    setUploadingId(assignmentId);
    setError(null);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      const res = await fetch(
        `/api/v1/mobile/student/homework/${encodeURIComponent(assignmentId)}/upload`,
        { method: "POST", body: formData },
      );
      const json = (await res.json()) as {
        data?: { fileAssetId?: string; id?: string; fileName?: string; originalFilename?: string; mimeType?: string; sizeBytes?: number };
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "File upload failed.");
      }
      const assetId = json.data?.fileAssetId ?? json.data?.id;
      if (!assetId) throw new Error("Upload succeeded without a file asset identifier.");
      setAttachmentsById((prev) => ({
        ...prev,
        [assignmentId]: [
          ...(prev[assignmentId] ?? []),
          {
            fileAssetId: assetId,
            originalFilename: json.data?.originalFilename ?? json.data?.fileName ?? file.name,
            mimeType: json.data?.mimeType ?? file.type,
            sizeBytes: json.data?.sizeBytes ?? file.size,
          },
        ],
      }));
      setNotice(`Uploaded "${file.name}". Remember to save draft or submit.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not upload attachment.");
    } finally {
      setUploadingId(null);
      const input = fileInputRefs.current[assignmentId];
      if (input) input.value = "";
    }
  }

  async function sendSubmission(
    assignment: Assignment,
    action: "SAVE_DRAFT" | "SUBMIT" | "RESUBMIT",
  ) {
    const responseText = (draftTextById[assignment.id] ?? "").trim();
    const attached = attachmentsById[assignment.id] ?? [];
    if (action !== "SAVE_DRAFT" && !responseText && attached.length === 0) {
      setError("Add a written response or attach a file before submitting.");
      return;
    }
    setBusyId(assignment.id);
    setError(null);
    setNotice(null);
    try {
      await portalApi.post(
        `/api/v1/school/lms/assignments/${encodeURIComponent(assignment.id)}/submit`,
        {
          submissionIdempotencyKey: crypto.randomUUID(),
          action,
          responseText,
          attachmentAssetIds: attached.map((a) => a.fileAssetId),
        },
      );
      setNotice(
        action === "SAVE_DRAFT"
          ? "Draft saved to server (not yet submitted)."
          : action === "RESUBMIT"
            ? "Updated work resubmitted and confirmed."
            : "Assignment submitted and confirmed by school server.",
      );
      if (action !== "SAVE_DRAFT") {
        setAttachmentsById((prev) => ({ ...prev, [assignment.id]: [] }));
      }
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save assignment.");
    } finally {
      setBusyId(null);
    }
  }

  const badgeFor = (state: AssignmentState) => {
    if (state === "OVERDUE") return <StatusIndicator label={t("Overdue")} tone="error" />;
    if (state === "DUE_TODAY") return <StatusIndicator label={t("Due today")} tone="warning" />;
    if (state === "DRAFT") return <StatusIndicator label="Draft" tone="neutral" />;
    if (state === "RETURNED") return <StatusIndicator label={t("Returned")} tone="warning" />;
    if (state === "SUBMITTED") return <StatusIndicator label={t("Submitted")} tone="accent" />;
    if (state === "REVIEWED") return <StatusIndicator label={t("Reviewed")} tone="success" />;
    return <StatusIndicator label={t("Upcoming")} tone="neutral" />;
  };

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("Homework & Assignments")}
        subtitle="Track tasks, save drafts, attach files or photos, submit work, and view teacher feedback."
        action={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {subjects.length > 0 ? (
              <select
                aria-label="Filter by subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.currentTarget.value)}
                className="h-9 rounded-md border border-input bg-card px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <option value="ALL">All subjects</option>
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            ) : null}
            <select
              aria-label="Sort homework"
              value={sortBy}
              onChange={(e) => setSortBy(e.currentTarget.value as "due" | "title")}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <option value="due">Due soonest</option>
              <option value="title">Title A–Z</option>
            </select>
            <StudentSearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search homework..."
              label="Search homework"
              className="w-full sm:w-48"
            />
          </div>
        }
      />

      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-[var(--success)]/30 bg-[var(--success)]/10 px-3.5 py-2.5 text-sm text-foreground"
        >
          <CheckCircle2 className="size-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <StudentTabs
        label="Homework status filter"
        value={tab}
        onChange={setTab}
        items={[
          { value: "pending", label: t("Pending"), count: counts.pending },
          { value: "due_today", label: t("Due today"), count: counts.due_today },
          { value: "overdue", label: t("Overdue"), count: counts.overdue },
          { value: "draft", label: "Drafts", count: counts.draft },
          { value: "submitted", label: t("Submitted"), count: counts.submitted },
          { value: "returned", label: t("Returned"), count: counts.returned },
          { value: "reviewed", label: t("Reviewed"), count: counts.reviewed },
          { value: "all", label: "All", count: counts.all },
        ]}
      />

      <div data-slot="surface" className="min-w-0 rounded-[10px] border border-border bg-card">
        {loading ? (
          <div className="p-5">
            <StudentSkeleton rows={5} />
          </div>
        ) : error ? (
          <div className="p-5">
            <StudentErrorState message={error} onRetry={() => void load()} />
          </div>
        ) : visible.length === 0 ? (
          <div className="p-5">
            <StudentEmptyState
              title={tab === "pending" ? t("No pending homework") : "No assignments in this view"}
              description="Published assignments for your enrolled classes appear here."
            />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {visible.map(({ item, state }) => {
              const latest = item.submissions?.[0];
              const isExpanded = expandedId === item.id;
              const isDraft = state === "DRAFT";
              const isSubmitted = state === "SUBMITTED" || state === "REVIEWED";
              const canEdit =
                item.submissionMode !== "OFFLINE_ONLY" &&
                (!latest || isDraft || item.allowResubmission || state === "RETURNED");
              const attachedList = attachmentsById[item.id] ?? [];

              return (
                <li key={item.id} className="px-4 py-3.5 sm:px-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      aria-expanded={isExpanded}
                      className="min-w-0 flex-1 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <p className="truncate text-sm font-semibold text-foreground">{item.title}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {[
                          item.subject?.name ?? "General",
                          item.teacher?.displayName ?? item.teacher?.name,
                          item.dueAt ? `Due ${formatShortDate(item.dueAt, locale)}` : "No due date",
                          item.maxMarks != null && Number(item.maxMarks) > 0
                            ? `${String(item.maxMarks)} marks`
                            : null,
                          latest?.grade?.obtainedMarks != null
                            ? `Score: ${String(latest.grade.obtainedMarks)}/${String(latest.grade.maxMarksSnapshot)}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </button>
                    <div className="flex shrink-0 items-center gap-2">
                      {badgeFor(state)}
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        aria-label={isExpanded ? "Collapse assignment" : "Expand assignment"}
                        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {isExpanded ? (
                          <ChevronUp className="size-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="size-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded ? (
                    <div className="mt-3 space-y-4 border-t border-border pt-3 text-sm">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase">
                          Instructions
                        </p>
                        <p className="whitespace-pre-line text-foreground/90">{item.instructions}</p>
                      </div>

                      {latest?.feedbacks && latest.feedbacks.length > 0 ? (
                        <div className="rounded-md border border-[var(--success)]/25 bg-[var(--success)]/5 p-3 text-xs">
                          <p className="font-semibold text-foreground">Published teacher feedback</p>
                          <ul className="mt-1 space-y-1 text-foreground/85">
                            {latest.feedbacks.map((fb) => (
                              <li key={fb.id}>
                                <span>{fb.feedbackText}</span>
                                <span className="ml-2 text-[11px] text-muted-foreground">
                                  ({formatShortDate(fb.createdAt, locale)})
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {item.submissions && item.submissions.length > 0 ? (
                        <div className="space-y-1.5 rounded-md border border-border bg-[var(--student-surface-subtle)] p-3 text-xs">
                          <p className="font-semibold text-foreground">Submission history</p>
                          <ul className="divide-y divide-border">
                            {item.submissions.map((sub, idx) => (
                              <li key={sub.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0">
                                <span className="text-foreground/90">
                                  {sub.status.replaceAll("_", " ")}
                                  {sub.revisionNumber ? ` · Rev ${sub.revisionNumber}` : ` · #${item.submissions!.length - idx}`}
                                </span>
                                <span className="tabular-nums text-muted-foreground">
                                  {sub.submittedAt
                                    ? formatShortDate(sub.submittedAt, locale)
                                    : sub.updatedAt
                                      ? `Saved ${formatShortDate(sub.updatedAt, locale)}`
                                      : ""}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {canEdit ? (
                        <div className="space-y-3">
                          <label className="grid gap-1 text-xs">
                            <span className="font-medium text-foreground">
                              Your response {isDraft ? "(draft saved)" : ""}
                            </span>
                            <textarea
                              rows={4}
                              value={draftTextById[item.id] ?? ""}
                              onChange={(e) =>
                                setDraftTextById((prev) => ({
                                  ...prev,
                                  [item.id]: e.currentTarget.value,
                                }))
                              }
                              placeholder="Write your answer or submission note..."
                              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            />
                          </label>

                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                ref={(el) => {
                                  fileInputRefs.current[item.id] = el;
                                }}
                                type="file"
                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                className="sr-only"
                                id={`hw-file-${item.id}`}
                                onChange={(e) => {
                                  const f = e.currentTarget.files?.[0];
                                  if (f) void handleFileUpload(item.id, f);
                                }}
                              />
                              <label
                                htmlFor={`hw-file-${item.id}`}
                                className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                              >
                                <Upload className="size-3.5" aria-hidden="true" />
                                {uploadingId === item.id ? "Uploading…" : "Attach file or photo"}
                              </label>
                              <span className="text-[11px] text-muted-foreground">
                                JPEG, PNG, WebP, or PDF up to 20 MB
                              </span>
                            </div>

                            {attachedList.length > 0 ? (
                              <ul className="space-y-1">
                                {attachedList.map((att) => (
                                  <li
                                    key={att.fileAssetId}
                                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
                                  >
                                    <span className="inline-flex min-w-0 items-center gap-1.5">
                                      <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                                      <span className="truncate">{att.originalFilename}</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setAttachmentsById((prev) => ({
                                          ...prev,
                                          [item.id]: (prev[item.id] ?? []).filter(
                                            (a) => a.fileAssetId !== att.fileAssetId,
                                          ),
                                        }))
                                      }
                                      aria-label={`Remove ${att.originalFilename}`}
                                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-[var(--destructive)]"
                                    >
                                      <Trash2 className="size-3.5" aria-hidden="true" />
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busyId === item.id || uploadingId === item.id}
                              onClick={() => void sendSubmission(item, "SAVE_DRAFT")}
                            >
                              <Save className="mr-1.5 size-3.5" aria-hidden="true" />
                              Save draft
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={busyId === item.id || uploadingId === item.id}
                              onClick={() =>
                                void sendSubmission(
                                  item,
                                  isSubmitted || state === "RETURNED" ? "RESUBMIT" : "SUBMIT",
                                )
                              }
                            >
                              {busyId === item.id
                                ? "Submitting…"
                                : isSubmitted || state === "RETURNED"
                                  ? "Resubmit assignment"
                                  : "Submit assignment"}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {latest
                            ? "Submission recorded. Resubmission is locked for this assignment."
                            : "This assignment is collected offline in class."}
                        </p>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
