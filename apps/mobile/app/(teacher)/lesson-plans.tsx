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
import { useAuthStore } from "@/stores/auth.store";

export default function TeacherLessonPlansScreen() {
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["teacher-lesson-plans", epoch],
    queryFn: () =>
      mobileApi.get<{
        lessonPlans: Array<{
          id: string;
          title: string;
          subjectName?: string;
          className?: string;
          plannedDate?: string;
          status: string;
          notes?: string | null;
        }>;
      }>("/api/v1/school/self-service/teacher/lesson-plans"),
  });

  const markComplete = useMutation({
    mutationFn: (id: string) =>
      mobileApi.post(`/api/v1/school/self-service/teacher/lesson-plans/${id}/review`, {
        status: "COMPLETED",
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["teacher-lesson-plans"] }),
  });

  const plans = query.data?.lessonPlans ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title="Lesson plans" showBack />}
    >
      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : plans.length === 0 ? (
        <EmptyState title="No lesson plans found" />
      ) : (
        <SurfaceGroup>
          {plans.map((plan, idx) => (
            <View key={plan.id}>
              <ListRow
                title={plan.title}
                subtitle={[plan.subjectName, plan.plannedDate?.slice(0, 10), plan.notes]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={plan.status}
                    tone={plan.status === "COMPLETED" ? "success" : "info"}
                    showIcon={false}
                  />
                }
                showDivider={idx < plans.length - 1 || plan.status !== "COMPLETED"}
              />
              {plan.status !== "COMPLETED" ? (
                <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                  <SecondaryButton
                    label="Mark completed"
                    compact
                    loading={markComplete.isPending}
                    onPress={() => markComplete.mutate(plan.id)}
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
