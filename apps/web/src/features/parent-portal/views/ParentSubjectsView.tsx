"use client";
import { AcademicSession, type SessionOption } from "../ParentAcademicTools";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ClipboardList, FolderOpen, MessageCircle } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentMetric,
  ParentPageHeader,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type AcademicsOverviewPayload = {
  studentId: string;
  academicSessionId: string | null;
  availableSessions: SessionOption[];
  subjects: Array<{
    id: string;
    name: string;
    code: string;
    teacherName: string | null;
    syllabusCompletionPercent: number | null;
    latestPercentage: number | null;
    latestGrade: string | null;
  }>;
  assignmentStats: {
    total: number;
    submitted: number;
    reviewed: number;
    overdue: number;
  };
  recentRemarks: Array<{
    id: string;
    role: string;
    text: string;
  }>;
};

export function ParentSubjectsView() {
  const { t } = useParentT();
  const { activeChild } = useParentContext();
  const [sessionId, setSession] = useState("");
  const [options, setOptions] = useState<SessionOption[]>([]);
  const [data, setData] = useState<AcademicsOverviewPayload | null>(null);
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
        .get<AcademicsOverviewPayload>(
          `/api/v1/school/self-service/parent/academics?studentId=${encodeURIComponent(activeChild.id)}${sessionId ? "&academicSessionId=" + encodeURIComponent(sessionId) : ""}`,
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

  if (!activeChild || !activeChild.permissions.academics) {
    return (
      <div className="space-y-5">
        <ParentPageHeader title={t("Subjects & Syllabus")} />
        <ParentSection title="Academic access unavailable">
          <ParentEmptyState
            title="Academic access is not enabled for this child"
            description="Contact the school office to verify guardian academic permissions."
          />
        </ParentSection>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ParentPageHeader
        title={t("Subjects & Syllabus")}
        subtitle={`${activeChild.name}${activeChild.className ? ` · Class ${activeChild.className}${activeChild.sectionName ? `–${activeChild.sectionName}` : ""}` : ""}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/portal/parent/homework"
              className="border-border bg-card text-foreground hover:bg-muted inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium"
            >
              <ClipboardList className="text-primary size-3.5" aria-hidden="true" />
              Homework
            </Link>
            <Link
              href="/portal/parent/learning"
              className="border-border bg-card text-foreground hover:bg-muted inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium"
            >
              <FolderOpen className="text-primary size-3.5" aria-hidden="true" />
              Resources
            </Link>
          </div>
        }
      />

      <AcademicSession
        options={options}
        selected={sessionId || data?.academicSessionId || ""}
        onChange={(id) => {
          setLoading(true);
          setSession(id);
        }}
      />
      <section aria-label="Homework summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <ParentMetric
          label="Enrolled Subjects"
          value={data ? data.subjects.length : null}
          loading={loading}
          error={error}
          onRetry={retry}
        />
        <ParentMetric
          label="Assignments"
          value={data ? data.assignmentStats.total : null}
          meta={data ? `${data.assignmentStats.submitted} submitted` : undefined}
          loading={loading}
          error={error}
          onRetry={retry}
        />
        <ParentMetric
          label="Reviewed"
          value={data ? data.assignmentStats.reviewed : null}
          tone="success"
          loading={loading}
          error={error}
          onRetry={retry}
        />
        <ParentMetric
          label="Overdue"
          value={data ? data.assignmentStats.overdue : null}
          tone={data && data.assignmentStats.overdue > 0 ? "warning" : "default"}
          loading={loading}
          error={error}
          onRetry={retry}
        />
      </section>

      <ParentSection
        title="Assigned Subjects"
        meta="Syllabus progress reflects teacher-recorded completion only"
      >
        {loading ? (
          <ParentSkeleton rows={5} />
        ) : error ? (
          <ParentErrorState
            message="Could not load subjects and syllabus progress."
            onRetry={retry}
          />
        ) : !data || data.subjects.length === 0 ? (
          <ParentEmptyState
            title="No subjects assigned yet"
            description="Subjects appear here once teachers and academic assignments are published for this enrollment."
          />
        ) : (
          <div className="divide-border divide-y">
            {data.subjects.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="bg-accent text-accent-foreground mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md">
                    <BookOpen className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-foreground truncate text-sm font-semibold">{sub.name}</p>
                      {sub.code ? (
                        <span className="text-muted-foreground text-[11px] font-medium">
                          {sub.code}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-muted-foreground truncate text-xs">
                      {sub.teacherName ?? "Teacher not assigned"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 sm:shrink-0">
                  {sub.syllabusCompletionPercent !== null ? (
                    <div className="w-36 space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-muted-foreground">Syllabus</span>
                        <span className="text-foreground font-medium tabular-nums">
                          {Math.round(sub.syllabusCompletionPercent)}%
                        </span>
                      </div>
                      <div
                        className="bg-muted h-1.5 w-full overflow-hidden rounded-full"
                        role="progressbar"
                        aria-label={`${sub.name} syllabus completion`}
                        aria-valuenow={Math.round(sub.syllabusCompletionPercent)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className="bg-primary h-full rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(0, sub.syllabusCompletionPercent))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ) : (
                    <span className="text-muted-foreground text-xs">Syllabus pending</span>
                  )}

                  <div className="min-w-20 text-right">
                    {sub.latestPercentage !== null ? (
                      <ParentStatusIndicator
                        label={`${sub.latestPercentage.toFixed(0)}%${sub.latestGrade ? ` · ${sub.latestGrade}` : ""}`}
                        tone="accent"
                      />
                    ) : (
                      <span className="text-muted-foreground text-xs">No result</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </ParentSection>

      {data && data.recentRemarks.length > 0 ? (
        <ParentSection
          title="Recent Teacher Remarks"
          actionLabel="Message teacher"
          actionHref="/portal/parent/messages"
        >
          <ul className="divide-border divide-y">
            {data.recentRemarks.map((r) => (
              <li key={r.id} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
                <MessageCircle className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-foreground text-sm">{r.text}</p>
                  <p className="text-muted-foreground text-[11px] font-medium">
                    {r.role.replace(/_/g, " ")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </ParentSection>
      ) : null}
    </div>
  );
}
