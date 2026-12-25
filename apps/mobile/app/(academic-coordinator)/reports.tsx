import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { BarChart2, BookOpen, CalendarCheck, Download, FileSpreadsheet } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { getSchoolTodayIso, hasCoordPermission } from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { ReportsWorkspaceScreen } from "@/features/reports/ReportsWorkspaceScreen";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface AcademicStrengthReportRes {
  reportKey: string;
  rowCount: number;
  rows: Array<{
    class_code: string;
    class_name: string;
    section_code: string;
    capacity: number;
  }>;
}

interface LmsAnalyticsRes {
  analytics?: {
    studentCompletion?: { completionPercent?: number; completedLessonsCount?: number; totalLessonsCount?: number };
    cohort?: { submittedCount?: number; gradedCount?: number; pendingGradingCount?: number };
    syllabusChaptersTracked?: number;
    assignmentCount?: number;
  };
}

interface AttendanceSummaryRes {
  studentAttendance?: { presentCount?: number; absentCount?: number; totalRecords?: number };
  staffAttendance?: { presentCount?: number; onLeaveCount?: number; totalRecords?: number };
}

export default function AcademicCoordinatorReportsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useCoordinatorLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const canSchoolAnalytics =
    hasCoordPermission(bootstrap, "school.reports.view") && caps.canViewReports;
  const canAcademicReports = hasCoordPermission(bootstrap, "academics.reports", "classes.view");
  const canLmsReports = hasCoordPermission(
    bootstrap,
    "school.lms.reports.view",
    "school.lms.progress.view",
  );
  const canLmsExport = hasCoordPermission(
    bootstrap,
    "school.lms.reports.export",
    "school.lms.reports.view",
  );
  const canAttendanceReports = hasCoordPermission(
    bootstrap,
    "attendance.reports",
    "attendance.view",
  );

  const [previewOpen, setPreviewOpen] = useState(false);

  const todayIso = getSchoolTodayIso(bootstrap?.school.timezone);
  const yearMonth = todayIso.slice(0, 7);

  const academicQ = useQuery({
    queryKey: ["coord-rep-academic", schoolId, branchId ?? "ALL", epoch],
    enabled: !canSchoolAnalytics && canAcademicReports && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<AcademicStrengthReportRes>(
        "/api/v1/school/academics/reports?report=class_strength&format=json",
        { signal },
      ),
  });

  const lmsQ = useQuery({
    queryKey: ["coord-rep-lms", schoolId, epoch],
    enabled: !canSchoolAnalytics && canLmsReports && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<LmsAnalyticsRes>("/api/v1/school/lms/analytics", { signal }),
  });

  const attQ = useQuery({
    queryKey: ["coord-rep-attendance", schoolId, branchId ?? "ALL", todayIso, epoch],
    enabled: !canSchoolAnalytics && canAttendanceReports && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<AttendanceSummaryRes>(
        buildQueryPath("/api/v1/school/attendance/dashboard", { date: todayIso }),
        { signal },
      ),
  });

  if (canSchoolAnalytics) {
    return <ReportsWorkspaceScreen />;
  }

  if (!canAcademicReports && !canLmsReports && !canAttendanceReports && !caps.canViewExams) {
    return (
      <AppScreen header={<AppHeader title={t("Reports")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const openExport = (title: string, path: string, mimeType: string) => {
    router.push({
      pathname: "/(shared)/document-viewer",
      params: { title, path, mimeType, sensitive: "0" },
    } as never);
  };

  return (
    <AppScreen
      refreshing={academicQ.isRefetching || lmsQ.isRefetching || attQ.isRefetching}
      onRefresh={() => {
        if (canAcademicReports) void academicQ.refetch();
        if (canLmsReports) void lmsQ.refetch();
        if (canAttendanceReports) void attQ.refetch();
      }}
      header={<AppHeader title={t("Operational Reports")} showBack />}
    >
      <LeadershipContextBar />

      {canAcademicReports ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Class & Section Strength" />
          {academicQ.isLoading ? (
            <ListSkeleton rows={2} />
          ) : academicQ.isError ? (
            <ApiQueryErrorState error={academicQ.error} onRetry={() => void academicQ.refetch()} />
          ) : (
            <SurfaceGroup>
              <ListRow
                title="Class & Section Strength"
                subtitle={`${academicQ.data?.rowCount ?? 0} section(s)`}
                leading={<FileSpreadsheet size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={<StatusIndicator label="READY" tone="success" showIcon={false} />}
                showChevron
                onPress={() => setPreviewOpen(true)}
              />
              <ListRow
                title={t("Export CSV")}
                leading={<Download size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() =>
                  openExport(
                    "Class Strength CSV",
                    "/api/v1/school/academics/reports?report=class_strength&format=csv",
                    "text/csv",
                  )
                }
              />
              <ListRow
                title={t("Export Excel")}
                leading={<Download size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() =>
                  openExport(
                    "Class Strength Excel",
                    "/api/v1/school/academics/reports?report=class_strength&format=xlsx",
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                  )
                }
              />
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {canLmsReports ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="LMS & Syllabus Analytics" />
          {lmsQ.isLoading ? (
            <ListSkeleton rows={2} />
          ) : lmsQ.isError ? (
            <ApiQueryErrorState error={lmsQ.error} onRetry={() => void lmsQ.refetch()} />
          ) : (
            <SurfaceGroup>
              <ListRow
                title="Academic & LMS Completion"
                subtitle={`${lmsQ.data?.analytics?.studentCompletion?.completionPercent ?? 0}% lesson completion • ${lmsQ.data?.analytics?.cohort?.pendingGradingCount ?? 0} pending grading • ${lmsQ.data?.analytics?.syllabusChaptersTracked ?? 0} syllabus chapters`}
                leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showDivider={canLmsExport}
              />
              {canLmsExport ? (
                <ListRow
                  title={`${t("Export CSV")} (LMS)`}
                  leading={<Download size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() =>
                    openExport(
                      "LMS Tabulation CSV",
                      "/api/v1/school/lms/reports/export",
                      "text/csv",
                    )
                  }
                />
              ) : null}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {canAttendanceReports ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Attendance Snapshot" />
          {attQ.isLoading ? (
            <ListSkeleton rows={2} />
          ) : attQ.isError ? (
            <ApiQueryErrorState error={attQ.error} onRetry={() => void attQ.refetch()} />
          ) : (
            <SurfaceGroup>
              <ListRow
                title="Today's Attendance"
                subtitle={`${attQ.data?.studentAttendance?.presentCount ?? 0}/${attQ.data?.studentAttendance?.totalRecords ?? 0} students • ${attQ.data?.staffAttendance?.presentCount ?? 0}/${attQ.data?.staffAttendance?.totalRecords ?? 0} staff`}
                leading={<CalendarCheck size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={Boolean(branchId)}
                onPress={() => router.push("/(leadership)/attendance" as never)}
              />
              {branchId ? (
                <ListRow
                  title={`${t("Export CSV")} (Attendance ${yearMonth})`}
                  leading={<Download size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() =>
                    openExport(
                      "Attendance Register CSV",
                      buildQueryPath("/api/v1/school/attendance/export", {
                        branchId,
                        yearMonth,
                        kind: "CLASS_REGISTER",
                        format: "csv",
                      }),
                      "text/csv",
                    )
                  }
                />
              ) : null}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {caps.canViewExams ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Examinations")} />
          <SurfaceGroup>
            <ListRow
              title="Examination Schedules & Results"
              subtitle="Inspect term assessment status & marks progress"
              leading={<BarChart2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(leadership)/examinations" as never)}
            />
          </SurfaceGroup>
        </View>
      ) : null}

      <BottomSheet
        visible={previewOpen}
        title="Class & Section Strength"
        onClose={() => setPreviewOpen(false)}
      >
        <View style={{ gap: spacing.md }}>
          {(academicQ.data?.rows ?? []).length === 0 ? (
            <EmptyState title="No classes configured" />
          ) : (
            <SurfaceGroup>
              {(academicQ.data?.rows ?? []).slice(0, 15).map((r, idx, arr) => (
                <ListRow
                  key={`${r.class_code}-${r.section_code}`}
                  title={`${r.class_name} (${r.section_code})`}
                  trailing={
                    <AppText variant="bodyMedium" tabular>
                      Cap: {r.capacity}
                    </AppText>
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
          <AppButton
            label={t("Export CSV")}
            onPress={() => {
              setPreviewOpen(false);
              openExport(
                "Class Strength CSV",
                "/api/v1/school/academics/reports?report=class_strength&format=csv",
                "text/csv",
              );
            }}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
