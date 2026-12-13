import React from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function TeacherLessonPlansScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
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
      header={<AppHeader title="Lesson Plans & Syllabus" showBack />}
    >
      {query.isLoading ? (
        <AppSkeleton lines={4} height={46} />
      ) : query.isError ? (
        <AppErrorState message="Could not load lesson plans." onRetry={() => void query.refetch()} />
      ) : plans.length === 0 ? (
        <AppEmptyState
          title="No lesson plans found"
          description="Weekly syllabus targets and teaching notes appear here."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {plans.map((plan) => (
            <AppCard
              key={plan.id}
              title={plan.title}
              subtitle={`${plan.subjectName ?? "Subject"} • ${plan.plannedDate?.slice(0, 10) ?? ""} • ${plan.status}`}
            >
              {plan.notes ? (
                <Text style={{ fontSize: 13, color: colors.textSecondary }}>{plan.notes}</Text>
              ) : null}
              {plan.status !== "COMPLETED" ? (
                <AppButton
                  label="Record Completion"
                  variant="secondary"
                  loading={markComplete.isPending}
                  onPress={() => markComplete.mutate(plan.id)}
                />
              ) : null}
            </AppCard>
          ))}
        </View>
      )}
    </AppScreen>
  );
}
