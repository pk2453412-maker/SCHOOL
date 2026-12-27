"use client";

import {
  studentAssignmentList,
  studentSchoolDate,
  studentWorkFilters,
  type StudentWorkFilter,
  parentWorkBadge,
  schoolDateTime,
} from "@arclivo/portal-core";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, Download, Paperclip, X } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";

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
  attachments: Array<{
    fileAssetId: string;
    filename: string;
    mimeType: string;
    downloadUrl: string;
  }>;
  submission: {
    status: string;
    submittedAt: string | null;
    isLate: boolean;
    textResponse: string | null;
    attachments: Array<{
      fileAssetId: string;
      filename: string;
      mimeType: string;
      downloadUrl: string;
    }>;
    publishedGrade: {
      obtainedMarks: number | null;
      maxMarks: number | null;
      letterGrade: string | null;
      publishedAt: string | null;
    } | null;
    publishedFeedback: Array<{ id: string; text: string; createdAt: string }>;
  } | null;
};

export function ParentHomeworkView() {
  const { t, locale } = useParentT();
  const { activeChild, parentContext } = useParentContext();
  const timezone = parentContext?.schoolTimezone ?? "Asia/Kolkata";
  const todayIso = studentSchoolDate(new Date(), timezone);
  const [rows, setRows] = useState<AssignmentListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StudentWorkFilter>("pending");
  const [query, setQuery] = useState("");
  const [sortBy, setSort] = useState<"due" | "title">("due");
  const [detailTick, retryDetail] = useState(0);
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailPanel = useRef<HTMLDivElement>(null);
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
    if (!selectedId || !activeChild?.permissions.academics) {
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
      if (window.innerWidth < 1024) detailPanel.current?.focus();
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
  }, [activeChild, selectedId, detailTick]);

  const subjects = new Map(
    rows.flatMap((row) =>
      row.subject ? [[row.subject.id || row.subject.name, row.subject.name] as const] : [],
    ),
  );
  const { visible, counts } = studentAssignmentList(
    rows.map((row) => ({ ...row, schoolTimezone: timezone })),
    {
      todayIso,
      tab: statusFilter,
      subject: subjectFilter,
      query,
      sortBy,
    },
  );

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

      <div className="parent-academic-controls">
        <input
          type="search"
          aria-label={t("Search homework")}
          placeholder={t("Search homework…")}
          value={query}
          onChange={(e) => {
            setSelectedId(null);
            setQuery(e.target.value);
          }}
        />
        <select
          aria-label={t("Subject")}
          value={subjectFilter}
          onChange={(e) => {
            setSelectedId(null);
            setSubjectFilter(e.target.value);
          }}
        >
          <option value="ALL">{t("All subjects")}</option>
          {[...subjects].map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Sort by")}
          value={sortBy}
          onChange={(e) => setSort(e.target.value === "title" ? "title" : "due")}
        >
          <option value="due">{t("Due date")}</option>
          <option value="title">{t("Title")}</option>
        </select>
      </div>
      <div className="parent-academic-tabs" role="group" aria-label={t("Homework status")}>
        {studentWorkFilters.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={statusFilter === key}
            onClick={() => {
              setStatusFilter(key);
              setSelectedId(null);
            }}
          >
            {t(label)} <span>{counts[key]}</span>
          </button>
        ))}
      </div>
      <div className={selectedId ? "grid gap-4 lg:grid-cols-2" : ""}>
        <div className="min-w-0">
          <ParentSection title={t("Assignments")}>
            {loading ? (
              <ParentSkeleton rows={5} />
            ) : error ? (
              <ParentErrorState message={t("Could not load homework.")} onRetry={retry} />
            ) : !visible.length ? (
              <ParentEmptyState
                title={t("No matching homework")}
                description={t("Try another filter or search term.")}
              />
            ) : (
              <ul className="divide-border divide-y">
                {visible.map(({ item, state, urgency }) => {
                  const badge = parentWorkBadge(state, urgency);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-pressed={item.id === selectedId}
                        className="hover:bg-muted aria-pressed:bg-primary/10 flex w-full items-center gap-3 rounded-md px-2 py-3 text-left"
                        onClick={() => {
                          setDetail(null);
                          setDetailLoading(true);
                          setSelectedId(item.id);
                          if (item.id === selectedId) retryDetail((n) => n + 1);
                        }}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold break-words">
                            {item.title}
                          </span>
                          <span className="text-muted-foreground text-xs">
                            {[
                              item.subject?.name,
                              item.createdByEmployee?.displayName,
                              item.dueAt &&
                                t("Due") + " " + schoolDateTime(item.dueAt, timezone, locale),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        <ParentStatusIndicator tone={badge.tone} label={t(badge.label)} />
                        <ChevronRight className="size-4" aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </ParentSection>
        </div>

        {selectedId ? (
          <div className="min-w-0 max-lg:order-first" ref={detailPanel} tabIndex={-1}>
            <ParentSection
              title={detail?.title ?? "Assignment Details"}
              action={
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Close assignment details"
                  className="border-border bg-background text-muted-foreground hover:text-foreground inline-flex size-8 items-center justify-center rounded-md border"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              }
            >
              {detailLoading ? (
                <ParentSkeleton rows={4} />
              ) : detailError || !detail ? (
                <ParentErrorState
                  message="Could not load assignment details."
                  onRetry={() => retryDetail((n) => n + 1)}
                />
              ) : (
                <div className="space-y-4 text-sm">
                  <dl className="border-border grid grid-cols-2 gap-3 border-b pb-3 text-xs">
                    <div>
                      <dt className="text-muted-foreground">Subject</dt>
                      <dd className="text-foreground font-medium">{detail.subject?.name ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Teacher</dt>
                      <dd className="text-foreground font-medium">{detail.teacherName ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Due date</dt>
                      <dd className="text-foreground font-medium tabular-nums">
                        {schoolDateTime(detail.dueAt, timezone, locale)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Max marks</dt>
                      <dd className="text-foreground font-medium tabular-nums">
                        {detail.maxMarks ?? "Ungraded"}
                      </dd>
                    </div>
                  </dl>

                  {detail.instructions ? (
                    <div className="space-y-1">
                      <h3 className="text-muted-foreground text-xs font-semibold">Instructions</h3>
                      <p className="text-foreground text-sm leading-relaxed whitespace-pre-line">
                        {detail.instructions}
                      </p>
                    </div>
                  ) : null}

                  {detail.attachments.length > 0 ? (
                    <div className="space-y-1.5">
                      <h3 className="text-muted-foreground text-xs font-semibold">Attachments</h3>
                      <ul className="space-y-1.5">
                        {detail.attachments.map((att) => (
                          <li key={att.fileAssetId}>
                            <a
                              href={att.downloadUrl}
                              className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium"
                            >
                              <Paperclip className="text-primary size-3.5" aria-hidden="true" />
                              <span className="max-w-52 truncate">{att.filename}</span>
                              <Download
                                className="text-muted-foreground size-3.5"
                                aria-hidden="true"
                              />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div className="border-border space-y-2 border-t pt-3">
                    <h3 className="text-muted-foreground text-xs font-semibold">
                      Student Submission Status
                    </h3>
                    {!detail.submission ? (
                      <p className="text-muted-foreground text-xs">Not submitted yet.</p>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <ParentStatusIndicator
                            label={detail.submission.status.replace(/_/g, " ")}
                            tone={detail.submission.isLate ? "warning" : "accent"}
                          />
                          {detail.submission.submittedAt ? (
                            <span className="text-muted-foreground text-xs">
                              Submitted{" "}
                              {schoolDateTime(detail.submission.submittedAt, timezone, locale)}
                            </span>
                          ) : null}
                        </div>
                        {detail.submission.textResponse && (
                          <p className="break-words whitespace-pre-wrap">
                            {detail.submission.textResponse}
                          </p>
                        )}
                        {detail.submission.attachments.map((file) => (
                          <a
                            key={file.fileAssetId}
                            className="text-primary block break-all underline"
                            href={file.downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {file.filename}
                          </a>
                        ))}
                        {detail.submission.publishedGrade ? (
                          <p className="text-foreground text-xs font-medium tabular-nums">
                            Published score: {detail.submission.publishedGrade.obtainedMarks ?? "—"}
                            {detail.submission.publishedGrade.maxMarks != null
                              ? `/${detail.submission.publishedGrade.maxMarks}`
                              : ""}
                            {detail.submission.publishedGrade.letterGrade
                              ? ` (${detail.submission.publishedGrade.letterGrade})`
                              : ""}
                          </p>
                        ) : null}
                        {detail.submission.publishedFeedback.length > 0 ? (
                          <div className="space-y-1.5 pt-1">
                            <p className="text-muted-foreground text-xs font-medium">
                              Teacher feedback
                            </p>
                            {detail.submission.publishedFeedback.map((fb) => (
                              <p
                                key={fb.id}
                                className="border-border bg-background text-foreground rounded-md border px-3 py-2 text-xs"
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
