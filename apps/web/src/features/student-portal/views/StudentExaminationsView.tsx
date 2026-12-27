"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, Eye, FileText } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import { formatMinutesToTime, formatShortDate } from "../student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentPageHeader,
  StudentSection,
  StudentSkeleton,
  StudentTabs,
  useStudentAccess,
  useStudentT,
} from "../StudentPrimitives";

interface ExamRow {
  id: string;
  name: string;
  code: string;
  status: string;
  bucket: "UPCOMING" | "ACTIVE" | "COMPLETED";
  startDate: string;
  endDate: string;
  termName: string | null;
  instructions: string | null;
  seatNumber: string | null;
  seatHall: string | null;
  eligible: boolean;
  hasPublishedResult: boolean;
  admitCard: { id: string; cardNumber: string; pdfUrl: string } | null;
  schedule: Array<{
    id: string;
    subjectName: string;
    subjectCode: string;
    examDate: string;
    startMinute: number;
    endMinute: number;
    durationMinutes: number;
    roomName: string | null;
    roomCode: string | null;
    instructions?: string | null;
  }>;
  preparation?: {
    syllabuses: Array<{ id: string; title: string; subjectName: string; chapters: Array<{ id: string; chapterNumber: number; title: string }> }>;
    materials: Array<{ id: string; title: string; materialKind: string; fileAssetId: string | null }>;
    practiceQuizzes: Array<{ id: string; title: string; durationMinutes: number; maxMarks: number }>;
  };
}

export function StudentExaminationsView() {
  const { canViewResults } = useStudentAccess();
  const { t, locale } = useStudentT();
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"upcoming" | "completed">("upcoming");
  const [previewPdf, setPreviewPdf] = useState<{ title: string; url: string } | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await portalApi.get<{ examinations: ExamRow[] }>(
        "/api/v1/school/self-service/student/examinations",
        { signal },
      );
      setExams(Array.isArray(payload.examinations) ? payload.examinations : []);
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load examinations.");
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

  const upcomingExams = useMemo(
    () => exams.filter((e) => e.bucket === "UPCOMING" || e.bucket === "ACTIVE"),
    [exams],
  );
  const completedExams = useMemo(
    () => exams.filter((e) => e.bucket === "COMPLETED"),
    [exams],
  );

  const visible = tab === "upcoming" ? upcomingExams : completedExams;

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("Examinations")}
        subtitle="Published examination datesheets, syllabus, preparation resources, hall details, and admit cards."
        action={
          <Link
            href="/portal/student/quizzes"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {t("Online Quizzes")}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <StudentTabs
        label="Examinations filter"
        value={tab}
        onChange={setTab}
        items={[
          { value: "upcoming", label: "Upcoming & active", count: upcomingExams.length },
          { value: "completed", label: "Completed", count: completedExams.length },
        ]}
      />

      {loading ? (
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
          <StudentSkeleton rows={4} />
        </div>
      ) : error ? (
        <StudentErrorState message={error} onRetry={() => void load()} />
      ) : visible.length === 0 ? (
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
          <StudentEmptyState
            title={tab === "upcoming" ? t("No upcoming examinations") : "No completed examinations yet"}
            description="Only published examination schedules for your class are shown."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((exam) => {
            const hasPrep =
              Boolean(exam.preparation?.syllabuses.length) ||
              Boolean(exam.preparation?.materials.length) ||
              Boolean(exam.preparation?.practiceQuizzes.length);

            return (
              <StudentSection
                key={exam.id}
                title={exam.name}
                meta={[
                  `${formatShortDate(exam.startDate, locale)} – ${formatShortDate(exam.endDate, locale)}`,
                  exam.termName,
                  exam.seatHall ? `Hall: ${exam.seatHall}` : null,
                  exam.seatNumber ? `Seat: ${exam.seatNumber}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusIndicator
                      label={
                        exam.bucket === "ACTIVE"
                          ? "In progress"
                          : exam.bucket === "COMPLETED"
                            ? "Completed"
                            : "Scheduled"
                      }
                      tone={
                        exam.bucket === "ACTIVE"
                          ? "warning"
                          : exam.bucket === "COMPLETED"
                            ? "success"
                            : "accent"
                      }
                    />
                    {exam.admitCard ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setPreviewPdf({ title: `Admit card · ${exam.name}`, url: exam.admitCard!.pdfUrl })}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          <Eye className="size-3.5" aria-hidden="true" />
                          Preview
                        </button>
                        <a
                          href={exam.admitCard.pdfUrl}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          <Download className="size-3.5" aria-hidden="true" />
                          Admit card
                        </a>
                      </>
                    ) : null}
                  </div>
                }
              >
                {exam.instructions ? (
                  <p className="mb-3 rounded-md border border-border bg-[var(--student-surface-subtle)] px-3 py-2 text-xs text-muted-foreground">
                    {exam.instructions}
                  </p>
                ) : null}

                {exam.schedule.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Detailed subject timetable has not been published yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[460px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-xs text-muted-foreground">
                          <th className="pb-2 font-medium">Subject</th>
                          <th className="pb-2 font-medium">Date</th>
                          <th className="pb-2 font-medium">Time</th>
                          <th className="pb-2 font-medium">Room</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {exam.schedule.map((sc) => (
                          <tr key={sc.id}>
                            <td className="py-2.5 font-medium text-foreground">{sc.subjectName}</td>
                            <td className="tabular-nums py-2.5 text-muted-foreground">
                              {formatShortDate(sc.examDate, locale)}
                            </td>
                            <td className="tabular-nums py-2.5 text-muted-foreground">
                              {formatMinutesToTime(sc.startMinute)} – {formatMinutesToTime(sc.endMinute)}
                            </td>
                            <td className="py-2.5 text-muted-foreground">
                              {sc.roomName ?? sc.roomCode ?? "TBA"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {hasPrep ? (
                  <div className="mt-4 space-y-3 border-t border-border pt-3.5 text-xs">
                    <p className="font-semibold text-foreground">Preparation resources</p>
                    <div className="grid gap-3 md:grid-cols-2">
                      {exam.preparation!.syllabuses.length > 0 ? (
                        <div className="space-y-1">
                          <p className="font-medium text-muted-foreground">Published syllabus</p>
                          <ul className="space-y-1">
                            {exam.preparation!.syllabuses.map((sy) => (
                              <li key={sy.id} className="text-foreground">
                                <span className="font-medium">{sy.subjectName}:</span>{" "}
                                {sy.chapters.map((c) => c.title).join(", ") || sy.title}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {exam.preparation!.materials.length > 0 ? (
                        <div className="space-y-1">
                          <p className="font-medium text-muted-foreground">Revision materials</p>
                          <ul className="space-y-1">
                            {exam.preparation!.materials.slice(0, 6).map((mat) => (
                              <li key={mat.id} className="flex items-center gap-1.5">
                                <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                                <a
                                  href={`/api/v1/school/lms/materials/${encodeURIComponent(mat.id)}/stream`}
                                  className="truncate font-medium text-primary hover:underline"
                                >
                                  {mat.title}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {canViewResults && exam.hasPublishedResult ? (
                  <div className="mt-3 border-t border-border pt-3">
                    <Link
                      href={`/portal/student/results?exam=${encodeURIComponent(exam.id)}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      {t("View published results")}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ) : null}
              </StudentSection>
            );
          })}
        </div>
      )}

      {/* Official PDF Preview Modal (never inverted in dark mode) */}
      <Dialog open={Boolean(previewPdf)} onOpenChange={(open) => { if (!open) setPreviewPdf(null); }}>
        <DialogContent className="student-theme max-w-4xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-6">{previewPdf?.title}</DialogTitle>
          </DialogHeader>
          {previewPdf ? (
            <div className="space-y-3">
              <iframe
                title={previewPdf.title}
                src={previewPdf.url}
                className="h-[72vh] w-full rounded-md border border-border bg-white"
              />
              <div className="flex justify-end">
                <a
                  href={previewPdf.url}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                >
                  <Download className="size-4" aria-hidden="true" />
                  Download official PDF
                </a>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
