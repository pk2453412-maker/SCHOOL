import React from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  EmptyState,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useTeacherAssignments, useTeacherSubmissions } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherHomeworkDetailScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [notice, setNotice] = React.useState<{ text: string; tone: "success" | "error" } | null>(null);

  const hwQ = useTeacherAssignments();
  const subQ = useTeacherSubmissions(id);
  const hw = (hwQ.data ?? []).find((item) => item.id === id) ?? null;
  const subs = subQ.data ?? [];

  const publishMutation = useMutation({
    mutationFn: () => mobileApi.post(`/api/v1/school/lms/assignments/${id}/publish`, {}),
    onSuccess: () => {
      setNotice({ text: t("Homework published."), tone: "success" });
      void qc.invalidateQueries({ queryKey: ["teacher-assignments"] });
    },
    onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  return (
    <AppScreen
      refreshing={hwQ.isRefetching || subQ.isRefetching}
      onRefresh={() => {
        void hwQ.refetch();
        void subQ.refetch();
      }}
      header={<ScreenHeader title={hw?.title ?? t("Homework Detail")} showBack />}
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} /> : null}

      {hwQ.isLoading ? (
        <ListSkeleton rows={4} />
      ) : hwQ.isError ? (
        <ApiQueryErrorState error={hwQ.error} onRetry={() => void hwQ.refetch()} />
      ) : !hw ? (
        <EmptyState title={t("Assignment not found")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.sm }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <AppText variant="micro" tone="secondary">
                {[hw.subject?.name, hw.academicClass?.name].filter(Boolean).join(" · ")}
              </AppText>
              <StatusIndicator
                label={hw.status}
                tone={hw.status === "PUBLISHED" ? "success" : "warning"}
                showIcon={false}
              />
            </View>
            <AppText variant="sectionTitle">{hw.title}</AppText>
            <AppText variant="meta" tone="secondary" tabular>
              {t("Due")}: {hw.dueAt.slice(0, 10)} · {t("Max Marks")}: {hw.maxMarks ?? 0}
            </AppText>
            {hw.instructions ? (
              <AppText variant="body" style={{ lineHeight: 22 }}>
                {hw.instructions}
              </AppText>
            ) : null}
          </SurfaceGroup>

          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            {hw.status === "DRAFT" ? (
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label={t("Publish Homework")}
                  loading={publishMutation.isPending}
                  onPress={() => publishMutation.mutate()}
                />
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label={`${t("Review Submissions")} (${subs.length})`}
                  onPress={() =>
                    router.push({
                      pathname: "/(teacher)/submission-review",
                      params: { assignmentId: hw.id },
                    })
                  }
                />
              </View>
            )}
            <SecondaryButton label={t("All Homework")} compact onPress={() => router.back()} />
          </View>

          <SurfaceGroup>
            {subs.length === 0 ? (
              <ListRow title={t("No student submissions yet")} showDivider={false} />
            ) : (
              subs.slice(0, 15).map((s, idx, arr) => (
                <ListRow
                  key={s.id}
                  title={[s.student?.firstName, s.student?.lastName].filter(Boolean).join(" ") || s.student?.admissionNumber || t("Student")}
                  subtitle={s.submittedAt ? s.submittedAt.slice(0, 16).replace("T", " ") : undefined}
                  trailing={<StatusIndicator label={s.status} tone={s.status === "GRADED" ? "success" : "info"} showIcon={false} />}
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() =>
                    router.push({
                      pathname: "/(teacher)/submission-review",
                      params: { assignmentId: hw.id },
                    })
                  }
                />
              ))
            )}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
