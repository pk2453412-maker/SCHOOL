import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Send } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { HomeworkCard } from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface TeacherAssignmentRow {
  id: string;
  title: string;
  subjectName?: string | null;
  dueAt?: string | null;
  status: string;
}

export default function TeacherHomeworkScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["teacher-assignments", epoch],
    queryFn: () =>
      mobileApi.get<{ assignments: TeacherAssignmentRow[] }>("/api/v1/school/lms/assignments"),
  });

  const publishDraft = useMutation({
    mutationFn: (assignmentId: string) =>
      mobileApi.post(`/api/v1/school/lms/assignments/${assignmentId}/publish`, {}),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] }),
  });

  const list = query.data?.assignments ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <AppHeader
          title={t("Homework")}
          subtitle="Manage class assignments & submissions"
          rightAction={
            <AppButton
              label="New"
              onPress={() => router.push("/(teacher)/homework-create")}
              icon={<Plus size={14} color={colors.accentForeground} />}
            />
          }
        />
      }
    >
      <AppButton
        label="Open Student Submission Review Queue"
        variant="secondary"
        onPress={() => router.push("/(teacher)/submission-review")}
      />

      {query.isLoading ? (
        <AppSkeleton lines={5} height={50} />
      ) : query.isError ? (
        <AppErrorState message="Could not load assignments." onRetry={() => void query.refetch()} />
      ) : list.length === 0 ? (
        <AppEmptyState
          title="No homework created"
          description="Create class homework using centralized LMS storage."
          actionLabel="Create Homework"
          onAction={() => router.push("/(teacher)/homework-create")}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {list.map((a) => (
            <AppCard key={a.id} title={a.title} subtitle={`${a.subjectName ?? "Subject"} • ${a.status}`}>
              <HomeworkCard
                title={a.title}
                subjectName={a.subjectName}
                dueDate={a.dueAt ? a.dueAt.slice(0, 10) : null}
                status={a.status}
                onPress={() => router.push({ pathname: "/(teacher)/submission-review", params: { assignmentId: a.id } })}
              />
              {a.status === "DRAFT" ? (
                <AppButton
                  label="Publish to Class"
                  variant="outline"
                  loading={publishDraft.isPending}
                  onPress={() => publishDraft.mutate(a.id)}
                  icon={<Send size={14} color={colors.accent} />}
                />
              ) : null}
            </AppCard>
          ))}
        </View>
      )}
    </AppScreen>
  );
}
