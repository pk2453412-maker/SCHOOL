import React from "react";
import { View } from "react-native";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  MetricTile,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { SubjectPerformanceBars } from "@/features/parent/parent-widgets";
import { useTeacherAnalytics } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherAnalyticsScreen() {
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const analyticsQ = useTeacherAnalytics();
  const data = analyticsQ.data;

  return (
    <AppScreen
      refreshing={analyticsQ.isRefetching}
      onRefresh={() => void analyticsQ.refetch()}
      header={<ScreenHeader title={t("Academic Analytics")} showBack />}
    >
      {analyticsQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : analyticsQ.isError ? (
        <ApiQueryErrorState error={analyticsQ.error} onRetry={() => void analyticsQ.refetch()} />
      ) : !data ? (
        <EmptyState title={t("No analytics available")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Attendance Rate")}
                value={data.attendanceRatePercent !== null ? `${data.attendanceRatePercent.toFixed(1)}%` : "—"}
                tone="accent"
              />
            </View>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Homework Graded")}
                value={`${data.assignmentCompletion.graded}/${data.assignmentCompletion.submitted}`}
                hint={`${data.assignmentCompletion.total} ${t("published")}`}
                tone="success"
              />
            </View>
          </View>

          <SubjectPerformanceBars
            title={t("Published Exam Averages")}
            items={data.subjects
              .filter((s) => s.averageExamPercentage !== null)
              .map((s) => ({
                label: `${s.className} · ${s.subjectName}`,
                percentage: s.averageExamPercentage!,
              }))}
          />

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Syllabus Completion")} />
            {data.subjects.length === 0 ? (
              <EmptyState title={t("No assigned subjects")} />
            ) : (
              <SurfaceGroup>
                {data.subjects.map((s, idx, arr) => (
                  <ListRow
                    key={`${s.academicClassId}:${s.subjectId}`}
                    title={`${s.className} · ${s.subjectName}`}
                    subtitle={
                      s.syllabusCompletionPercentage !== null
                        ? `${t("Syllabus")}: ${s.syllabusCompletionPercentage.toFixed(1)}%`
                        : t("No syllabus published")
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
