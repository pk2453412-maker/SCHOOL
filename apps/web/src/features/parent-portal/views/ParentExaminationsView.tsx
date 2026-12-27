"use client";
import {
  parentExam,
  parentResultScore,
  parentScoreText,
  studentSchoolDate,
  studentScore,
} from "@arclivo/portal-core";
import { AcademicSession, type SessionOption } from "../ParentAcademicTools";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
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

type ExamPayload = {
  academicSessionId: string | null;
  availableSessions: SessionOption[];
  examinations: Array<{
    id: string;
    name: string;
    code: string;
    status: string;
    termName: string | null;
    examTypeName: string | null;
    startDate: string;
    endDate: string;
    instructions: string | null;
    schedules: Array<{
      id: string;
      subjectName: string;
      subjectCode: string;
      examDate: string;
      startMinute: number;
      endMinute: number;
      roomName: string | null;
    }>;
    admitCard: { id: string; cardNumber: string; downloadUrl: string } | null;
    publishedResult: {
      status?: string;
      obtainedMarksTotal: number;
      maxMarksTotal: number;
      percentage: number;
      overallGrade: string | null;
      subjectResults: Array<{
        subjectId: string;
        status?: string;
        isMissingAssessment?: boolean;
        subjectName: string;
        obtainedMarks: number;
        maxMarks: number;
        grade: string | null;
      }>;
    } | null;
    reportCard: {
      id: string;
      reportCardNumber: string;
      issuedAt: string;
      pdfUrl: string;
    } | null;
  }>;
};

function fmtMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function ParentExaminationsView() {
  const { t, locale } = useParentT();
  const { activeChild, parentContext } = useParentContext();
  const [sessionId, setSession] = useState("");
  const [options, setOptions] = useState<SessionOption[]>([]);
  const [data, setData] = useState<ExamPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (!activeChild || !activeChild.permissions.academics) {
      void Promise.resolve().then(() => {
        if (signal.aborted) return;
        setData(null);
        setLoading(false);
        setError(false);
      });
      return () => controller.abort();
    }

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      portalApi
        .get<ExamPayload>(
          `/api/v1/school/self-service/parent/examinations?studentId=${encodeURIComponent(activeChild.id)}${sessionId ? "&academicSessionId=" + encodeURIComponent(sessionId) : ""}`,
          { signal },
        )
        .then((payload) => {
          if (!signal.aborted) {
            setData(payload);
            setOptions(payload.availableSessions ?? []);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setData(null);
            setError(true);
            setLoading(false);
          }
        });
    });

    return () => controller.abort();
  }, [activeChild, reloadTick, sessionId]);

  const [selectedId, selectExam] = useState<string | null>(null);
  const activeExam = parentExam(
    data?.examinations ?? [],
    selectedId,
    studentSchoolDate(new Date(), parentContext?.schoolTimezone),
  );
  const comparableTrend = useMemo(() => {
    return (data?.examinations ?? []).filter(
      (e) => e.publishedResult && parentResultScore(e.publishedResult).percentage !== null,
    );
  }, [data?.examinations]);

  if (!activeChild || !activeChild.permissions.academics) {
    return (
      <div className="space-y-5">
        <ParentPageHeader title={t("Examinations & Results")} />
        <ParentSection title="Academic access unavailable">
          <ParentEmptyState
            title="Examination access is not enabled for this child"
            description="Contact the school office to verify guardian academic permissions."
          />
        </ParentSection>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ParentPageHeader
        title={t("Examinations & Results")}
        subtitle={`Published schedules, admit cards, marks, and official report cards for ${activeChild.name}.`}
      />

      <AcademicSession
        options={options}
        selected={sessionId || data?.academicSessionId || ""}
        onChange={(id) => {
          setLoading(true);
          setSession(id);
          selectExam(null);
        }}
      />
      {loading ? (
        <ParentSection title="Examinations">
          <ParentSkeleton rows={5} />
        </ParentSection>
      ) : error ? (
        <ParentSection title="Examinations">
          <ParentErrorState message="Could not load examinations and results." onRetry={retry} />
        </ParentSection>
      ) : !data || data.examinations.length === 0 ? (
        <ParentSection title="Examinations">
          <ParentEmptyState
            title="No published examinations yet"
            description="Schedules, admit cards, and published results appear here once released by the school."
          />
        </ParentSection>
      ) : (
        <div className="space-y-5">
          <div className="parent-academic-tabs" aria-label={t("Select Examination")} role="group">
            {data.examinations.map((exam) => (
              <button
                type="button"
                key={exam.id}
                aria-pressed={activeExam?.id === exam.id}
                onClick={() => selectExam(exam.id)}
              >
                {exam.name}
              </button>
            ))}
          </div>
          {data.examinations
            .filter((exam) => exam.id === activeExam?.id)
            .map((exam) => (
              <ParentSection
                key={exam.id}
                title={exam.name}
                meta={`${formatParentDate(exam.startDate, locale)} – ${formatParentDate(exam.endDate, locale)}${
                  exam.termName ? ` · ${exam.termName}` : ""
                }`}
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    {exam.admitCard ? (
                      <a
                        href={exam.admitCard.downloadUrl}
                        className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium"
                      >
                        <FileSpreadsheet className="text-primary size-3.5" aria-hidden="true" />
                        {t("Admit Card")}
                        <Download className="text-muted-foreground size-3" aria-hidden="true" />
                      </a>
                    ) : null}
                    {exam.reportCard ? (
                      <a
                        href={exam.reportCard.pdfUrl}
                        className="bg-primary text-primary-foreground inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium hover:opacity-90"
                      >
                        <FileText className="size-3.5" aria-hidden="true" />
                        {t("Report Card")}
                        <Download className="size-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                }
              >
                <div className="space-y-4">
                  {exam.publishedResult ? (
                    <div className="space-y-3">
                      <div className="border-border flex flex-wrap items-baseline justify-between gap-2 border-b pb-2.5">
                        <ParentStatusIndicator label={t("Published Results")} tone="success" />
                        <div className="text-foreground text-sm font-semibold tabular-nums">
                          {parentScoreText(parentResultScore(exam.publishedResult))}
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-border text-muted-foreground border-b">
                              <th className="py-1.5 font-medium">Subject</th>
                              <th className="py-1.5 text-right font-medium">Marks</th>
                              <th className="py-1.5 text-right font-medium">Grade</th>
                            </tr>
                          </thead>
                          <tbody className="divide-border divide-y">
                            {exam.publishedResult.subjectResults.map((sr) => {
                              const score = studentScore({ ...sr, id: sr.subjectId });
                              return (
                                <tr key={sr.subjectId}>
                                  <td className="py-3 font-medium">
                                    {sr.subjectName}
                                    {score.progress !== null && (
                                      <div className="bg-muted mt-1 h-1.5 max-w-48 overflow-hidden rounded-full">
                                        <div
                                          className="bg-primary h-full"
                                          style={{ width: 100 * score.progress + "%" }}
                                        />
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2 text-right tabular-nums">
                                    {score.marks ?? t(score.label)}
                                  </td>
                                  <td className="text-muted-foreground py-2 text-right">
                                    {score.grade ?? "—"}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}

                  {exam.schedules.length > 0 ? (
                    <div className="space-y-2">
                      <h3 className="text-muted-foreground text-xs font-semibold">Schedule</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[480px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-border text-muted-foreground border-b">
                              <th className="py-1.5 font-medium">Date</th>
                              <th className="py-1.5 font-medium">Time</th>
                              <th className="py-1.5 font-medium">Subject</th>
                              <th className="py-1.5 font-medium">Room</th>
                            </tr>
                          </thead>
                          <tbody className="divide-border divide-y">
                            {exam.schedules.map((s) => (
                              <tr key={s.id}>
                                <td className="text-foreground py-2 tabular-nums">
                                  {formatParentDate(s.examDate, locale)}
                                </td>
                                <td className="text-muted-foreground py-2 tabular-nums">
                                  {fmtMinutes(s.startMinute)}–{fmtMinutes(s.endMinute)}
                                </td>
                                <td className="text-foreground py-2 font-medium">
                                  {s.subjectName}
                                </td>
                                <td className="text-muted-foreground py-2">{s.roomName ?? "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : !exam.publishedResult ? (
                    <ParentEmptyState
                      title="Schedule details pending"
                      description="Timetable entries for this examination have not been published yet."
                    />
                  ) : null}
                </div>
              </ParentSection>
            ))}
          {/* Show trend comparison ONLY when at least 2 published examinations exist */}
          {comparableTrend.length >= 2 ? (
            <ParentSection
              title="Performance Across Published Examinations"
              meta="Percentage trend across comparable published examinations"
            >
              <div className="space-y-3">
                {comparableTrend.map((exam) => {
                  const pct = exam.publishedResult!.percentage;
                  return (
                    <div key={exam.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-foreground truncate font-medium">{exam.name}</span>
                        <span className="text-muted-foreground shrink-0 tabular-nums">
                          {pct.toFixed(1)}%
                          {exam.publishedResult?.overallGrade
                            ? ` · ${exam.publishedResult.overallGrade}`
                            : ""}
                        </span>
                      </div>
                      <div
                        className="bg-muted h-2 w-full overflow-hidden rounded-full"
                        role="progressbar"
                        aria-label={`${exam.name} score percentage`}
                        aria-valuenow={Math.round(pct)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className="bg-primary h-full rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </ParentSection>
          ) : null}
        </div>
      )}
    </div>
  );
}
