"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, FileSpreadsheet, GraduationCap } from "lucide-react";
import { teacherWebApi, type TeacherMarksExamItem } from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  TeacherStatusIndicator,
  useTeacherT,
} from "../TeacherPrimitives";

export function TeacherExaminationsView() {
  const { t } = useTeacherT();
  const [exams, setExams] = useState<TeacherMarksExamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await teacherWebApi.marksExaminations(signal);
      setExams(Array.isArray(payload.examinations) ? payload.examinations : []);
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

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Examinations")}
        subtitle={t("View exam schedules, assigned subjects and marks entry")}
        action={
          <Link
            href="/portal/teacher/marks"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            <FileSpreadsheet className="size-3.5" aria-hidden="true" />
            {t("Marks Entry")}
          </Link>
        }
      />

      {loading && exams.length === 0 ? (
        <TeacherLoadingState rows={4} />
      ) : error && exams.length === 0 ? (
        <TeacherErrorState message={error} onRetry={() => void load()} />
      ) : exams.length === 0 ? (
        <TeacherEmptyState
          icon={<GraduationCap className="size-4.5" aria-hidden="true" />}
          title="No examinations assigned yet"
          description="Upcoming examinations assigned to your classes and subjects will appear here."
        />
      ) : (
        <div
          data-slot="surface"
          className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card"
        >
          {exams.map((exam) => (
            <Link
              key={exam.id}
              href="/portal/teacher/marks"
              className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">{exam.name}</p>
                  <TeacherStatusIndicator
                    label={exam.status.replace(/_/g, " ")}
                    tone={exam.status === "PUBLISHED" ? "success" : "accent"}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {[exam.code, exam.academicSession?.name, exam.branch?.name, exam.startDate]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
                {t("Enter Marks")}
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
