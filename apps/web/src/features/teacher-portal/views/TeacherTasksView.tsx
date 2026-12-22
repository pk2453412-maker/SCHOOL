"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, ClipboardList } from "lucide-react";
import {
  mapTeacherTaskRouteToWeb,
  teacherWebApi,
  type TeacherTasksResponse,
} from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  TeacherStatusIndicator,
  useTeacherT,
} from "../TeacherPrimitives";

const CATEGORIES = ["ALL", "ATTENDANCE", "HOMEWORK", "MARKS", "LESSON_PLAN", "LEAVE", "MEETING"] as const;

export function TeacherTasksView() {
  const { t } = useTeacherT();
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number]>("ALL");
  const [data, setData] = useState<TeacherTasksResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await teacherWebApi.tasks(signal);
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

  const tasks = (data?.tasks ?? []).filter((task) => filter === "ALL" || task.category === filter);

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("My Tasks")}
        subtitle={t("Prioritized teaching actions awaiting your attention")}
      />

      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`min-h-8 rounded-full border px-3 text-xs font-medium transition-colors ${
              filter === cat
                ? "border-primary bg-[var(--accent)] text-primary"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {cat === "ALL" ? t("All") : cat.replace(/_/g, " ")}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <TeacherLoadingState rows={4} />
      ) : error && !data ? (
        <TeacherErrorState message={error} onRetry={() => void load()} />
      ) : tasks.length === 0 ? (
        <TeacherEmptyState
          icon={<ClipboardList className="size-4.5" aria-hidden="true" />}
          title={t("No pending work right now")}
        />
      ) : (
        <div
          data-slot="surface"
          className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card"
        >
          {tasks.map((task) => (
            <Link
              key={task.id}
              href={mapTeacherTaskRouteToWeb(task.route)}
              className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{task.title}</p>
                  <TeacherStatusIndicator
                    label={task.priority}
                    tone={task.priority === "HIGH" ? "warning" : "accent"}
                  />
                </div>
                <p className="text-xs text-muted-foreground">{task.subtitle}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                {task.dueDate ? <span className="tabular-nums">{task.dueDate}</span> : null}
                <ChevronRight className="size-4" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
