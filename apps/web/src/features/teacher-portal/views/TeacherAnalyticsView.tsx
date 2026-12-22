"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import { teacherWebApi, type TeacherAnalyticsResponse } from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherMetric,
  TeacherPageHeader,
  TeacherSection,
  useTeacherT,
} from "../TeacherPrimitives";

export function TeacherAnalyticsView() {
  const { t } = useTeacherT();
  const [data, setData] = useState<TeacherAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await teacherWebApi.analytics(signal);
      setData(payload);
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
        title={t("Student Performance")}
        subtitle={t("Subject-wise exam averages, syllabus and assignment completion")}
      />

      {loading && !data ? (
        <TeacherLoadingState rows={4} />
      ) : error && !data ? (
        <TeacherErrorState message={error} onRetry={() => void load()} />
      ) : data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TeacherMetric
              label="Attendance Rate"
              value={data.attendanceRatePercent !== null ? `${data.attendanceRatePercent}%` : "—"}
              tone="accent"
            />
            <TeacherMetric label="Assignments" value={data.assignmentCompletion.total} />
            <TeacherMetric label="Submitted" value={data.assignmentCompletion.submitted} tone="accent" />
            <TeacherMetric label="Graded" value={data.assignmentCompletion.graded} tone="success" />
          </div>

          <TeacherSection title="Subject-Wise Progress">
            {data.subjects.length === 0 ? (
              <TeacherEmptyState
                icon={<BarChart3 className="size-4.5" aria-hidden="true" />}
                title="No subject analytics recorded yet"
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {data.subjects.map((sub) => (
                  <div
                    key={`${sub.academicClassId}:${sub.subjectId}`}
                    data-slot="surface"
                    className="space-y-3 rounded-[10px] border border-border bg-card p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{sub.subjectName}</p>
                      <p className="text-xs text-muted-foreground">{sub.className}</p>
                    </div>
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Average Exam Score</span>
                          <span className="tabular-nums font-medium text-foreground">
                            {sub.averageExamPercentage !== null ? `${sub.averageExamPercentage}%` : "—"}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary transition-[width]"
                            style={{ width: `${Math.min(100, Math.max(0, sub.averageExamPercentage ?? 0))}%` }}
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Syllabus Completion</span>
                          <span className="tabular-nums font-medium text-foreground">
                            {sub.syllabusCompletionPercentage !== null ? `${sub.syllabusCompletionPercentage}%` : "—"}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-[var(--success)] transition-[width]"
                            style={{ width: `${Math.min(100, Math.max(0, sub.syllabusCompletionPercentage ?? 0))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TeacherSection>
        </div>
      ) : null}
    </div>
  );
}
