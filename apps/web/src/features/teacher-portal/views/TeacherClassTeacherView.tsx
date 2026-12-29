"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  MessageSquareText,
  Search,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { teacherWebApi, type TeacherClassTeacherResponse } from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  TeacherSectionCard,
  TeacherStatusIndicator,
  TeacherTabs,
  useTeacherT,
} from "../TeacherPrimitives";

export function TeacherClassTeacherView() {
  const { t } = useTeacherT();
  const [data, setData] = useState<TeacherClassTeacherResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [tab, setTab] = useState<"overview" | "attendance" | "leaves" | "remarks">("overview");
  const [rosterSearch, setRosterSearch] = useState("");

  // Leave decision dialog state
  const [leavePrompt, setLeavePrompt] = useState<{
    applicationId: string;
    studentName: string;
    action: "REJECT" | "REQUEST_CHANGES";
  } | null>(null);
  const [leaveComment, setLeaveComment] = useState("");
  const [decidingId, setDecidingId] = useState<string | null>(null);

  // Report card remark editor
  const [remarkStudentId, setRemarkStudentId] = useState("");
  const [remarkExamId, setRemarkExamId] = useState("");
  const [remarkDraftByKey, setRemarkDraftByKey] = useState<Record<string, string>>({});
  const [savingRemark, setSavingRemark] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const payload = await teacherWebApi.classTeacher(signal);
        setData(payload);
        setRemarkStudentId((prev) => prev || payload.students[0]?.id || "");
        setRemarkExamId((prev) => prev || payload.examinations[0]?.id || "");
      } catch (cause) {
        if (!signal?.aborted) {
          setError(cause instanceof Error ? cause.message : t("Unable to load data"));
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  // Restore saved draft/published remark whenever student or examination selection changes
  const matchedSavedRemark = useMemo(() => {
    if (!data || !remarkStudentId || !remarkExamId) return null;
    return (
      data.remarks.find(
        (r) => r.studentId === remarkStudentId && r.examinationId === remarkExamId,
      ) ?? null
    );
  }, [data, remarkStudentId, remarkExamId]);

  const remarkKey = remarkStudentId && remarkExamId ? `${remarkStudentId}:${remarkExamId}` : "";
  const remarkText = (remarkKey ? remarkDraftByKey[remarkKey] : undefined) ?? matchedSavedRemark?.remarkText ?? "";

  const presentTodayTotal = useMemo(() => {
    if (!data) return 0;
    return data.homeroomSections.reduce(
      (sum, sec) => sum + (sec.todaySession?.breakdown?.presentCount ?? 0),
      0,
    );
  }, [data]);

  const filteredRoster = useMemo(() => {
    if (!data) return [];
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return data.students;
    return data.students.filter(
      (st) =>
        st.name.toLowerCase().includes(q) ||
        st.admissionNumber.toLowerCase().includes(q) ||
        (st.rollNumber ?? "").toLowerCase().includes(q),
    );
  }, [data, rosterSearch]);

  const handleLeaveDecision = async (
    applicationId: string,
    action: "APPROVE" | "REJECT" | "REQUEST_CHANGES",
    comments?: string,
  ) => {
    if ((action === "REJECT" || action === "REQUEST_CHANGES") && (!comments || comments.trim().length < 3)) {
      setError("Please enter a clear explanation (at least 3 characters).");
      return;
    }
    setDecidingId(applicationId);
    setNotice(null);
    setError(null);
    try {
      await teacherWebApi.decideStudentLeave({
        applicationId,
        action,
        ...(comments?.trim() ? { comments: comments.trim() } : {}),
      });
      setLeavePrompt(null);
      setLeaveComment("");
      setNotice(
        action === "APPROVE"
          ? "Leave request approved."
          : action === "REJECT"
            ? "Leave request rejected."
            : "Changes requested from guardian.",
      );
      await load();
      if (remarkKey) {
        setRemarkDraftByKey((prev) => {
          const next = { ...prev };
          delete next[remarkKey];
          return next;
        });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update leave request.");
    } finally {
      setDecidingId(null);
    }
  };

  const handleSaveRemark = async (publishImmediately: boolean) => {
    if (!remarkStudentId || !remarkExamId || remarkText.trim().length < 2) {
      setError("Enter at least 2 characters for the class teacher remark.");
      return;
    }
    setSavingRemark(true);
    setNotice(null);
    setError(null);
    try {
      await teacherWebApi.saveClassTeacherRemark({
        studentId: remarkStudentId,
        examinationId: remarkExamId,
        remarkText: remarkText.trim(),
        publishImmediately,
      });
      setNotice(
        publishImmediately
          ? "Class teacher remark published."
          : "Class teacher remark saved as draft.",
      );
      await load();
      if (remarkKey) {
        setRemarkDraftByKey((prev) => {
          const next = { ...prev };
          delete next[remarkKey];
          return next;
        });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save remark.");
    } finally {
      setSavingRemark(false);
    }
  };

  if (loading && !data) return <TeacherLoadingState rows={5} />;
  if (error && !data) return <TeacherErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-5">
      <TeacherPageHeader
        title={t("Class Teacher Workspace")}
        subtitle={t("Homeroom attendance, student leave approvals and remarks")}
      />

      {data && data.homeroomSections.length === 0 ? (
        <TeacherEmptyState
          icon={<UserCheck className="size-5" aria-hidden="true" />}
          title="No homeroom section assigned"
          description="This workspace displays class teacher duties once a school administrator assigns you as a class teacher."
        />
      ) : data ? (
        <div className="space-y-5">
          {notice ? (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--success)]/30 bg-[var(--success)]/10 px-4 py-2.5 text-xs font-medium text-[var(--success)]"
            >
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}
          {error ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-4 py-2.5 text-xs font-medium text-[var(--destructive)]"
            >
              <span>{error}</span>
              <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {/* Horizontal Summary Strip */}
          <section
            data-slot="surface"
            aria-label="Homeroom summary"
            className="grid grid-cols-2 divide-x divide-y divide-border rounded-[10px] border border-border bg-card sm:grid-cols-4 sm:divide-y-0"
          >
            {[
              { label: t("Students"), value: data.totalStudentsCount },
              { label: t("Present Today"), value: presentTodayTotal },
              { label: t("Leave Requests"), value: data.pendingLeaveRequests.length },
              { label: t("Remarks"), value: data.remarksCount },
            ].map((stat) => (
              <div key={stat.label} className="flex min-w-0 flex-col items-center px-3 py-3 text-center">
                <span className="truncate text-xs text-muted-foreground">{stat.label}</span>
                <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
                  {String(stat.value).padStart(2, "0")}
                </strong>
              </div>
            ))}
          </section>

          <TeacherTabs
            value={tab}
            onChange={setTab}
            label="Class teacher sections"
            items={[
              { value: "overview", label: t("Overview") },
              { value: "attendance", label: "Attendance" },
              {
                value: "leaves",
                label: t("Leave Requests"),
                count: data.pendingLeaveRequests.length,
              },
              {
                value: "remarks",
                label: t("Student Remarks"),
              },
            ]}
          />

          {(tab === "overview" || tab === "attendance") ? (
            <TeacherSectionCard
              title="Homeroom Sections"
              meta={`School Date: ${data.todayDate}`}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {data.homeroomSections.map((sec) => {
                  const s = sec.todaySession;
                  const attQs = new URLSearchParams({
                    classId: sec.academicClassId,
                    date: data.todayDate,
                  });
                  if (sec.sectionId) attQs.set("sectionId", sec.sectionId);
                  const clsHref = `/portal/teacher/classes/${sec.academicClassId}${
                    sec.sectionId ? `?sectionId=${sec.sectionId}` : ""
                  }`;
                  const pct =
                    s && s.totalEligible > 0
                      ? Math.round((s.markedCount / s.totalEligible) * 100)
                      : 0;
                  return (
                    <div
                      key={`${sec.academicClassId}:${sec.sectionId ?? "all"}`}
                      className="space-y-3 rounded-lg border border-border bg-background p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-foreground">
                            {[sec.className, sec.sectionName].filter(Boolean).join(" · ")}
                          </h3>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {s
                              ? `${s.markedCount}/${s.totalEligible} marked today (${pct}%)`
                              : "No attendance session started today"}
                          </p>
                        </div>
                        <TeacherStatusIndicator
                          label={s ? s.submissionState.replace(/_/g, " ") : "NOT STARTED"}
                          tone={
                            s?.submissionState === "FINALIZED" || s?.submissionState === "SUBMITTED"
                              ? "success"
                              : "warning"
                          }
                        />
                      </div>

                      {s?.breakdown ? (
                        <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground tabular-nums">
                          <span>Present: <strong className="text-foreground">{s.breakdown.presentCount}</strong></span>
                          <span>Absent: <strong className="text-foreground">{s.breakdown.absentCount}</strong></span>
                          <span>Late: <strong className="text-foreground">{s.breakdown.lateCount}</strong></span>
                          <span>Half Day: <strong className="text-foreground">{s.breakdown.halfDayCount}</strong></span>
                          <span>Leave: <strong className="text-foreground">{s.breakdown.approvedLeaveCount}</strong></span>
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Link
                          href={`/portal/teacher/attendance?${attQs.toString()}`}
                          className="inline-flex min-h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
                        >
                          Open Attendance
                        </Link>
                        <Link
                          href={clsHref}
                          className="inline-flex min-h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          View Class
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </TeacherSectionCard>
          ) : null}

          {(tab === "overview" || tab === "leaves") ? (
            <TeacherSectionCard
              title="Pending Student Leave Requests"
              meta={`${data.pendingLeaveRequests.length} awaiting class teacher decision`}
            >
              {data.pendingLeaveRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  All student leave requests for your homeroom section(s) have been reviewed.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {data.pendingLeaveRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {req.studentName}
                          </span>
                          {req.className ? (
                            <span className="text-xs text-muted-foreground">
                              {[req.className, req.sectionName].filter(Boolean).join(" ")}
                            </span>
                          ) : null}
                          <TeacherStatusIndicator label={req.leaveType} tone="neutral" />
                        </div>
                        <p className="tabular-nums text-xs text-muted-foreground">
                          {req.startDate} → {req.endDate} ({req.calculatedDays}d) · Step{" "}
                          {req.currentStep}/{req.totalSteps}
                        </p>
                        {req.reason ? (
                          <p className="text-xs text-foreground">{req.reason}</p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={decidingId === req.id}
                          onClick={() => void handleLeaveDecision(req.id, "APPROVE")}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md bg-[var(--success)] px-3 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          {t("Approve")}
                        </button>
                        <button
                          type="button"
                          disabled={decidingId === req.id}
                          onClick={() => {
                            setLeavePrompt({
                              applicationId: req.id,
                              studentName: req.studentName,
                              action: "REQUEST_CHANGES",
                            });
                            setLeaveComment("");
                          }}
                          className="inline-flex min-h-8 items-center rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                        >
                          {t("Request Changes")}
                        </button>
                        <button
                          type="button"
                          disabled={decidingId === req.id}
                          onClick={() => {
                            setLeavePrompt({
                              applicationId: req.id,
                              studentName: req.studentName,
                              action: "REJECT",
                            });
                            setLeaveComment("");
                          }}
                          className="inline-flex min-h-8 items-center rounded-md border border-[var(--destructive)]/40 bg-background px-2.5 text-xs font-medium text-[var(--destructive)] hover:bg-[var(--destructive)]/10 disabled:opacity-50"
                        >
                          {t("Reject")}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TeacherSectionCard>
          ) : null}

          {(tab === "overview" || tab === "remarks") &&
          data.examinations.length > 0 &&
          data.students.length > 0 ? (
            <TeacherSectionCard
              title="Class Teacher Report Card Remarks"
              action={
                matchedSavedRemark ? (
                  <TeacherStatusIndicator
                    label={matchedSavedRemark.status}
                    tone={matchedSavedRemark.status === "APPROVED" ? "success" : "warning"}
                  />
                ) : undefined
              }
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                  Student
                  <select
                    value={remarkStudentId}
                    onChange={(e) => setRemarkStudentId(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
                  >
                    {data.students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.rollNumber ? `${st.rollNumber}. ` : ""}
                        {st.name} ({st.admissionNumber})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                  Examination
                  <select
                    value={remarkExamId}
                    onChange={(e) => setRemarkExamId(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
                  >
                    {data.examinations.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-medium text-muted-foreground sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <span>Remark</span>
                    <span className="tabular-nums text-[11px]">{remarkText.length} / 1000</span>
                  </div>
                  <textarea
                    rows={3}
                    value={remarkText}
                    onChange={(e) => {
                      const nextValue = e.target.value;
                      if (remarkKey) {
                        setRemarkDraftByKey((prev) => ({ ...prev, [remarkKey]: nextValue }));
                      }
                    }}
                    minLength={2}
                    maxLength={1000}
                    placeholder="Enter constructive class teacher observation for the student report card..."
                    className="rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <button
                    type="button"
                    disabled={savingRemark || remarkText.trim().length < 2}
                    onClick={() => void handleSaveRemark(false)}
                    className="inline-flex min-h-9 items-center rounded-md border border-border bg-background px-4 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                  >
                    {savingRemark ? "Saving..." : t("Save Remark Draft")}
                  </button>
                  <button
                    type="button"
                    disabled={savingRemark || remarkText.trim().length < 2}
                    onClick={() => void handleSaveRemark(true)}
                    className="inline-flex min-h-9 items-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {t("Publish Remark")}
                  </button>
                </div>
              </div>
            </TeacherSectionCard>
          ) : null}

          {tab === "overview" ? (
            <TeacherSectionCard
              title={t("Homeroom Roster")}
              action={
                <div className="relative w-44 sm:w-56">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    placeholder="Search homeroom..."
                    className="h-8 w-full rounded-md border border-input bg-background pr-2 pl-8 text-xs text-foreground"
                  />
                </div>
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[500px] text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5">Roll</th>
                      <th className="px-4 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Latest Remark</th>
                      <th className="px-4 py-2.5 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredRoster.map((st) => (
                      <tr key={st.enrollmentId} className="hover:bg-[var(--teacher-surface-subtle)]">
                        <td className="tabular-nums px-4 py-2.5 text-xs text-muted-foreground">
                          {st.rollNumber ?? "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-foreground">{st.name}</p>
                          <p className="tabular-nums text-[11px] text-muted-foreground">
                            {st.admissionNumber}
                          </p>
                        </td>
                        <td className="max-w-xs truncate px-4 py-2.5 text-xs text-muted-foreground">
                          {st.latestRemark ?? "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Link
                            href={`/portal/teacher/students/${st.id}`}
                            className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
                          >
                            View <ChevronRight className="size-3.5" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </TeacherSectionCard>
          ) : null}
        </div>
      ) : null}

      {/* Leave Reject / Request Changes Modal */}
      {leavePrompt ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleLeaveDecision(
                leavePrompt.applicationId,
                leavePrompt.action,
                leaveComment,
              );
            }}
            className="w-full max-w-md space-y-4 rounded-[12px] border border-border bg-card p-5 shadow-lg"
          >
            <h3 className="text-base font-semibold text-foreground">
              {leavePrompt.action === "REJECT" ? t("Reject") : t("Request Changes")} ·{" "}
              {leavePrompt.studentName}
            </h3>
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              {leavePrompt.action === "REJECT"
                ? "Reason for rejection"
                : "Details needed from guardian"}
              <textarea
                rows={3}
                required
                minLength={3}
                maxLength={400}
                value={leaveComment}
                onChange={(e) => setLeaveComment(e.target.value)}
                placeholder="Enter a clear note for the guardian and student record..."
                className="rounded-md border border-input bg-background p-2.5 text-sm text-foreground"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLeavePrompt(null)}
                className="min-h-9 rounded-md border border-border px-3 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={decidingId === leavePrompt.applicationId}
                className={`min-h-9 rounded-md px-4 text-xs font-semibold text-white disabled:opacity-50 ${
                  leavePrompt.action === "REJECT"
                    ? "bg-[var(--destructive)]"
                    : "bg-primary text-primary-foreground"
                }`}
              >
                {decidingId === leavePrompt.applicationId ? "Updating..." : "Submit Decision"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
