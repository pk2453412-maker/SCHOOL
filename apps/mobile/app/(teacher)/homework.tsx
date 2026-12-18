import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Send } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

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
  const { colors, spacing } = useAppTheme();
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
        <ScreenHeader
          title={t("Homework")}
          rightAction={
            <PrimaryButton
              label="New"
              compact
              onPress={() => router.push("/(teacher)/homework-create")}
              icon={<Plus size={14} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          }
        />
      }
    >
      <SecondaryButton
        label="Submission review queue"
        compact
        onPress={() => router.push("/(teacher)/submission-review")}
      />

      {query.isLoading ? (
        <ListSkeleton rows={5} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          title="No homework created"
          actionLabel="Create homework"
          onAction={() => router.push("/(teacher)/homework-create")}
        />
      ) : (
        <SurfaceGroup>
          {list.map((a, idx) => (
            <View key={a.id}>
              <ListRow
                title={a.title}
                subtitle={[a.subjectName, a.dueAt ? `Due ${a.dueAt.slice(0, 10)}` : null]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={a.status}
                    tone={a.status === "PUBLISHED" ? "success" : "warning"}
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < list.length - 1 || a.status === "DRAFT"}
                onPress={() =>
                  router.push({ pathname: "/(teacher)/submission-review", params: { assignmentId: a.id } })
                }
              />
              {a.status === "DRAFT" ? (
                <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                  <SecondaryButton
                    label="Publish"
                    compact
                    loading={publishDraft.isPending}
                    onPress={() => publishDraft.mutate(a.id)}
                    icon={<Send size={14} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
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
