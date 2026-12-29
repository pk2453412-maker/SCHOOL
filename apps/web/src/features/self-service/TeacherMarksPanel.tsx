"use client";

import {
  assessTeacherMark,
  teacherMarkStatuses,
  teacherMarksLocked,
  type TeacherMarkStatus,
} from "@arclivo/portal-core";
import { useCallback, useEffect, useMemo, useState } from "react";
import { portalApi } from "@arclivo/api-client";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@arclivo/ui";

type TeacherMarkExamination = {
  id: string;
  code: string;
  name: string;
  status: string;
  branch: { id: string; name: string };
  academicSession: { id: string; name: string };
};

type MarksStatus = TeacherMarkStatus;

type MarksRosterRow = {
  studentId: string;
  admissionNumber: string;
  examRollNumber: string | null;
  studentName: string;
  className: string;
  sectionName: string | null;
  obtainedMarks: number | null;
  attendanceStatus: MarksStatus;
  remarks: string | null;
  isLocked: boolean;
};

type MarksComponent = {
  id: string;
  code: string;
  name: string;
  maxMarks: number | string;
};

type MarksSubject = {
  academicClass: { id: string; name: string };
  subject: { id: string; code: string; name: string };
  components: MarksComponent[];
};

type SubmissionScope = {
  key: string;
  classSectionId: string | null;
  sectionName: string | null;
  teachingGroupId: string | null;
  teachingGroupName: string | null;
};

type MarksWorkspace = {
  examination: { id: string; code: string; name: string; status: string };
  subjects: MarksSubject[];
  activeComponentId: string | null;
  submissionStatus: string;
  submissionScopes: SubmissionScope[];
  activeSubmissionScope: string | null;
  roster: MarksRosterRow[];
};

type MarksDraft = {
  obtainedMarks: string;
  attendanceStatus: MarksStatus;
  remarks: string;
};

function getDefaultDraft(row: MarksRosterRow): MarksDraft {
  return {
    obtainedMarks: row.obtainedMarks === null ? "" : String(row.obtainedMarks),
    attendanceStatus: row.attendanceStatus,
    remarks: row.remarks ?? "",
  };
}

export function TeacherMarksPanel() {
  const [examinations, setExaminations] = useState<TeacherMarkExamination[]>([]);
  const [examinationId, setExaminationId] = useState("");
  const [componentId, setComponentId] = useState("");
  const [scopeKey, setScopeKey] = useState("");
  const [workspace, setWorkspace] = useState<MarksWorkspace | null>(null);
  const [drafts, setDrafts] = useState<Record<string, MarksDraft>>({});
  const [loadingExaminations, setLoadingExaminations] = useState(true);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const components = useMemo(
    () =>
      (workspace?.subjects ?? []).flatMap((subject) =>
        subject.components.map((component) => ({
          ...component,
          subjectName: subject.subject.name,
          className: subject.academicClass.name,
          academicClassId: subject.academicClass.id,
        })),
      ),
    [workspace?.subjects],
  );
  const activeComponent = components.find((component) => component.id === componentId);
  const submissionReadOnly = teacherMarksLocked(workspace?.submissionStatus);

  useEffect(() => {
    const controller = new AbortController();
    void portalApi
      .get<{ examinations: TeacherMarkExamination[] }>(
        "/api/v1/school/self-service/teacher/marks/examinations",
        { signal: controller.signal },
      )
      .then((result) => {
        if (controller.signal.aborted) return;
        setExaminations(result.examinations);
        setExaminationId((current) =>
          result.examinations.some((examination) => examination.id === current)
            ? current
            : (result.examinations[0]?.id ?? ""),
        );
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error ? cause.message : "Assigned examinations could not load.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingExaminations(false);
      });
    return () => controller.abort();
  }, []);

  const loadWorkspace = useCallback(
    async (signal?: AbortSignal) => {
      if (!examinationId) {
        setWorkspace(null);
        return;
      }

      setLoadingWorkspace(true);
      setError(null);
      const params = new URLSearchParams();
      if (componentId) params.set("componentId", componentId);
      if (scopeKey) params.set("scopeKey", scopeKey);
      const suffix = params.size > 0 ? `?${params.toString()}` : "";
      try {
        const result = await portalApi.get<MarksWorkspace>(
          `/api/v1/school/self-service/teacher/marks/${encodeURIComponent(examinationId)}${suffix}`,
          { signal },
        );
        if (signal?.aborted) return;
        setWorkspace(result);
        const sp =
          typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
        const reqClassId = sp?.get("classId") ?? "";
        const reqSectionId = sp?.get("sectionId") ?? "";
        const reqSubjectId = sp?.get("subjectId") ?? "";
        const allComps = result.subjects.flatMap((s) =>
          s.components.map((c) => ({
            id: c.id,
            academicClassId: s.academicClass.id,
            subjectId: s.subject.id,
          })),
        );
        const matchedComp =
          reqClassId && !componentId
            ? allComps.find(
                (c) =>
                  c.academicClassId === reqClassId &&
                  (!reqSubjectId || c.subjectId === reqSubjectId),
              )
            : null;
        const matchedScope =
          reqSectionId && !scopeKey
            ? result.submissionScopes.find((sc) => sc.classSectionId === reqSectionId)
            : null;

        if (matchedComp && matchedComp.id !== componentId) {
          setComponentId(matchedComp.id);
        } else if (
          !componentId &&
          result.activeComponentId &&
          result.activeComponentId !== componentId
        ) {
          setComponentId(result.activeComponentId);
        }
        if (matchedScope && matchedScope.key !== scopeKey) {
          setScopeKey(matchedScope.key);
        } else if (
          !scopeKey &&
          result.activeSubmissionScope &&
          result.activeSubmissionScope !== scopeKey
        ) {
          setScopeKey(result.activeSubmissionScope);
        }
        setDrafts(
          Object.fromEntries(result.roster.map((row) => [row.studentId, getDefaultDraft(row)])),
        );
      } catch (cause) {
        if (!signal?.aborted) {
          setWorkspace(null);
          setError(cause instanceof Error ? cause.message : "Marks workspace could not load.");
        }
      } finally {
        if (!signal?.aborted) setLoadingWorkspace(false);
      }
    },
    [componentId, examinationId, scopeKey],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => loadWorkspace(controller.signal));
    return () => controller.abort();
  }, [loadWorkspace]);

  function updateDraft(studentId: string, patch: Partial<MarksDraft>) {
    setDrafts((current) => ({
      ...current,
      [studentId]: { ...current[studentId], ...patch },
    }));
  }

  async function saveMarks(submitForReview: boolean) {
    if (!workspace || !activeComponent || !workspace.activeSubmissionScope) return;
    if (submissionReadOnly) return;
    const checks = workspace.roster
      .filter((row) => !row.isLocked)
      .map((row) => {
        const draft = drafts[row.studentId] ?? getDefaultDraft(row);
        return assessTeacherMark(
          draft.attendanceStatus,
          draft.obtainedMarks,
          Number(activeComponent.maxMarks),
        );
      });
    if (!checks.length || checks.some((mark) => mark.invalid)) {
      setError(
        "Check the marks. Use a value between zero and the maximum with up to two decimal places.",
      );
      return;
    }
    if (submitForReview && checks.some((mark) => !mark.complete)) {
      setError(
        "Record marks or an attendance status for every eligible student before submitting.",
      );
      return;
    }

    const selectedScope = workspace.submissionScopes.find(
      (scope) => scope.key === workspace.activeSubmissionScope,
    );
    if (!selectedScope) {
      setError("The selected class or teaching-group assignment is no longer available.");
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await portalApi.post(
        `/api/v1/school/self-service/teacher/marks/${encodeURIComponent(examinationId)}/bulk`,
        {
          componentId: activeComponent.id,
          academicClassId: activeComponent.academicClassId,
          classSectionId: selectedScope.classSectionId,
          teachingGroupId: selectedScope.teachingGroupId,
          submitForReview,
          entries: workspace.roster
            .filter((row) => !row.isLocked)
            .map((row) => {
              const draft = drafts[row.studentId] ?? getDefaultDraft(row);
              const obtainedMarks = assessTeacherMark(
                draft.attendanceStatus,
                draft.obtainedMarks,
                Number(activeComponent.maxMarks),
              ).value;
              return {
                studentId: row.studentId,
                obtainedMarks,
                attendanceStatus: draft.attendanceStatus,
                remarks: draft.remarks.trim() || null,
              };
            }),
        },
      );
      setNotice(submitForReview ? "Marks were submitted for review." : "Marks draft was saved.");
      await loadWorkspace();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Marks could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Assigned examinations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadingExaminations ? (
            <p role="status" className="text-muted-foreground text-sm">
              Loading assigned examinations…
            </p>
          ) : examinations.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No active examination assignment is available for marks entry.
            </p>
          ) : (
            <label className="grid max-w-xl gap-1 text-sm font-medium">
              Examination
              <select
                value={examinationId}
                onChange={(event) => {
                  setExaminationId(event.target.value);
                  setComponentId("");
                  setScopeKey("");
                  setWorkspace(null);
                }}
                className="border-input bg-background focus-visible:ring-ring min-h-10 rounded-md border px-3 focus-visible:ring-2 focus-visible:outline-none"
              >
                {examinations.map((examination) => (
                  <option key={examination.id} value={examination.id}>
                    {examination.name} · {examination.academicSession.name} ·{" "}
                    {examination.branch.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {workspace ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium">
                Subject assessment
                <select
                  value={componentId}
                  onChange={(event) => {
                    setComponentId(event.target.value);
                    setScopeKey("");
                  }}
                  className="border-input bg-background focus-visible:ring-ring min-h-10 rounded-md border px-3 focus-visible:ring-2 focus-visible:outline-none"
                >
                  {components.map((component) => (
                    <option key={component.id} value={component.id}>
                      {component.className} · {component.subjectName} · {component.name}
                    </option>
                  ))}
                </select>
              </label>
              {workspace.submissionScopes.length > 1 ? (
                <label className="grid gap-1 text-sm font-medium">
                  Assigned section or group
                  <select
                    value={workspace.activeSubmissionScope ?? ""}
                    onChange={(event) => setScopeKey(event.target.value)}
                    className="border-input bg-background focus-visible:ring-ring min-h-10 rounded-md border px-3 focus-visible:ring-2 focus-visible:outline-none"
                  >
                    {workspace.submissionScopes.map((scope) => (
                      <option key={scope.key} value={scope.key}>
                        {scope.sectionName ?? "All assigned sections"}
                        {scope.teachingGroupName ? ` · ${scope.teachingGroupName}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="text-sm">
              {notice}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {workspace ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2">
              <span>Marks register</span>
              <span className="text-muted-foreground text-sm font-normal">
                Submission: {workspace.submissionStatus.replaceAll("_", " ")}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {loadingWorkspace ? (
              <p role="status" className="text-muted-foreground text-sm">
                Loading assigned students…
              </p>
            ) : workspace.roster.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No eligible students are assigned to this assessment scope.
              </p>
            ) : (
              <>
                <div className="space-y-3">
                  {workspace.roster.map((row, rowIndex) => {
                    const draft = drafts[row.studentId] ?? getDefaultDraft(row);
                    const marksUnavailable =
                      row.isLocked || draft.attendanceStatus !== "PRESENT" || saving;
                    return (
                      <fieldset
                        key={row.studentId}
                        disabled={row.isLocked || submissionReadOnly || saving}
                        className="border-border grid gap-3 rounded-md border p-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(8rem,0.7fr)_minmax(9rem,0.8fr)]"
                      >
                        <legend className="sr-only">
                          Marks for {row.studentName} {row.admissionNumber}
                        </legend>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{row.studentName}</p>
                          <p className="text-muted-foreground text-xs">
                            {row.admissionNumber}
                            {row.examRollNumber ? ` · Roll ${row.examRollNumber}` : ""}
                            {row.sectionName ? ` · ${row.sectionName}` : ""}
                            {row.isLocked ? " · Locked" : ""}
                          </p>
                        </div>
                        <label className="grid gap-1 text-xs font-medium">
                          Attendance
                          <select
                            value={draft.attendanceStatus}
                            onChange={(event) => {
                              const attendanceStatus = event.target.value as MarksStatus;
                              updateDraft(row.studentId, {
                                attendanceStatus,
                                ...(attendanceStatus === "PRESENT" ? {} : { obtainedMarks: "" }),
                              });
                            }}
                            className="border-input bg-background focus-visible:ring-ring min-h-9 rounded-md border px-2 focus-visible:ring-2 focus-visible:outline-none"
                          >
                            {Object.entries(teacherMarkStatuses).map(([status, label]) => (
                              <option key={status} value={status}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="grid gap-1 text-xs font-medium">
                          Marks / {activeComponent ? Number(activeComponent.maxMarks) : ""}
                          <Input
                            type="number"
                            min={0}
                            max={activeComponent ? Number(activeComponent.maxMarks) : undefined}
                            step="0.01"
                            data-marks-row-index={rowIndex}
                            value={draft.obtainedMarks}
                            disabled={marksUnavailable}
                            onKeyDown={(event) => {
                              if (
                                event.key === "Enter" ||
                                event.key === "ArrowDown" ||
                                event.key === "ArrowUp"
                              ) {
                                event.preventDefault();
                                const delta = event.key === "ArrowUp" ? -1 : 1;
                                const next = document.querySelector<HTMLInputElement>(
                                  `input[data-marks-row-index="${rowIndex + delta}"]:not(:disabled)`,
                                );
                                next?.focus();
                                next?.select();
                              }
                            }}
                            onChange={(event) =>
                              updateDraft(row.studentId, { obtainedMarks: event.target.value })
                            }
                          />
                        </label>
                        <label className="grid gap-1 text-xs font-medium sm:col-span-3">
                          Remarks
                          <Input
                            maxLength={300}
                            value={draft.remarks}
                            onChange={(event) =>
                              updateDraft(row.studentId, { remarks: event.target.value })
                            }
                          />
                        </label>
                      </fieldset>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={
                      saving ||
                      submissionReadOnly ||
                      !activeComponent ||
                      !workspace.activeSubmissionScope ||
                      workspace.roster.every((row) => row.isLocked)
                    }
                    onClick={() => void saveMarks(false)}
                  >
                    {saving ? "Saving…" : "Save draft"}
                  </Button>
                  <Button
                    type="button"
                    disabled={
                      saving ||
                      submissionReadOnly ||
                      !activeComponent ||
                      !workspace.activeSubmissionScope ||
                      workspace.roster.every((row) => row.isLocked)
                    }
                    onClick={() => void saveMarks(true)}
                  >
                    {saving ? "Submitting…" : "Submit for review"}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
