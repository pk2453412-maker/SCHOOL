import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { formatStudentAttendancePercent } from "@arclivo/portal-core";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  Avatar,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherStudentProfile } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

type ProfileSection = "OVERVIEW" | "ATTENDANCE" | "HOMEWORK" | "RESULTS" | "REMARKS";

export default function TeacherStudentProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [section, setSection] = useState<ProfileSection>("OVERVIEW");

  const profileQ = useTeacherStudentProfile(id);
  const data = profileQ.data;

  const hwSubmitted = (data?.homeworkProgress ?? []).filter(
    (h) => h.status !== "NOT_SUBMITTED" && h.status !== "DRAFT",
  ).length;

  const examAvg = (() => {
    const scores = (data?.publishedExamPerformance ?? []).flatMap((ex) =>
      ex.subjectScores.map((s) => (s.maxMarks > 0 ? (s.obtainedMarks / s.maxMarks) * 100 : null)),
    ).filter((v): v is number => v !== null);
    if (scores.length === 0) return null;
    return Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
  })();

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
          {/* Student Portal Reference #084C3B Identity Hero */}
          <View
            style={{
              backgroundColor: "#084C3B",
              borderRadius: radius.lg,
              padding: spacing.lg,
              gap: spacing.md,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <Avatar name={data.student.name} size={56} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <AppText variant="micro" color="#D1FAE5">
                  {[data.student.branchName, data.student.academicSessionName]
                    .filter(Boolean)
                    .join(" · ")}
                </AppText>
                <AppText variant="screenTitle" color="#FFFFFF" style={{ fontWeight: "700" }}>
                  {data.student.name}
                </AppText>
                <AppText variant="meta" color="#ECFDF5" tabular>
                  {[
                    data.student.className,
                    data.student.sectionName,
                    data.student.rollNumber ? `${t("Roll No.")} ${data.student.rollNumber}` : null,
                    data.student.admissionNumber,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </AppText>
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              <View
                style={{
                  backgroundColor: "rgba(255,255,255,0.16)",
                  borderRadius: radius.pill,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                }}
              >
                <AppText variant="micro" color="#FFFFFF" style={{ fontWeight: "600" }}>
                  {data.isClassTeacherForStudent ? t("Class Teacher") : t("Subject Teacher")}
                </AppText>
              </View>
              <View
                style={{
                  backgroundColor: "rgba(255,255,255,0.12)",
                  borderRadius: radius.pill,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                }}
              >
                <AppText variant="micro" color="#E6FFF1">
                  {data.student.status}
                </AppText>
              </View>
            </View>
          </View>

          {/* Horizontal Summary Strip */}
          <SurfaceGroup>
            <View style={{ flexDirection: "row" }}>
              {[
                {
                  label: t("Attendance"),
                  val: formatStudentAttendancePercent(data.attendanceSummary.percentage),
                },
                {
                  label: t("Homework"),
                  val: `${hwSubmitted}/${data.homeworkProgress.length}`,
                },
                {
                  label: t("Academic Performance"),
                  val: formatStudentAttendancePercent(examAvg),
                },
              ].map((item, idx, arr) => (
                <View
                  key={item.label}
                  style={{
                    flex: 1,
                    alignItems: "center",
                    paddingVertical: spacing.sm,
                    paddingHorizontal: 4,
                    borderRightWidth: idx < arr.length - 1 ? 1 : 0,
                    borderRightColor: colors.divider,
                  }}
                >
                  <AppText variant="bodyMedium" tabular style={{ fontWeight: "700" }}>
                    {item.val}
                  </AppText>
                  <AppText variant="micro" tone="secondary" numberOfLines={1}>
                    {item.label}
                  </AppText>
                </View>
              ))}
            </View>
          </SurfaceGroup>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            <FilterChip label={t("Overview")} selected={section === "OVERVIEW"} onPress={() => setSection("OVERVIEW")} />
            <FilterChip label={t("Attendance")} selected={section === "ATTENDANCE"} onPress={() => setSection("ATTENDANCE")} />
            <FilterChip label={t("Homework")} selected={section === "HOMEWORK"} onPress={() => setSection("HOMEWORK")} />
            <FilterChip label={t("Results")} selected={section === "RESULTS"} onPress={() => setSection("RESULTS")} />
            <FilterChip label={t("Remarks")} selected={section === "REMARKS"} onPress={() => setSection("REMARKS")} />
          </ScrollView>

          {section === "OVERVIEW" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Academic Information")} />
              <SurfaceGroup>
                <ListRow title={t("Class")} trailing={<AppText variant="meta">{data.student.className}</AppText>} />
                <ListRow title={t("Section")} trailing={<AppText variant="meta">{data.student.sectionName ?? "—"}</AppText>} />
                <ListRow title={t("Branch")} trailing={<AppText variant="meta">{data.student.branchName}</AppText>} />
                <ListRow title={t("Academic Session")} trailing={<AppText variant="meta">{data.student.academicSessionName}</AppText>} />
                <ListRow
                  title={t("Authorized Subjects")}
                  subtitle={
                    data.student.authorizedSubjects.map((s) => s.name).join(", ") || t("Homeroom")
                  }
                  showDivider={false}
                />
              </SurfaceGroup>
            </View>
          ) : null}

          {section === "OVERVIEW" || section === "ATTENDANCE" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Recent Attendance")}
                actionLabel={data.attendanceSummary.policyName ?? undefined}
              />
              {data.attendanceSummary.recentDays.length === 0 ? (
                <EmptyState title={t("No attendance recorded yet")} />
              ) : (
                <SurfaceGroup>
                  {data.attendanceSummary.recentDays.map((day, idx, arr) => (
                    <ListRow
                      key={day.date}
                      title={day.date}
                      subtitle={day.remarks ?? undefined}
                      trailing={
                        <StatusIndicator
                          label={day.status.replace(/_/g, " ")}
                          tone={
                            day.status === "PRESENT"
                              ? "success"
                              : day.status === "ABSENT"
                                ? "error"
                                : day.status === "LATE" || day.status === "HALF_DAY"
                                  ? "warning"
                                  : "neutral"
                          }
                          showIcon={false}
                        />
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {section === "OVERVIEW" || section === "HOMEWORK" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Recent Homework")} />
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
          ) : null}

          {section === "OVERVIEW" || section === "RESULTS" ? (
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
          ) : null}

          {section === "OVERVIEW" || section === "REMARKS" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Authorized Remarks")} />
              {data.teacherRemarks.length === 0 ? (
                <EmptyState title="No remarks recorded yet" />
              ) : (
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
              )}
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
