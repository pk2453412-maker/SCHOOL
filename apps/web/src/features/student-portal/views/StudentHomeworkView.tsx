"use client";

import {
  studentDueLabel,
  studentAssignmentList,
  studentWorkFilters,
  studentResponseError,
  studentDeadlineClosed,
  type StudentWorkFilter,
  studentSchoolDate,
  studentSubmissionAction,
  type StudentWorkState as AssignmentState,
} from "@arclivo/portal-core";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  FileText,
  SlidersHorizontal,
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
  textResponse?: string | null;
  externalRefUrl?: string | null;
  submittedAt?: string | null;
  updatedAt?: string | null;
  attachments?: Array<{
    fileAssetId?: string;
    id?: string;
    originalFilename?: string;
    fileName?: string;
  }>;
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
  schoolTimezone?: string;
  canSubmit: boolean;
  allowResubmission: boolean;
  allowLateSubmission?: boolean;
  gracePeriodMinutes?: number;
  attachments?: Array<{ id: string; label: string; fileAssetId: string }>;
  subject?: { id?: string; name: string } | null;
  teacher?: { displayName?: string; name?: string } | null;
  submissions?: AssignmentSubmission[];
};

export function StudentHomeworkView() {
  const { t, locale } = useStudentT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<StudentWorkFilter>("pending");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"due" | "title">("due");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [linkById, setLinkById] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<{ id: string; message: string } | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [draftTextById, setDraftTextById] = useState<Record<string, string>>({});
  const [attachmentsById, setAttachmentsById] = useState<Record<string, UploadedAttachment[]>>({});
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const todayIso = studentSchoolDate(new Date(now), assignments[0]?.schoolTimezone);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await portalApi.get<{ assignments: Assignment[] }>(
        "/api/v1/school/self-service/student/homework?includeResponse=1",
        { signal },
      );
      const list = Array.isArray(payload.assignments) ? payload.assignments : [];
      setAssignments(list);
      setLinkById((prev) => {
        const next = { ...prev };
        for (const item of list) next[item.id] ??= item.submissions?.[0]?.externalRefUrl ?? "";
        return next;
      });
      setAttachmentsById((prev) => {
        const next = { ...prev };
        for (const item of list) {
          next[item.id] ??= (item.submissions?.[0]?.attachments ?? []).flatMap((file, index) =>
            file.fileAssetId
              ? [
                  {
                    fileAssetId: file.fileAssetId,
                    originalFilename: file.originalFilename ?? `Attachment ${index + 1}`,
                    mimeType: "application/octet-stream",
                  },
                ]
              : [],
          );
        }
        return next;
      });
      setDraftTextById((prev) => {
        const next = { ...prev };
        for (const a of list) {
          if (next[a.id] === undefined && a.submissions?.[0]?.textResponse) {
            next[a.id] = a.submissions[0].textResponse;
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

  const revealedHash = useRef("");
  useEffect(() => {
    const reveal = () => {
      const item = assignments.find((a) => window.location.hash === "#assignment-" + a.id);
      if (!item) return;
      revealedHash.current = window.location.hash;
      setTab("all");
      setQuery("");
      setSubjectFilter("ALL");
      setExpandedId(item.id);
      requestAnimationFrame(() =>
        document.getElementById("assignment-" + item.id)?.scrollIntoView({ block: "start" }),
      );
    };
    if (window.location.hash && window.location.hash !== revealedHash.current && assignments.length)
      reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [assignments]);

  const subjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const { subject } of assignments)
      if (subject?.name) map.set(subject.id || subject.name, subject.name);
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [assignments]);
  const { visible, counts } = useMemo(
    () =>
      studentAssignmentList(assignments, {
        todayIso,
        tab,
        query,
        subject: subjectFilter,
        sortBy,
      }),
    [assignments, todayIso, tab, query, subjectFilter, sortBy],
  );

  async function handleFileUpload(assignmentId: string, file: File) {
    if (busyId || uploadingId) return;
    const fail = (message: string) => setActionError({ id: assignmentId, message });
    if ((attachmentsById[assignmentId]?.length ?? 0) >= 10)
      return fail(t("Attach up to 10 files."));
    setConfirmId(null);
    const allowed = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
    if (!allowed.has(file.type)) {
      fail("Only JPEG, PNG, WebP images and PDF documents are supported.");
      return;
    }
    if (!file.size || file.size > 20 * 1024 * 1024) {
      fail("Choose a non-empty file up to 20 MB.");
      return;
    }
    setUploadingId(assignmentId);
    setActionError(null);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      const res = await fetch(
        `/api/v1/mobile/student/homework/${encodeURIComponent(assignmentId)}/upload`,
        { method: "POST", body: formData },
      );
      const json = (await res.json()) as {
        data?: {
          fileAssetId?: string;
          id?: string;
          fileName?: string;
          originalFilename?: string;
          mimeType?: string;
          sizeBytes?: number;
        };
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
      fail(cause instanceof Error ? cause.message : "Could not upload attachment.");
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
    if (busyId || uploadingId) return;
    const externalRefUrl = linkById[assignment.id]?.trim() || null;
    const message = studentDeadlineClosed(assignment)
      ? "Submission deadline passed"
      : studentResponseError({
          responseText,
          externalRefUrl: externalRefUrl ?? "",
          attachmentCount: attached.length,
          draft: action === "SAVE_DRAFT",
        });
    setNotice(null);
    setActionError(message ? { id: assignment.id, message: t(message) } : null);
    if (message) return;
    if (action !== "SAVE_DRAFT" && confirmId !== assignment.id) {
      setConfirmId(assignment.id);
      return;
    }
    setConfirmId(null);
    setBusyId(assignment.id);
    try {
      await portalApi.post(
        `/api/v1/school/lms/assignments/${encodeURIComponent(assignment.id)}/submit`,
        {
          submissionIdempotencyKey: crypto.randomUUID(),
          action,
          responseText,
          externalRefUrl,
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
        setTab("submitted");
        setExpandedId(assignment.id);
      }
      await load();
    } catch (cause) {
      setActionError({
        id: assignment.id,
        message: cause instanceof Error ? cause.message : "Could not save assignment.",
      });
    } finally {
      setBusyId(null);
    }
  }

  const badgeFor = (state: AssignmentState) => {
    if (state === "OVERDUE") return <StatusIndicator label={t("Overdue")} tone="error" />;
    if (state === "DUE_TODAY") return <StatusIndicator label={t("Due today")} tone="warning" />;
    if (state === "EXCUSED") return <StatusIndicator label={t("Excused")} tone="neutral" />;
    if (state === "DRAFT") return <StatusIndicator label={t("Draft")} tone="neutral" />;
    if (state === "RETURNED") return <StatusIndicator label={t("Returned")} tone="warning" />;
    if (state === "SUBMITTED") return <StatusIndicator label={t("Submitted")} tone="accent" />;
    if (state === "REVIEWED") return <StatusIndicator label={t("Reviewed")} tone="success" />;
    return <StatusIndicator label={t("Upcoming")} tone="neutral" />;
  };

  return (
    <div className="student-assignments space-y-3 sm:space-y-5">
      <div className="flex items-center justify-between sm:hidden">
        <h1 className="text-2xl font-bold tracking-tight">{t("Assignments")}</h1>
        <button
          type="button"
          className="border-border bg-card text-primary flex min-h-10 items-center gap-2 rounded-md border px-3 text-sm font-semibold"
          aria-expanded={filtersOpen}
          aria-controls="student-work-controls"
          onClick={() => setFiltersOpen((v) => !v)}
        >
          <SlidersHorizontal size={16} />
          {t("Filter tasks")}
        </button>
      </div>
      <div
        id="student-work-controls"
        className={`max-sm:[&_h1]:hidden ${filtersOpen ? "" : "hidden sm:block"}`}
      >
        <StudentPageHeader
          title={t("Assignments")}
          action={
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
              <select
                className="border-input bg-card h-9 max-w-full min-w-0 rounded-md border px-2 text-sm sm:hidden"
                aria-label={t("Filter tasks")}
                value={tab}
                onChange={(e) => {
                  setConfirmId(null);
                  setTab(e.currentTarget.value as StudentWorkFilter);
                }}
              >
                {studentWorkFilters.map(([value, label]) => (
                  <option key={value} value={value}>
                    {t(label)} ({counts[value]})
                  </option>
                ))}
              </select>
              {subjects.length > 0 ? (
                <select
                  aria-label="Filter by subject"
                  style={{ maxWidth: "100%" }}
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.currentTarget.value)}
                  className="border-input bg-card text-foreground focus-visible:ring-ring h-9 rounded-md border px-2.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
                >
                  <option value="ALL">{t("All subjects")}</option>
                  {subjects.map(([key, sub]) => (
                    <option key={key} value={key}>
                      {sub}
                    </option>
                  ))}
                </select>
              ) : null}
              <select
                aria-label="Sort homework"
                style={{ maxWidth: "100%" }}
                value={sortBy}
                onChange={(e) => setSortBy(e.currentTarget.value as "due" | "title")}
                className="border-input bg-card text-foreground focus-visible:ring-ring h-9 min-w-0 rounded-md border px-2.5 text-sm focus-visible:ring-2 focus-visible:outline-none max-sm:col-span-2"
              >
                <option value="due">{t("Due soonest")}</option>
                <option value="title">{t("Title A–Z")}</option>
              </select>
              <StudentSearchInput
                value={query}
                onChange={setQuery}
                placeholder={t("Search homework...")}
                label="Search homework"
                className="col-span-2 row-start-1 w-full sm:w-56"
              />
            </div>
          }
        />
      </div>
      {!filtersOpen && (query || subjectFilter !== "ALL" || sortBy !== "due") && (
        <div className="flex items-center justify-between gap-2 text-xs sm:hidden">
          <span className="truncate">
            {[
              query,
              subjects.find(([key]) => key === subjectFilter)?.[1],
              sortBy === "title" && t("Title A–Z"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <button
            type="button"
            className="text-primary min-h-9 shrink-0 underline"
            onClick={() => {
              setQuery("");
              setSubjectFilter("ALL");
              setSortBy("due");
            }}
          >
            {t("Clear filters")}
          </button>
        </div>
      )}
      {notice ? (
        <div
          role="status"
          className="text-foreground flex items-center gap-2 rounded-md border border-[var(--success)]/30 bg-[var(--success)]/10 px-3.5 py-2.5 text-sm"
        >
          <CheckCircle2 className="size-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <StudentTabs
        label="Homework status filter"
        value={tab}
        onChange={(value) => {
          setConfirmId(null);
          setTab(value);
        }}
        items={studentWorkFilters.map(([value, label]) => ({
          value,
          label: t(label),
          count: counts[value],
        }))}
      />

      <div className="sm:border-border sm:bg-card min-w-0 sm:rounded-[10px] sm:border">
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
              title={
                tab === "pending" && !query && subjectFilter === "ALL"
                  ? t("No pending homework")
                  : t("No assignments in this view")
              }
              description="Published assignments for your enrolled classes appear here."
            />
          </div>
        ) : (
          <ul className="sm:divide-border space-y-3 sm:space-y-0 sm:divide-y">
            {visible.map(({ item, state, urgency }) => {
              const latest = item.submissions?.[0];
              const isExpanded = expandedId === item.id;
              const isDraft = state === "DRAFT";
              const closed = studentDeadlineClosed(item, now);
              const submitAction =
                item.canSubmit && !closed
                  ? studentSubmissionAction(state, item.submissionMode, item.allowResubmission)
                  : null;
              const attachedList = attachmentsById[item.id] ?? [];

              return (
                <li
                  key={item.id}
                  id={"assignment-" + item.id}
                  className="border-border bg-card scroll-mt-20 rounded-[10px] border px-4 py-3.5 sm:rounded-none sm:border-x-0 sm:border-t-0 sm:px-5 sm:last:border-b-0"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmId(null);
                        setExpandedId(isExpanded ? null : item.id);
                      }}
                      aria-expanded={isExpanded}
                      className="focus-visible:ring-ring min-w-0 flex-1 rounded-sm text-left focus-visible:ring-2 focus-visible:outline-none"
                    >
                      <span className="text-foreground flex items-start gap-2 text-base font-semibold [overflow-wrap:anywhere] sm:text-sm">
                        <FileText aria-hidden className="mt-0.5 size-5 shrink-0 sm:hidden" />
                        {item.title}
                      </span>
                      <span className="text-muted-foreground mt-1 block text-xs [overflow-wrap:anywhere]">
                        {[
                          item.subject?.name ?? "General",
                          item.teacher?.displayName ?? item.teacher?.name,
                          item.dueAt
                            ? `${t("Due date")} · ${studentDueLabel(item.dueAt, item.schoolTimezone, locale)}`
                            : t("No due date"),
                          item.maxMarks != null && Number(item.maxMarks) > 0
                            ? `${String(item.maxMarks)} marks`
                            : null,
                          latest?.grade?.obtainedMarks != null
                            ? `Score: ${String(latest.grade.obtainedMarks)}/${String(latest.grade.maxMarksSnapshot)}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </button>
                    <div className="flex shrink-0 flex-col items-start gap-3 sm:flex-row sm:items-center">
                      <div className="flex flex-wrap items-center gap-1">
                        {badgeFor(state)}
                        {(isDraft || state === "RETURNED") &&
                          urgency &&
                          urgency !== "upcoming" &&
                          badgeFor(urgency === "overdue" ? "OVERDUE" : "DUE_TODAY")}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmId(null);
                          setExpandedId(isExpanded ? null : item.id);
                        }}
                        aria-expanded={isExpanded}
                        className={`border-border sm:hover:bg-muted inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border text-sm font-semibold sm:size-9 sm:min-h-9 sm:border-none ${!isExpanded && isDraft && submitAction ? "max-sm:bg-primary max-sm:text-primary-foreground" : ""}`}
                      >
                        <span className="sm:sr-only">
                          {t(
                            isExpanded
                              ? "Hide details"
                              : isDraft && submitAction
                                ? "Continue draft"
                                : "View details",
                          )}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="size-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="size-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded ? (
                    <div className="border-border mt-3 space-y-4 border-t pt-3 text-sm">
                      <div className="space-y-1">
                        <p className="text-muted-foreground text-xs font-semibold uppercase">
                          Instructions
                        </p>
                        <p className="text-foreground/90 whitespace-pre-line">
                          {item.instructions}
                        </p>
                      </div>

                      {item.attachments?.map((file) => (
                        <a
                          key={file.id}
                          className="text-primary flex items-center gap-2 underline"
                          href={`/api/v1/school/self-service/student/homework/attachments/${encodeURIComponent(file.fileAssetId)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Paperclip size={15} />
                          {file.label}
                        </a>
                      ))}
                      {latest?.feedbacks && latest.feedbacks.length > 0 ? (
                        <div className="rounded-md border border-[var(--success)]/25 bg-[var(--success)]/5 p-3 text-xs">
                          <p className="text-foreground font-semibold">
                            Published teacher feedback
                          </p>
                          <ul className="text-foreground/85 mt-1 space-y-1">
                            {latest.feedbacks.map((fb) => (
                              <li key={fb.id}>
                                <span>{fb.feedbackText}</span>
                                <span className="text-muted-foreground ml-2 text-[11px]">
                                  ({formatShortDate(fb.createdAt, locale)})
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {item.submissions && item.submissions.length > 0 ? (
                        <div className="border-border space-y-1.5 rounded-md border bg-[var(--student-surface-subtle)] p-3 text-xs">
                          <p className="text-foreground font-semibold">{t("Submission history")}</p>
                          <ul className="divide-border divide-y">
                            {item.submissions.map((sub, idx) => (
                              <li
                                key={sub.id}
                                className="flex flex-wrap items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0"
                              >
                                <span className="text-foreground/90">
                                  {sub.status.replaceAll("_", " ")}
                                  {sub.revisionNumber
                                    ? ` · Rev ${sub.revisionNumber}`
                                    : ` · #${item.submissions!.length - idx}`}
                                </span>
                                <span className="text-muted-foreground tabular-nums">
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

                      {submitAction ? (
                        <fieldset
                          disabled={Boolean(busyId || uploadingId)}
                          className="min-w-0 space-y-3"
                          onChangeCapture={() => {
                            setConfirmId(null);
                            setActionError(null);
                            setNotice(null);
                          }}
                        >
                          <label className="grid gap-1 text-xs">
                            <span className="text-foreground font-medium">
                              {t("Your response")}
                            </span>
                            <textarea
                              rows={4}
                              value={draftTextById[item.id] ?? ""}
                              maxLength={30000}
                              onChange={(e) => {
                                const text = e.currentTarget.value;
                                setDraftTextById((prev) => ({ ...prev, [item.id]: text }));
                              }}
                              placeholder="Write your answer or submission note..."
                              className="border-input bg-background text-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
                            />
                          </label>

                          <label className="grid gap-1 text-xs font-medium">
                            {t("Reference link")}
                            <input
                              type="url"
                              maxLength={500}
                              placeholder="https://…"
                              className="border-input bg-background h-10 rounded-md border px-3 text-sm"
                              value={linkById[item.id] ?? ""}
                              onChange={(e) => {
                                const link = e.currentTarget.value;
                                setLinkById((prev) => ({ ...prev, [item.id]: link }));
                              }}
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
                                  e.currentTarget.value = "";
                                  if (f) void handleFileUpload(item.id, f);
                                }}
                              />
                              <label
                                htmlFor={`hw-file-${item.id}`}
                                className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium"
                              >
                                <Upload className="size-3.5" aria-hidden="true" />
                                {uploadingId === item.id ? "Uploading…" : "Attach file or photo"}
                              </label>
                              <span className="text-muted-foreground text-[11px]">
                                JPEG, PNG, WebP, or PDF up to 20 MB
                              </span>
                            </div>

                            {attachedList.length > 0 ? (
                              <ul className="space-y-1">
                                {attachedList.map((att) => (
                                  <li
                                    key={att.fileAssetId}
                                    className="border-border bg-background flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs"
                                  >
                                    <span className="inline-flex min-w-0 items-center gap-1.5">
                                      <Paperclip
                                        className="text-muted-foreground size-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span className="truncate">{att.originalFilename}</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setConfirmId(null);
                                        setAttachmentsById((prev) => ({
                                          ...prev,
                                          [item.id]: (prev[item.id] ?? []).filter(
                                            (a) => a.fileAssetId !== att.fileAssetId,
                                          ),
                                        }));
                                      }}
                                      aria-label={`Remove ${att.originalFilename}`}
                                      className="text-muted-foreground hover:bg-muted rounded p-1 hover:text-[var(--destructive)]"
                                    >
                                      <Trash2 className="size-3.5" aria-hidden="true" />
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {actionError?.id === item.id && (
                              <p className="text-destructive w-full text-sm" role="alert">
                                {actionError.message}
                              </p>
                            )}
                            {confirmId === item.id && (
                              <p role="status" className="w-full text-sm font-semibold">
                                {t("Submit this response to your teacher?")}
                              </p>
                            )}
                            {confirmId === item.id ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setConfirmId(null)}
                              >
                                {t("Cancel")}
                              </Button>
                            ) : (
                              submitAction === "SUBMIT" && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={busyId === item.id || uploadingId === item.id}
                                  onClick={() => void sendSubmission(item, "SAVE_DRAFT")}
                                >
                                  <Save className="mr-1.5 size-3.5" aria-hidden="true" />
                                  {t("Save draft")}
                                </Button>
                              )
                            )}
                            <Button
                              type="button"
                              size="sm"
                              disabled={busyId === item.id || uploadingId === item.id}
                              onClick={() => void sendSubmission(item, submitAction)}
                            >
                              {busyId === item.id
                                ? "Submitting…"
                                : confirmId === item.id
                                  ? t("Submit")
                                  : submitAction === "RESUBMIT"
                                    ? t("Resubmit assignment")
                                    : t("Submit assignment")}
                            </Button>
                          </div>
                        </fieldset>
                      ) : (
                        <div className="text-muted-foreground space-y-2 text-sm">
                          {latest?.textResponse && (
                            <p className="text-foreground [overflow-wrap:anywhere] whitespace-pre-wrap">
                              {latest.textResponse}
                            </p>
                          )}
                          {latest?.externalRefUrl && (
                            <p className="[overflow-wrap:anywhere]">{latest.externalRefUrl}</p>
                          )}
                          {state === "EXCUSED"
                            ? t("Excused")
                            : closed && !latest?.submittedAt
                              ? t("Submission deadline passed")
                              : !item.canSubmit
                                ? t("Submission locked")
                                : latest
                                  ? "Submission recorded. Resubmission is locked for this assignment."
                                  : t("Collect in class")}
                        </div>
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
