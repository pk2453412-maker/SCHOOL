"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";

type EmployeeTask = {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  dueAt: string | null;
  completedAt: string | null;
};

export function EmployeeTasksPanel() {
  const [tasks, setTasks] = useState<EmployeeTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    const payload = await portalApi.get<{ tasks: EmployeeTask[] }>(
      "/api/v1/school/self-service/employee/tasks",
      { signal },
    );
    setTasks(Array.isArray(payload.tasks) ? payload.tasks : []);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Assigned tasks could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  async function updateTask(task: EmployeeTask, status: "IN_PROGRESS" | "COMPLETED") {
    setUpdatingId(task.id);
    setError(null);
    setNotice(null);
    try {
      await portalApi.patch(
        "/api/v1/school/self-service/employee/tasks/" + encodeURIComponent(task.id),
        { status },
      );
      setNotice(status === "COMPLETED" ? "Task marked complete." : "Task started.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Task could not be updated.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Assigned tasks</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading assigned tasks…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="text-primary text-sm">
            {notice}
          </p>
        ) : null}
        {!loading && !error && tasks.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No tasks are assigned to your employee record.
          </p>
        ) : null}
        <ul className="divide-border divide-y">
          {tasks.map((task) => (
            <li key={task.id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-medium">{task.title}</p>
                  {task.description ? (
                    <p className="text-muted-foreground text-sm">{task.description}</p>
                  ) : null}
                  <p className="text-muted-foreground text-xs">
                    {task.priority} · {task.status.replaceAll("_", " ")}
                    {task.dueAt ? (
                      <>
                        {" "}
                        · Due{" "}
                        <time dateTime={task.dueAt}>
                          {new Date(task.dueAt).toLocaleDateString()}
                        </time>
                      </>
                    ) : null}
                  </p>
                </div>
                {task.status !== "COMPLETED" && task.status !== "CANCELLED" ? (
                  <div className="flex gap-2">
                    {task.status === "OPEN" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={updatingId !== null}
                        onClick={() => void updateTask(task, "IN_PROGRESS")}
                      >
                        {updatingId === task.id ? "Saving…" : "Start"}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      disabled={updatingId !== null}
                      onClick={() => void updateTask(task, "COMPLETED")}
                    >
                      {updatingId === task.id ? "Saving…" : "Complete"}
                    </Button>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
