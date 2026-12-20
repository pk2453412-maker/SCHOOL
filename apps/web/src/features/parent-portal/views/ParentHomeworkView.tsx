"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, Download, Paperclip, X } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import { formatParentDate } from "../parent-portal-config";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentPageHeader,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type AssignmentListRow = {
  id: string;
  title: string;
  status: string;
  dueAt?: string | null;
  assignedDate?: string | null;
  subject?: { id?: string; name: string } | null;
  createdByEmployee?: { displayName: string } | null;
  submissions?: Array<{ status: string; submittedAt?: string | null; isLate?: boolean }>;
};

type HomeworkDetailPayload = {
  id: string;
  title: string;
  instructions: string | null;
  assignmentType: string;
  submissionMode: string;
  maxMarks: number | null;
  assignedDate: string;
  dueAt: string;
  subject: { name: string } | null;
  teacherName: string | null;
  attachments: Array<{ fileAssetId: string; filename: string; mimeType: string; downloadUrl: string }>;
  submission: {
    status: string;
    submittedAt: string | null;
    isLate: boolean;
    textResponse: string | null;
    attachments: Array<{ fileAssetId: string; filename: string; mimeType: string; downloadUrl: string }>;
    publishedGrade: {
      obtainedMarks: number | null;
      maxMarks: number | null;
      letterGrade: string | null;
      publishedAt: string | null;
    } | null;
    publishedFeedback: Array<{ id: string; text: string; createdAt: string }>;
  } | null;
};

type StatusBucket = "ALL" | "PENDING" | "OVERDUE" | "SUBMITTED" | "EVALUATED";

function deriveBucket(row: AssignmentListRow, todayIso: string): Exclude<StatusBucket, "ALL"> {
  const subStatus = row.submissions?.[0]?.status ?? "";
  if (subStatus === "GRADED" || subStatus === "REVIEWED" || subStatus === "EVALUATED") {
    return "EVALUATED";
  }
  if (subStatus === "SUBMITTED" || subStatus === "LATE_SUBMITTED") {
    return "SUBMITTED";
  }
  if (row.dueAt && row.dueAt.slice(0, 10) < todayIso) {
    return "OVERDUE";
  }
  return "PENDING";
}

function statusBadge(bucket: Exclude<StatusBucket, "ALL">): { label: string; tone: "success" | "warning" | "error" | "accent" } {
  if (bucket === "EVALUATED") return { label: "Evaluated", tone: "success" };
  if (bucket === "SUBMITTED") return { label: "Submitted", tone: "accent" };
  if (bucket === "OVERDUE") return { label: "Overdue", tone: "error" };
  return { label: "Pending", tone: "warning" };
}

export function ParentHomeworkView() {
  const { t, locale } = useParentT();
  const { activeChild } = useParentContext();
  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<AssignmentListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusBucket>("ALL");
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<HomeworkDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (!activeChild || !activeChild.permissions.academics) {
      void Promise.resolve().then(() => {
        if (signal.aborted) return;
        setRows([]);
        setSelectedId(null);
        setDetail(null);
        setLoading(false);
        setError(false);
      });
      return () => controller.abort();
    }

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      setSelectedId(null);
      setDetail(null);

      portalApi
        .get<{ assignments: AssignmentListRow[] }>(
          `/api/v1/school/self-service/parent/homework?studentId=${encodeURIComponent(activeChild.id)}`,
          { signal },
        )
        .then((payload) => {
          if (!signal.aborted) {
            setRows(payload.assignments ?? []);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setRows([]);
            setError(true);
            setLoading(false);
          }
        });
    });

    return () => controller.abort();
  }, [activeChild, reloadTick]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    if (!selectedId || !activeChild) {
      void Promise.resolve().then(() => {
        if (!signal.aborted) {
          setDetail(null);
          setDetailLoading(false);
          setDetailError(false);
        }
      });
      return () => controller.abort();
    }

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setDetailLoading(true);
      setDetailError(false);
      portalApi
        .get<HomeworkDetailPayload>(
          `/api/v1/school/self-service/parent/homework/${encodeURIComponent(selectedId)}?studentId=${encodeURIComponent(activeChild.id)}`,
          { signal },
        )
        .then((payload) => {
          if (!signal.aborted) {
            setDetail(payload);
            setDetailLoading(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setDetail(null);
            setDetailError(true);
            setDetailLoading(false);
          }
        });
    });

    return () => controller.abort();
  }, [activeChild, selectedId]);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      if (r.subject?.name) set.add(r.subject.name);
    }
    return Array.from(set).sort();
  }, [rows]);

  const filteredRows = useMemo(() => {
    return rows
      .filter((r) => {
        const b = deriveBucket(r, todayIso);
        if (statusFilter !== "ALL" && b !== statusFilter) return false;
        if (subjectFilter !== "ALL" && r.subject?.name !== subjectFilter) return false;
        return true;
      })
      .sort((a, b) => (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999"));
  }, [rows, statusFilter, subjectFilter, todayIso]);

  if (!activeChild || !activeChild.permissions.academics) {
    return (
      <div className="space-y-5">
        <ParentPageHeader title={t("Homework & Assignments")} />
        <ParentSection title="Academic access unavailable">
          <ParentEmptyState
            title="Homework access is not enabled for this child"
            description="Contact the school office to verify guardian academic permissions."
          />
        </ParentSection>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ParentPageHeader
        title={t("Homework & Assignments")}
        subtitle={`Read-only monitoring for ${activeChild.name}. Submissions are completed by the student in the Student Portal.`}
      />

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter homework by status">
          {(
            [
              ["ALL", "All"],
              ["OVERDUE", "Overdue"],
              ["PENDING", "Pending"],
              ["SUBMITTED", "Submitted"],
              ["EVALUATED", "Evaluated"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              aria-pressed={statusFilter === key}
              className={`inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors ${
                statusFilter === key
                  ? "border-primary/40 bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {subjects.length > 0 ? (
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter by subject"
            className="min-h-9 rounded-md border border-border bg-card px-2.5 text-xs text-foreground"
          >
            <option value="ALL">All subjects</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className={`min-w-0 ${selectedId ? "lg:col-span-6" : "lg:col-span-12"}`}>
          <ParentSection title="Assignments" meta={`${filteredRows.length} shown`}>
            {loading ? (
              <ParentSkeleton rows={5} />
            ) : error ? (
              <ParentErrorState message="Could not load assignments." onRetry={retry} />
            ) : filteredRows.length === 0 ? (
              <ParentEmptyState
                title="No assignments match this filter"
                description="Published homework and assignments will appear here."
              />
            ) : (
              <ul className="divide-y divide-border">
                {filteredRows.map((row) => {
                  const bucket = deriveBucket(row, todayIso);
                  const badge = statusBadge(bucket);
                  const isSelected = selectedId === row.id;
                  return (
                    <li key={row.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(row.id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-md py-3 text-left transition-colors ${
                          isSelected ? "bg-accent/50 px-2.5 -mx-2.5" : "hover:bg-muted/40 px-1.5 -mx-1.5"
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate text-sm font-medium text-foreground">{row.title}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {[
                              row.subject?.name,
                              row.createdByEmployee?.displayName,
                              row.dueAt ? `Due ${formatParentDate(row.dueAt, locale)}` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <ParentStatusIndicator label={badge.label} tone={badge.tone} />
                          <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </ParentSection>
        </div>

        {selectedId ? (
          <div className="min-w-0 lg:col-span-6">
            <ParentSection
              title={detail?.title ?? "Assignment Details"}
              action={
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Close assignment details"
                  className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              }
            >
              {detailLoading ? (
                <ParentSkeleton rows={4} />
              ) : detailError || !detail ? (
                <ParentErrorState message="Could not load assignment details." onRetry={retry} />
              ) : (
                <div className="space-y-4 text-sm">
                  <dl className="grid grid-cols-2 gap-3 border-b border-border pb-3 text-xs">
                    <div>
                      <dt className="text-muted-foreground">Subject</dt>
                      <dd className="font-medium text-foreground">{detail.subject?.name ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Teacher</dt>
                      <dd className="font-medium text-foreground">{detail.teacherName ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Due date</dt>
                      <dd className="tabular-nums font-medium text-foreground">
                        {formatParentDate(detail.dueAt, locale)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Max marks</dt>
                      <dd className="tabular-nums font-medium text-foreground">
                        {detail.maxMarks ?? "Ungraded"}
                      </dd>
                    </div>
                  </dl>

                  {detail.instructions ? (
                    <div className="space-y-1">
                      <h3 className="text-xs font-semibold text-muted-foreground">Instructions</h3>
                      <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                        {detail.instructions}
                      </p>
                    </div>
                  ) : null}

                  {detail.attachments.length > 0 ? (
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold text-muted-foreground">Attachments</h3>
                      <ul className="space-y-1.5">
                        {detail.attachments.map((att) => (
                          <li key={att.fileAssetId}>
                            <a
                              href={att.downloadUrl}
                              className="inline-flex min-h-9 items-center gap-2 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                            >
                              <Paperclip className="size-3.5 text-primary" aria-hidden="true" />
                              <span className="max-w-52 truncate">{att.filename}</span>
                              <Download className="size-3.5 text-muted-foreground" aria-hidden="true" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div className="space-y-2 border-t border-border pt-3">
                    <h3 className="text-xs font-semibold text-muted-foreground">Student Submission Status</h3>
                    {!detail.submission ? (
                      <p className="text-xs text-muted-foreground">Not submitted yet.</p>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <ParentStatusIndicator
                            label={detail.submission.status.replace(/_/g, " ")}
                            tone={detail.submission.isLate ? "warning" : "accent"}
                          />
                          {detail.submission.submittedAt ? (
                            <span className="text-xs text-muted-foreground">
                              Submitted {formatParentDate(detail.submission.submittedAt, locale)}
                            </span>
                          ) : null}
                        </div>
                        {detail.submission.publishedGrade ? (
                          <p className="tabular-nums text-xs font-medium text-foreground">
                            Published score:{" "}
                            {detail.submission.publishedGrade.obtainedMarks ?? "—"}
                            {detail.submission.publishedGrade.maxMarks
                              ? `/${detail.submission.publishedGrade.maxMarks}`
                              : ""}
                            {detail.submission.publishedGrade.letterGrade
                              ? ` (${detail.submission.publishedGrade.letterGrade})`
                              : ""}
                          </p>
                        ) : null}
                        {detail.submission.publishedFeedback.length > 0 ? (
                          <div className="space-y-1.5 pt-1">
                            <p className="text-xs font-medium text-muted-foreground">Teacher feedback</p>
                            {detail.submission.publishedFeedback.map((fb) => (
                              <p
                                key={fb.id}
                                className="rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground"
                              >
                                {fb.text}
                              </p>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </ParentSection>
          </div>
        ) : null}
      </div>
    </div>
  );
}
