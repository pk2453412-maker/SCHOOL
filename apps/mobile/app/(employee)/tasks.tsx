import React from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SecondaryButton,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface EmployeeTaskItem {
  id: string;
  title: string;
  priority: string;
  dueAt?: string | null;
  status: string;
  description?: string | null;
}

export default function EmployeeTasksScreen() {
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["employee-tasks", epoch],
    queryFn: () =>
      mobileApi.get<{ tasks: EmployeeTaskItem[] }>("/api/v1/school/self-service/employee/tasks"),
  });

  const updateStatus = useMutation({
    mutationFn: (p: { taskId: string; status: "IN_PROGRESS" | "COMPLETED" }) =>
      mobileApi.patch(`/api/v1/school/self-service/employee/tasks/${p.taskId}`, {
        status: p.status,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["employee-tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["employee-dashboard"] });
    },
  });

  const tasks = query.data?.tasks ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Tasks")} showBack />}
    >
      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : tasks.length === 0 ? (
        <EmptyState title="No assigned tasks" />
      ) : (
        <SurfaceGroup>
          {tasks.map((task, idx) => (
            <View key={task.id}>
              <ListRow
                title={task.title}
                subtitle={[
                  task.priority,
                  task.dueAt ? `Due ${task.dueAt.slice(0, 10)}` : null,
                  task.description,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={task.status}
                    tone={task.status === "COMPLETED" ? "success" : "info"}
                    showIcon={false}
                  />
                }
                showDivider={idx < tasks.length - 1 || task.status !== "COMPLETED"}
              />
              {task.status !== "COMPLETED" ? (
                <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                  <SecondaryButton
                    label={task.status === "OPEN" ? "Start task" : "Mark completed"}
                    compact
                    onPress={() =>
                      updateStatus.mutate({
                        taskId: task.id,
                        status: task.status === "OPEN" ? "IN_PROGRESS" : "COMPLETED",
                      })
                    }
                  />
                </View>
              ) : null}
            </View>
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
