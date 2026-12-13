import React from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { TaskCard } from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppHeader, AppScreen } from "@/components/ui/primitives";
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
      header={<AppHeader title={t("My tasks")} subtitle="Assigned workflow responsibilities" />}
    >
      {query.isLoading ? (
        <AppSkeleton lines={4} height={48} />
      ) : query.isError ? (
        <AppErrorState message="Could not load assigned tasks." onRetry={() => void query.refetch()} />
      ) : tasks.length === 0 ? (
        <AppEmptyState
          title="No assigned tasks"
          description="Tasks routed to your employee account appear here."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              title={task.title}
              priority={task.priority}
              dueDate={task.dueAt ? task.dueAt.slice(0, 10) : null}
              status={task.status}
              description={task.description}
              onUpdateStatus={
                task.status !== "COMPLETED"
                  ? () =>
                      updateStatus.mutate({
                        taskId: task.id,
                        status: task.status === "OPEN" ? "IN_PROGRESS" : "COMPLETED",
                      })
                  : undefined
              }
            />
          ))}
        </View>
      )}
    </AppScreen>
  );
}
