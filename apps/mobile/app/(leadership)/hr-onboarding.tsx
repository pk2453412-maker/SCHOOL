import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Circle } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";

interface OnboardingTaskItem {
  id: string;
  title: string;
  is_completed: boolean;
  evidence_note?: string | null;
}

interface OnboardingRow {
  onboarding_id: string;
  status: string;
  started_at?: string | null;
  completed_at?: string | null;
  employee_id: string;
  employee_code?: string | null;
  display_name?: string | null;
  total_tasks: number;
  completed_tasks: number;
  tasks?: OnboardingTaskItem[];
}

export default function HrOnboardingScreen() {
  const { colors, spacing } = useAppTheme();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const q = useQuery({
    queryKey: ["hr-onboarding"],
    queryFn: ({ signal }) =>
      mobileApi.get<{ items: OnboardingRow[] }>("/api/v1/school/hr/onboarding", { signal }),
  });

  const toggleTask = useMutation({
    mutationFn: ({ taskId, isCompleted }: { taskId: string; isCompleted: boolean }) =>
      mobileApi.patch(`/api/v1/school/hr/onboarding?taskId=${encodeURIComponent(taskId)}`, {
        isCompleted,
      }),
    onSuccess: (_res, vars) => {
      setToast({
        text: vars.isCompleted ? "Onboarding task completed." : "Task reopened.",
        tone: "success",
      });
      void qc.invalidateQueries({ queryKey: ["hr-onboarding"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const rows = q.data?.items ?? [];
  const active = rows.filter((row) => row.status === "IN_PROGRESS");
  const completed = rows.filter((row) => row.status === "COMPLETED");
  const selected = rows.find((r) => r.onboarding_id === selectedId) ?? null;

  return (
    <AppScreen
      header={<ScreenHeader title="Employee onboarding" showBack />}
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
    >
      {toast ? (
        <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} />
      ) : null}

      {q.isLoading ? (
        <ListSkeleton rows={4} />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ width: "48%", flexGrow: 1 }}>
              <MetricTile
                label="In progress"
                value={active.length}
                hint="Active onboardings"
                tone="accent"
              />
            </View>
            <View style={{ width: "48%", flexGrow: 1 }}>
              <MetricTile
                label="Completed"
                value={completed.length}
                hint="Joined employees"
                tone="success"
              />
            </View>
          </View>
          {rows.length === 0 ? (
            <EmptyState title="No employee onboardings" />
          ) : (
            <SurfaceGroup>
              {rows.map((row, idx, arr) => {
                const total = Number(row.total_tasks ?? 0);
                const done = Number(row.completed_tasks ?? 0);
                return (
                  <ListRow
                    key={row.onboarding_id}
                    title={row.display_name ?? "Employee"}
                    subtitle={[
                      row.employee_code,
                      `${done}/${total} tasks complete`,
                      row.started_at ? `started ${row.started_at.slice(0, 10)}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <StatusIndicator
                        label={row.status}
                        tone={row.status === "COMPLETED" ? "success" : "warning"}
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => setSelectedId(row.onboarding_id)}
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>
      )}

      <BottomSheet
        visible={Boolean(selected)}
        title={selected?.display_name ?? "Onboarding Checklist"}
        onClose={() => setSelectedId(null)}
      >
        {selected ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="meta" tone="secondary">
              {selected.employee_code ?? ""} · {selected.completed_tasks}/{selected.total_tasks} tasks complete
            </AppText>
            {!(selected.tasks?.length) ? (
              <EmptyState title="No checklist tasks attached" />
            ) : (
              <SurfaceGroup>
                {selected.tasks.map((task, idx, arr) => (
                  <ListRow
                    key={task.id}
                    leading={
                      task.is_completed ? (
                        <CheckCircle2 size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                      ) : (
                        <Circle size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
                      )
                    }
                    title={task.title}
                    subtitle={task.evidence_note ?? undefined}
                    trailing={
                      <AppButton
                        label={task.is_completed ? "Reopen" : "Complete"}
                        compact
                        variant={task.is_completed ? "outline" : "primary"}
                        disabled={toggleTask.isPending}
                        onPress={() =>
                          toggleTask.mutate({
                            taskId: task.id,
                            isCompleted: !task.is_completed,
                          })
                        }
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
