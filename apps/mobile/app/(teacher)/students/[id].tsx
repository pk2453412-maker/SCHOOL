import React from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  Avatar,
  EmptyState,
  ListRow,
  ListSkeleton,
  MetricTile,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherStudentProfile } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherStudentProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const profileQ = useTeacherStudentProfile(id);
  const data = profileQ.data;

  return (
    <AppScreen
      refreshing={profileQ.isRefetching}
      onRefresh={() => void profileQ.refetch()}
      header={<ScreenHeader title={data?.student.name ?? t("Student Profile")} showBack />}
    >
      {profileQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : profileQ.isError ? (
        <ApiQueryErrorState error={profileQ.error} onRetry={() => void profileQ.refetch()} />
      ) : !data ? (
        <EmptyState title={t("Student record unavailable")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup style={{ padding: spacing.lg }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <Avatar name={data.student.name} size={52} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <AppText variant="rowTitle">{data.student.name}</AppText>
                <AppText variant="meta" tone="secondary" tabular>
                  {t("Admission No.")}: {data.student.admissionNumber}
                </AppText>
                <AppText variant="meta" tone="secondary">
                  {[
                    data.student.className,
                    data.student.sectionName,
                    data.student.rollNumber ? `${t("Roll")} ${data.student.rollNumber}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </AppText>
              </View>
            </View>
          </SurfaceGroup>

          <AppText variant="micro" tone="secondary">
            {t("Financial, medical, and private guardian contact records are restricted from teaching profiles.")}
          </AppText>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Attendance")}
                value={
                  data.attendanceSummary.percentage !== null
                    ? `${data.attendanceSummary.percentage}%`
                    : "—"
                }
                hint={`${data.attendanceSummary.presentDays}/${data.attendanceSummary.totalMarked} ${t("marked")}`}
                tone={
                  data.attendanceSummary.percentage !== null &&
                  data.attendanceSummary.percentage < 75
                    ? "warning"
                    : "success"
                }
              />
            </View>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Absences")}
                value={data.attendanceSummary.absentDays}
                hint={data.student.academicSessionName}
                tone="primary"
              />
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Homework Progress")} />
            {data.homeworkProgress.length === 0 ? (
              <EmptyState title={t("No homework records yet")} />
            ) : (
              <SurfaceGroup>
                {data.homeworkProgress.map((hw, idx, arr) => (
                  <ListRow
                    key={hw.id}
                    title={hw.title}
                    subtitle={[hw.subjectName, hw.submittedAt].filter(Boolean).join(" · ")}
                    trailing={
                      <StatusIndicator
                        label={
                          hw.obtainedMarks !== null
                            ? `${hw.obtainedMarks}/${hw.maxMarks ?? "—"}`
                            : hw.status.replace(/_/g, " ")
                        }
                        tone={hw.status === "GRADED" ? "success" : "info"}
                        showIcon={false}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Published Exam Performance")} />
            {data.publishedExamPerformance.length === 0 ? (
              <EmptyState title={t("No published examination scores yet")} />
            ) : (
              <SurfaceGroup>
                {data.publishedExamPerformance.map((ex, idx, arr) => (
                  <ListRow
                    key={ex.examinationId}
                    title={ex.examinationName}
                    subtitle={ex.subjectScores
                      .map((s) => `${s.subjectName}: ${s.obtainedMarks}/${s.maxMarks}`)
                      .join(" · ")}
                    trailing={
                      ex.percentage !== null ? (
                        <StatusIndicator
                          label={`${ex.percentage.toFixed(1)}%${ex.overallGrade ? ` (${ex.overallGrade})` : ""}`}
                          tone="accent"
                          showIcon={false}
                        />
                      ) : undefined
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          {data.teacherRemarks.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Teacher Remarks")} />
              <SurfaceGroup>
                {data.teacherRemarks.map((rem, idx, arr) => (
                  <ListRow
                    key={rem.id}
                    title={rem.role.replace(/_/g, " ")}
                    subtitle={rem.text}
                    trailing={<StatusIndicator label={rem.status} tone="neutral" showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
