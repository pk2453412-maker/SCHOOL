import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherMarksExams } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherExaminationsScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const examsQ = useTeacherMarksExams();
  const exams = examsQ.data ?? [];

  return (
    <AppScreen
      refreshing={examsQ.isRefetching}
      onRefresh={() => void examsQ.refetch()}
      header={<ScreenHeader title={t("Examinations")} showBack />}
    >
      <PrimaryButton label={t("Open Marks Entry")} onPress={() => router.push("/(teacher)/marks")} />

      {examsQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : examsQ.isError ? (
        <ApiQueryErrorState error={examsQ.error} onRetry={() => void examsQ.refetch()} />
      ) : exams.length === 0 ? (
        <EmptyState
          title={t("No assigned examinations")}
          description={t("Examinations assigned to your classes and subjects will appear here.")}
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Assigned Examinations")} />
          <SurfaceGroup>
            {exams.map((ex, idx, arr) => (
              <ListRow
                key={ex.id}
                title={ex.name}
                subtitle={[ex.code, ex.branch?.name, ex.academicSession?.name, ex.startDate]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={ex.status.replace(/_/g, " ")}
                    tone={ex.status === "MARKS_ENTRY" ? "warning" : "info"}
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() =>
                  router.push({
                    pathname: "/(teacher)/marks",
                    params: { examId: ex.id },
                  })
                }
              />
            ))}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
