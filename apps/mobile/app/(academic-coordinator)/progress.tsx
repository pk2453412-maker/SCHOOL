import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Info, Users } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  ChartContainer,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  computeSyllabusCompletionDisplay,
  hasCoordPermission,
  type CoordinatorSyllabusItem,
} from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface LmsAnalyticsRes {
  analytics?: {
    studentCompletion?: { completionPercent?: number; completedLessonsCount?: number; totalLessonsCount?: number };
    cohort?: { submittedCount?: number; pendingGradingCount?: number; gradedCount?: number; lowEngagementStudentCount?: number };
    syllabusChaptersTracked?: number;
    assignmentCount?: number;
  };
}

interface WorkloadMetricRow {
  employeeId: string;
  displayName: string;
  scheduledWeeklyPeriods: number;
  preferredMaxWeeklyPeriods: number;
  exceedsPreferredLimit: boolean;
  exceedsContractualLimit: boolean;
  exceedsDailyLimit: boolean;
}

export default function AcademicCoordinatorProgressScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useCoordinatorLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const sessionId = bootstrap?.academicSession.currentSession?.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const canViewSyllabus = hasCoordPermission(bootstrap, "school.lms.view", "curriculum.view");
  const canViewLmsAnalytics = hasCoordPermission(bootstrap, "school.lms.progress.view", "school.lms.reports.view");

  const sylQ = useQuery({
    queryKey: ["coord-syllabuses", schoolId, sessionId ?? "ALL", epoch],
    enabled: canViewSyllabus && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ syllabuses?: CoordinatorSyllabusItem[] }>("/api/v1/school/lms/syllabus", {
        signal,
      }),
  });

  const lmsQ = useQuery({
    queryKey: ["coord-lms-analytics", schoolId, epoch],
    enabled: canViewLmsAnalytics && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<LmsAnalyticsRes>("/api/v1/school/lms/analytics", { signal }),
  });

  const workloadQ = useQuery({
    queryKey: ["coord-workload", schoolId, sessionId ?? "ALL", epoch],
    enabled: caps.canViewAcademics && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<WorkloadMetricRow[] | { teachers?: WorkloadMetricRow[] }>(
        "/api/v1/school/academics/workload",
        { signal },
      ),
  });

  if (!caps.canViewAcademics && !canViewSyllabus && !canViewLmsAnalytics) {
    return (
      <AppScreen header={<AppHeader title={t("Progress")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const syllabuses = sylQ.data?.syllabuses ?? [];
  const analytics = lmsQ.data?.analytics;
  const workloads = Array.isArray(workloadQ.data)
    ? workloadQ.data
    : workloadQ.data?.teachers ?? [];
  const overloadedTeachers = workloads.filter(
    (w) => w.exceedsPreferredLimit || w.exceedsContractualLimit || w.exceedsDailyLimit,
  );

  const syllabusChartData = syllabuses.slice(0, 6).map((s) => ({
    label: (s.subject?.code ?? s.subject?.name ?? s.title).slice(0, 10),
    value: computeSyllabusCompletionDisplay(s),
  }));

  return (
    <AppScreen
      refreshing={sylQ.isRefetching || lmsQ.isRefetching || workloadQ.isRefetching}
      onRefresh={() => {
        if (canViewSyllabus) void sylQ.refetch();
        if (canViewLmsAnalytics) void lmsQ.refetch();
        if (caps.canViewAcademics) void workloadQ.refetch();
      }}
      header={<AppHeader title={t("Progress")} subtitle={bootstrap?.academicSession.currentSession?.name} />}
    >
      <LeadershipContextBar />

      {canViewLmsAnalytics && analytics ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Academic Analytics")} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label="Lesson Completion"
                value={`${Math.round(analytics.studentCompletion?.completionPercent ?? 0)}%`}
                tone="success"
              />
            </View>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label={t("Pending Grading")}
                value={analytics.cohort?.pendingGradingCount ?? 0}
                hint={`${analytics.cohort?.gradedCount ?? 0} graded`}
                tone={(analytics.cohort?.pendingGradingCount ?? 0) > 0 ? "warning" : "accent"}
                onPress={() => router.push("/(academic-coordinator)/lms-resources" as never)}
              />
            </View>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label={t("Submissions")}
                value={analytics.cohort?.submittedCount ?? 0}
                hint={`${analytics.assignmentCount ?? 0} published`}
              />
            </View>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label="Overloaded Faculty"
                value={overloadedTeachers.length}
                hint={`${workloads.length} active teacher(s)`}
                tone={overloadedTeachers.length > 0 ? "warning" : "success"}
                onPress={() => router.push("/(leadership)/academics/workload" as never)}
              />
            </View>
          </View>
        </View>
      ) : null}

      {canViewSyllabus ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader
            title={t("Syllabus Progress")}
            actionLabel={t("All")}
            onActionPress={() => router.push("/(academic-coordinator)/syllabus" as never)}
          />
          {sylQ.isLoading ? (
            <DirectorySkeleton rows={4} />
          ) : sylQ.isError ? (
            <ApiQueryErrorState error={sylQ.error} onRetry={() => void sylQ.refetch()} />
          ) : syllabuses.length === 0 ? (
            <EmptyState title="No syllabuses configured for this session" />
          ) : (
            <View style={{ gap: spacing.md }}>
              {syllabusChartData.length > 0 ? (
                <ChartContainer
                  title={t("Syllabus Completion")}
                  unit="%"
                  data={syllabusChartData}
                />
              ) : null}
              <SurfaceGroup>
                {syllabuses.slice(0, 8).map((s, idx, arr) => {
                  const pct = computeSyllabusCompletionDisplay(s);
                  return (
                    <ListRow
                      key={s.id}
                      title={s.title}
                      subtitle={[s.academicClass?.name, s.subject?.name].filter(Boolean).join(" • ")}
                      leading={<BookOpen size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={
                        <StatusIndicator
                          label={`${pct}%`}
                          tone={pct >= 80 ? "success" : pct < 50 ? "warning" : "accent"}
                          showIcon={false}
                        />
                      }
                      showChevron
                      showDivider={idx < arr.length - 1}
                      onPress={() => router.push("/(academic-coordinator)/syllabus" as never)}
                    />
                  );
                })}
              </SurfaceGroup>
            </View>
          )}
        </View>
      ) : null}

      {caps.canViewAcademics && overloadedTeachers.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader
            title={t("Teacher Workload")}
            actionLabel={t("All")}
            onActionPress={() => router.push("/(leadership)/academics/workload" as never)}
          />
          <SurfaceGroup>
            {overloadedTeachers.slice(0, 5).map((w, idx, arr) => (
              <ListRow
                key={w.employeeId}
                title={w.displayName}
                subtitle={`${w.scheduledWeeklyPeriods}/${w.preferredMaxWeeklyPeriods} periods/wk`}
                leading={<Users size={16} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={<StatusIndicator label="HIGH LOAD" tone="warning" showIcon={false} />}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        </View>
      ) : null}

      <SurfaceGroup>
        <ListRow
          title="Academic Support & Remedial Classes"
          subtitle="Dedicated remedial scheduling & attainment tables are not yet enabled in backend services."
          leading={<Info size={16} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
          showDivider={false}
        />
      </SurfaceGroup>
    </AppScreen>
  );
}
