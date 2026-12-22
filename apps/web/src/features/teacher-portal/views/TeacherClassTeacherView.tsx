"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, UserCheck } from "lucide-react";
import { teacherWebApi, type TeacherClassTeacherResponse } from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  TeacherSection,
  TeacherStatusIndicator,
  useTeacherT,
} from "../TeacherPrimitives";

export function TeacherClassTeacherView() {
  const { t } = useTeacherT();
  const [data, setData] = useState<TeacherClassTeacherResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remarkStudentId, setRemarkStudentId] = useState("");
  const [remarkExamId, setRemarkExamId] = useState("");
  const [remarkText, setRemarkText] = useState("");
  const [saving, setSaving] = useState(false);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleLeaveDecision = async (
    applicationId: string,
    action: "APPROVE" | "REJECT" | "REQUEST_CHANGES",
  ) => {
    setDecidingId(applicationId);
    setNotice(null);
    setError(null);
    try {
      await teacherWebApi.decideStudentLeave({ applicationId, action });
      setNotice(
        action === "APPROVE"
          ? "Leave request approved."
          : action === "REJECT"
            ? "Leave request rejected."
            : "Changes requested from guardian.",
      );
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update leave request.");
    } finally {
      setDecidingId(null);
    }
  };

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await teacherWebApi.classTeacher(signal);
      setData(payload);
      setRemarkExamId((prev) => prev || payload.examinations[0]?.id || "");
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const submitRemark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remarkStudentId || !remarkExamId || !remarkText.trim()) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await teacherWebApi.saveClassTeacherRemark({
        studentId: remarkStudentId,
        examinationId: remarkExamId,
        remarkText: remarkText.trim(),
        publishImmediately: false,
      });
      setRemarkText("");
      setNotice("Class teacher remark saved as draft.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save remark.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Class Teacher Workspace")}
        subtitle={t("Homeroom attendance, student leave approvals and remarks")}
      />

      {loading && !data ? (
        <TeacherLoadingState rows={5} />
      ) : error && !data ? (
        <TeacherErrorState message={error} onRetry={() => void load()} />
      ) : data && data.homeroomSections.length === 0 ? (
        <TeacherEmptyState
          icon={<UserCheck className="size-4.5" aria-hidden="true" />}
          title="No homeroom section assigned"
          description="This workspace displays class teacher duties once a school administrator assigns you as a class teacher."
        />
      ) : data ? (
        <div className="space-y-6">
          {notice ? (
            <p role="status" className="rounded-md border border-[var(--success)]/30 bg-[var(--success)]/10 px-3 py-2 text-xs font-medium text-[var(--success)]">
              {notice}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="rounded-md border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-3 py-2 text-xs font-medium text-[var(--destructive)]">
              {error}
            </p>
          ) : null}

          <TeacherSection title="Homeroom Sections">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.homeroomSections.map((sec) => (
                <div
                  key={`${sec.academicClassId}:${sec.sectionId ?? "all"}`}
                  data-slot="surface"
                  className="space-y-2 rounded-[10px] border border-border bg-card p-4"
                >
                  <p className="text-sm font-semibold text-foreground">
                    {sec.className}
                    {sec.sectionName ? ` · ${sec.sectionName}` : ""}
                  </p>
                  {sec.todaySession ? (
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="tabular-nums">
                        {sec.todaySession.markedCount}/{sec.todaySession.totalEligible} marked today
                      </span>
                      <TeacherStatusIndicator
                        label={sec.todaySession.submissionState}
                        tone={sec.todaySession.submissionState === "FINALIZED" || sec.todaySession.submissionState === "SUBMITTED" ? "success" : "warning"}
                      />
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No attendance session started today</p>
                  )}
                </div>
              ))}
            </div>
          </TeacherSection>

          {data.pendingLeaveRequests.length > 0 ? (
            <TeacherSection title="Pending Student Leave Requests">
              <div data-slot="surface" className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card">
                {data.pendingLeaveRequests.map((req) => (
                  <div key={req.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-foreground">
                        {req.studentName} · {req.leaveType}
                      </p>
                      <p className="tabular-nums text-xs text-muted-foreground">
                        {req.startDate} → {req.endDate} ({req.calculatedDays}d){req.reason ? ` · ${req.reason}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <TeacherStatusIndicator label={req.status} tone="warning" />
                      <button
                        type="button"
                        disabled={decidingId === req.id}
                        onClick={() => void handleLeaveDecision(req.id, "APPROVE")}
                        className="inline-flex min-h-8 items-center rounded-md bg-[var(--success)] px-2.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={decidingId === req.id}
                        onClick={() => void handleLeaveDecision(req.id, "REJECT")}
                        className="inline-flex min-h-8 items-center rounded-md border border-[var(--destructive)]/40 bg-background px-2.5 text-xs font-medium text-[var(--destructive)] hover:bg-[var(--destructive)]/10 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </TeacherSection>
          ) : null}

          {data.examinations.length > 0 && data.students.length > 0 ? (
            <TeacherSection title="Add Student Remark">
              <form
                onSubmit={(e) => void submitRemark(e)}
                data-slot="surface"
                className="grid gap-3 rounded-[10px] border border-border bg-card p-4 sm:grid-cols-2"
              >
                <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                  Student
                  <select
                    value={remarkStudentId}
                    onChange={(e) => setRemarkStudentId(e.target.value)}
                    required
                    className="min-h-9 rounded-md border border-border bg-background px-2.5 text-sm text-foreground"
                  >
                    <option value="">Select student...</option>
                    {data.students.map((st) => (
                      <option key={st.id} value={st.id}>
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
                    required
                    className="min-h-9 rounded-md border border-border bg-background px-2.5 text-sm text-foreground"
                  >
                    {data.examinations.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-medium text-muted-foreground sm:col-span-2">
                  Remark
                  <textarea
                    rows={2}
                    value={remarkText}
                    onChange={(e) => setRemarkText(e.target.value)}
                    required
                    maxLength={1000}
                    placeholder="Enter constructive class teacher remark..."
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-9 items-center rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
                  >
                    {saving ? "Saving..." : "Save Remark Draft"}
                  </button>
                </div>
              </form>
            </TeacherSection>
          ) : null}

          <TeacherSection title="Homeroom Roster">
            <div data-slot="surface" className="overflow-x-auto rounded-[10px] border border-border bg-card">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Roll</th>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5">Latest Remark</th>
                    <th className="px-4 py-2.5 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.students.map((st) => (
                    <tr key={st.id} className="hover:bg-muted/30">
                      <td className="tabular-nums px-4 py-2.5 text-xs text-muted-foreground">
                        {st.rollNumber ?? "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-foreground">{st.name}</p>
                        <p className="tabular-nums text-[11px] text-muted-foreground">{st.admissionNumber}</p>
                      </td>
                      <td className="max-w-xs truncate px-4 py-2.5 text-xs text-muted-foreground">
                        {st.latestRemark ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link
                          href={`/portal/teacher/students/${st.id}`}
                          className="inline-flex items-center gap-0.5 text-xs font-medium text-primary hover:underline"
                        >
                          View <ChevronRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TeacherSection>
        </div>
      ) : null}
    </div>
  );
}
