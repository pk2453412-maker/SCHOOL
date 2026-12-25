import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Award,
  BarChart2,
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  Clock,
  FileText,
  Layers,
  UserCheck,
} from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import { SchoolBranding, WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  Avatar,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  buildCoordinatorReviewQueue,
  classifyScheduleSlots,
  getSchoolMinutesOfDay,
  getSchoolTodayIso,
  hasCoordPermission,
  type CoordinatorDashboardPayload,
} from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function AcademicCoordinatorDashboardScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useCoordinatorLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const sessionId = bootstrap?.academicSession.currentSession?.id ?? "NONE";

  const canViewSyllabus = hasCoordPermission(bootstrap, "school.lms.view", "curriculum.view");
  const canReviewSubmissions = hasCoordPermission(
    bootstrap,
    "school.lms.assignments.review",
    "homework.review",
    "school.lms.view",
  );
  const canManageQuestions = hasCoordPermission(
    bootstrap,
    "school.lms.questions.manage",
    "school.lms.quizzes.create",
    "school.lms.view",
  );
  const canAssignTeachers = hasCoordPermission(
    bootstrap,
    "academics.assign_teachers",
    "academics.assign_class_teachers",
  );
  const canAcademicReports = hasCoordPermission(
    bootstrap,
    "academics.reports",
    "school.lms.reports.view",
    "school.reports.view",
  );

  const dashQ = useQuery({
    queryKey: ["coord-dashboard", schoolId, branchId, sessionId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<CoordinatorDashboardPayload>(MOBILE_ENDPOINTS.dashboard("academic-coordinator"), {
        signal,
      }),
    enabled: Boolean(schoolId),
  });

  if (!bootstrap) return null;

  if (!caps.canViewAcademics && !caps.canViewHomeworkPlans && !caps.canViewTimetable) {
    return (
      <AppScreen>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const data = dashQ.data;
  const counts = data?.counts;
  const nowMin = data?.currentTimeMinutes ?? getSchoolMinutesOfDay(bootstrap.school.timezone);
  const buckets = classifyScheduleSlots(data?.dailySlots ?? [], nowMin);
  const currentPeriod = buckets.current[0];
  const nextPeriod = buckets.upcoming[0];

  const reviewQueue = buildCoordinatorReviewQueue(data, {
    canReviewLessonPlans: caps.canReviewLessonPlans || caps.canViewHomeworkPlans,
    canViewSyllabus,
    canViewTimetable: caps.canViewTimetable,
    canReviewSubmissions,
    canViewWorkload: caps.canViewAcademics,
    canManageSubstitutes: caps.canManageSubstitutes,
    canViewExams: caps.canViewExams,
  });

  const quickActions = [
    ...(caps.canViewHomeworkPlans
      ? [
          {
            key: "lesson-plans",
            label: t("Lesson Plan Review"),
            subtitle: `${counts?.pendingLessonPlans ?? 0} ${t("Pending")}`,
            icon: <CheckSquare size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(academic-coordinator)/lesson-plans" as never),
          },
        ]
      : []),
    ...(caps.canViewTimetable
      ? [
          {
            key: "timetables",
            label: t("Timetable Master"),
            subtitle: `${counts?.publishedTimetables ?? 0} published • ${counts?.draftTimetables ?? 0} draft`,
            icon: <Clock size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(academic-coordinator)/timetables" as never),
          },
        ]
      : []),
    ...(canViewSyllabus
      ? [
          {
            key: "syllabus",
            label: t("Syllabus Progress"),
            subtitle:
              typeof counts?.avgSyllabusCompletionPercent === "number"
                ? `${counts.avgSyllabusCompletionPercent}% average across ${counts?.syllabusesCount ?? 0} track(s)`
                : `${counts?.syllabusesCount ?? 0} track(s)`,
            icon: <BookOpen size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(academic-coordinator)/syllabus" as never),
          },
        ]
      : []),
    ...(canAssignTeachers
      ? [
          {
            key: "allocations",
            label: t("Teacher Allocation"),
            subtitle: `${counts?.teacherAllocations ?? 0} active assignment(s)`,
            icon: <UserCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/academics/allocations" as never),
          },
        ]
      : []),
    ...(canManageQuestions
      ? [
          {
            key: "qbank",
            label: t("Question Bank & Quizzes"),
            subtitle: `${counts?.quizzesCount ?? 0} quiz(zes)`,
            icon: <FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(academic-coordinator)/question-bank" as never),
          },
        ]
      : []),
    ...(canAcademicReports
      ? [
          {
            key: "reports",
            label: t("Academic Analytics"),
            subtitle: "Strength, syllabus & LMS exports",
            icon: <BarChart2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(academic-coordinator)/reports" as never),
          },
        ]
      : []),
  ];

  const todayLabel = data?.todayIso ?? getSchoolTodayIso(bootstrap.school.timezone);

  return (
    <AppScreen
      refreshing={dashQ.isRefetching}
      onRefresh={() => void dashQ.refetch()}
      header={
        <View
          style={{
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.sm,
          }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <SchoolBranding
              schoolName={bootstrap.school.name}
              schoolCode={`${t("Academic Coordinator")} • ${bootstrap.user.fullName}`}
              logoUrl={bootstrap.school.logoUrl}
            />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
            <IconButton
              accessibilityLabel={t("Notifications")}
              onPress={() => router.push("/(shared)/notifications")}
              icon={<Bell size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
            />
            <Avatar name={bootstrap.user.fullName} size={34} />
          </View>
        </View>
      }
    >
      <LeadershipContextBar />

      {bootstrap.workspaces.availableRoles.length > 1 ? (
        <WorkspaceSwitcher
          bootstrap={bootstrap}
          activeRole={activeRole}
          onSelectRole={(r) => {
            void clearPrivateMobileQueryCache();
            setActiveRole(r);
            router.replace(homeRouteForRole(r, bootstrap) as never);
          }}
        />
      ) : null}

      {dashQ.isLoading ? (
        <DashboardSkeleton />
      ) : dashQ.isError ? (
        <ApiQueryErrorState
          error={dashQ.error}
          onRetry={() => void dashQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {/* Section B: Today's Academic Schedule */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Today's Schedule")} actionLabel={todayLabel} />
            <SurfaceGroup>
              {caps.canViewTimetable ? (
                <ListRow
                  title={
                    currentPeriod
                      ? `${t("Current Period")}: ${currentPeriod.subject_name}`
                      : `${t("Current Period")}: —`
                  }
                  subtitle={
                    currentPeriod
                      ? `${currentPeriod.start_time}–${currentPeriod.end_time} • ${currentPeriod.class_name}${currentPeriod.section_name ? ` ${currentPeriod.section_name}` : ""} • ${currentPeriod.activeOverride?.substitute_teacher_name ?? currentPeriod.teacher_name}`
                      : nextPeriod
                        ? `${t("Next Period")}: ${nextPeriod.start_time} ${nextPeriod.subject_name} (${nextPeriod.class_name})`
                        : `${counts?.scheduledClassesToday ?? 0} periods scheduled today`
                  }
                  showChevron
                  onPress={() => router.push("/(academic-coordinator)/schedule" as never)}
                />
              ) : null}
              <ListRow
                title={t("Timetable Master")}
                subtitle={`${counts?.publishedTimetables ?? 0} published • ${counts?.draftTimetables ?? 0} draft`}
                trailing={
                  <StatusIndicator
                    label={
                      (counts?.publishedTimetables ?? 0) > 0
                        ? t("Published Timetables")
                        : "DRAFT"
                    }
                    tone={(counts?.publishedTimetables ?? 0) > 0 ? "success" : "warning"}
                    showIcon={false}
                  />
                }
                showChevron={caps.canViewTimetable}
                showDivider={caps.canViewCalendar}
                onPress={
                  caps.canViewTimetable
                    ? () => router.push("/(academic-coordinator)/timetables" as never)
                    : undefined
                }
              />
              {caps.canViewCalendar ? (
                <ListRow
                  title={t("Academic Calendar")}
                  subtitle={`${counts?.upcomingEventsCount ?? 0} scheduled event(s)`}
                  leading={<Calendar size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(leadership)/calendar" as never)}
                />
              ) : null}
            </SurfaceGroup>
          </View>

          {/* Section C: Needs Review */}
          {reviewQueue.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Needs Review")} />
              <SurfaceGroup>
                {reviewQueue.map((item, idx) => (
                  <ListRow
                    key={item.id}
                    title={item.title}
                    subtitle={item.subtitle}
                    leading={
                      <AlertTriangle
                        size={17}
                        color={
                          item.tone === "error"
                            ? colors.error
                            : item.tone === "warning"
                              ? colors.warning
                              : colors.accent
                        }
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    trailing={
                      <StatusIndicator
                        label={item.tone === "warning" ? "REVIEW" : "INFO"}
                        tone={item.tone}
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={idx < reviewQueue.length - 1}
                    onPress={() => router.push(item.route as never)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Section D: Academic Summary */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Academic Summary")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Classes")}
                  value={counts?.totalClasses ?? 0}
                  hint={`${counts?.activeSections ?? 0} ${t("Sections")}`}
                  onPress={() => router.push("/(leadership)/academics/classes" as never)}
                />
              </View>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Subjects")}
                  value={counts?.totalSubjects ?? 0}
                  hint={`${counts?.assignedTeachers ?? 0} ${t("Teachers")}`}
                  tone="accent"
                  onPress={() => router.push("/(leadership)/academics/subjects" as never)}
                />
              </View>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Syllabus Completion")}
                  value={
                    typeof counts?.avgSyllabusCompletionPercent === "number"
                      ? `${counts.avgSyllabusCompletionPercent}%`
                      : "—"
                  }
                  hint={`${counts?.syllabusesCount ?? 0} track(s)`}
                  tone="success"
                  onPress={
                    canViewSyllabus
                      ? () => router.push("/(academic-coordinator)/syllabus" as never)
                      : undefined
                  }
                />
              </View>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Pending Lesson Plans")}
                  value={counts?.pendingLessonPlans ?? 0}
                  hint={`${counts?.revisionRequestedPlans ?? 0} ${t("Revised")}`}
                  tone={(counts?.pendingLessonPlans ?? 0) > 0 ? "warning" : "success"}
                  onPress={() => router.push("/(academic-coordinator)/lesson-plans" as never)}
                />
              </View>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Pending Grading")}
                  value={counts?.pendingGradingCount ?? 0}
                  hint={`${counts?.assignmentsCount ?? 0} ${t("Homework")}`}
                  tone={(counts?.pendingGradingCount ?? 0) > 0 ? "warning" : "accent"}
                  onPress={() => router.push("/(academic-coordinator)/lms-resources" as never)}
                />
              </View>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Upcoming Exams")}
                  value={counts?.upcomingExamsCount ?? 0}
                  hint={`${counts?.overloadedTeachers ?? 0} overloaded faculty`}
                  onPress={
                    caps.canViewExams
                      ? () => router.push("/(leadership)/examinations" as never)
                      : undefined
                  }
                />
              </View>
            </View>
          </View>

          {/* Pending Lesson Plans preview */}
          {(data?.pendingLessonPlans ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Lesson Plan Review")}
                actionLabel={t("All")}
                onActionPress={() => router.push("/(academic-coordinator)/lesson-plans" as never)}
              />
              <SurfaceGroup>
                {(data?.pendingLessonPlans ?? []).slice(0, 4).map((lp, idx, arr) => (
                  <ListRow
                    key={lp.id}
                    title={lp.title ?? "Lesson Plan"}
                    subtitle={[
                      lp.academicClass?.name,
                      lp.subject?.name,
                      lp.plannedDate ? lp.plannedDate.slice(0, 10) : null,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                    trailing={<StatusIndicator label={lp.status} tone="warning" showIcon={false} />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push("/(academic-coordinator)/lesson-plans" as never)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Section E: Quick Actions */}
          {quickActions.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Quick Actions")} />
              <SurfaceGroup>
                {quickActions.slice(0, 6).map((act, idx, arr) => (
                  <ListRow
                    key={act.key}
                    title={act.label}
                    subtitle={act.subtitle}
                    leading={act.icon}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={act.onPress}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {(data?.upcomingExams ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Upcoming Exams")}
                actionLabel={t("All")}
                onActionPress={() => router.push("/(leadership)/examinations" as never)}
              />
              <SurfaceGroup>
                {(data?.upcomingExams ?? []).slice(0, 4).map((ex, idx, arr) => (
                  <ListRow
                    key={ex.id}
                    title={ex.name}
                    subtitle={ex.startDate ? ex.startDate.slice(0, 10) : ex.status}
                    leading={<Award size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={<StatusIndicator label={ex.status} tone="accent" showIcon={false} />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(leadership)/examinations/[id]",
                        params: { id: ex.id },
                      } as never)
                    }
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {reviewQueue.length === 0 && (data?.pendingLessonPlans ?? []).length === 0 ? (
            <EmptyState
              title="All academic reviews up to date"
              description="No pending lesson plans, syllabus delays, or draft conflicts."
              icon={<Layers size={28} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
