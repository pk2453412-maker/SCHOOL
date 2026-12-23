import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  CalendarCheck,
  CheckSquare,
  Clock,
  Megaphone,
  UserCheck,
  Users,
} from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import { WorkspaceSwitcher, SchoolBranding } from "@/components/navigation/workspace-bars";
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
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface PrincipalDashboardResponse {
  dashboard: {
    widgets?: Array<{
      widgetKey: string;
      metric?: { status: string; value?: number; displayValue?: string };
    }>;
  } | null;
  attendanceSummary: {
    studentAttendance?: {
      presentCount?: number;
      absentCount?: number;
      totalRecords?: number;
      percentage?: { value?: number | null };
    };
  } | null;
  scheduledClassesToday: number;
  absentTeachersCount: number;
  uncoveredSlotsCount: number;
  absentTeachers: Array<{ displayName?: string; employeeName?: string; status?: string }>;
  upcomingExams: Array<{ id: string; name: string; status: string; startDate?: string | null }>;
  upcomingEventsCount: number;
  homeworkCount: number;
  pendingLessonPlansCount: number;
  workloadSummary: {
    teacherCount?: number;
    overloadedTeachers?: number;
  } | null;
  pendingApprovalsCount: number;
  pendingApprovals: Array<{
    id: string;
    category: string;
    title: string;
    description: string;
    priority: string;
  }>;
  announcements: Array<{ id: string; title: string; summary?: string | null }>;
}

export default function PrincipalDashboardScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = usePrincipalLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const sessionId = bootstrap?.academicSession.currentSession?.id ?? "NONE";

  const principalQ = useQuery({
    queryKey: ["principal-dashboard", schoolId, branchId, sessionId, epoch],
    queryFn: () =>
      mobileApi.get<PrincipalDashboardResponse>(MOBILE_ENDPOINTS.dashboard("principal")),
    enabled: Boolean(schoolId),
  });

  if (!bootstrap) return null;

  if (!caps.isPrincipalProfile && !caps.canViewAcademics && !caps.canViewApprovals) {
    return (
      <AppScreen>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const data = principalQ.data;
  const stuAtt = data?.attendanceSummary?.studentAttendance;
  const attValue =
    typeof stuAtt?.percentage?.value === "number"
      ? `${Math.round(stuAtt.percentage.value)}%`
      : stuAtt?.totalRecords
        ? `${stuAtt.presentCount ?? 0}/${stuAtt.totalRecords}`
        : "—";

  const quickActions = [
    ...(caps.canViewAttendance
      ? [
          {
            key: "att",
            label: t("Attendance"),
            subtitle: t("Today's attendance"),
            icon: <CalendarCheck size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/attendance" as never),
          },
        ]
      : []),
    ...(caps.canViewTimetable
      ? [
          {
            key: "tt",
            label: t("Timetable"),
            subtitle: `${data?.scheduledClassesToday ?? 0} periods today`,
            icon: <Clock size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/academics/timetable" as never),
          },
        ]
      : []),
    ...(caps.canManageSubstitutes
      ? [
          {
            key: "subs",
            label: t("Substitutes"),
            subtitle:
              (data?.uncoveredSlotsCount ?? 0) > 0
                ? `${data?.uncoveredSlotsCount} uncovered period(s)`
                : "Teacher coverage",
            icon: <UserCheck size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/academics/substitutes" as never),
          },
        ]
      : []),
    ...(caps.canViewAcademics
      ? [
          {
            key: "workload",
            label: t("Teacher Workload"),
            subtitle: "Faculty schedule load",
            icon: <Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/academics/workload" as never),
          },
        ]
      : []),
    ...(caps.canViewExams
      ? [
          {
            key: "exams",
            label: t("Examinations"),
            subtitle: "Schedules and result moderation",
            icon: <Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/examinations" as never),
          },
        ]
      : []),
    ...(caps.canViewHomeworkPlans
      ? [
          {
            key: "lms",
            label: t("Lesson Plans"),
            subtitle: `${data?.pendingLessonPlansCount ?? 0} pending review`,
            icon: <BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/academics/homework-plans" as never),
          },
          {
            key: "syllabus",
            label: t("Syllabus Progress"),
            subtitle: "Session curriculum tracking",
            icon: <BookOpen size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(principal)/syllabus" as never),
          },
        ]
      : []),
    ...(caps.canViewNotices
      ? [
          {
            key: "notices",
            label: t("Notices"),
            subtitle: "Announcements and circulars",
            icon: <Megaphone size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/notices" as never),
          },
        ]
      : []),
      ...(caps.canViewCalendar
      ? [
          {
            key: "cal",
            label: t("Academic Calendar"),
            subtitle: "School events and exams",
            icon: <Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/calendar" as never),
          },
        ]
      : []),
    ...(caps.canViewTasks
      ? [
          {
            key: "tasks",
            label: t("My Tasks"),
            subtitle: "Pending operational actions",
            icon: <CheckSquare size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/principal/tasks" as never),
          },
        ]
      : []),
    ...(caps.canViewAnalytics
      ? [
          {
            key: "bi",
            label: t("Analytics & BI"),
            subtitle: "KPI targets, dashboards & insights",
            icon: <Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/principal/analytics" as never),
          },
        ]
      : []),
    ...(caps.canViewReports
      ? [
          {
            key: "reports",
            label: t("Reports"),
            subtitle: "Templates, builder & CSV exports",
            icon: <BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(principal)/reports" as never),
          },
        ]
      : []),
  ];

  return (
    <AppScreen
      refreshing={principalQ.isRefetching}
      onRefresh={() => void principalQ.refetch()}
      header={
        <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <SchoolBranding
              schoolName={bootstrap.school.name}
              schoolCode={t("Principal")}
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

      {principalQ.isLoading ? (
        <DashboardSkeleton />
      ) : principalQ.isError ? (
        <ApiQueryErrorState
          error={principalQ.error}
          onRetry={() => void principalQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label={t("Today's attendance")}
                value={attValue}
                hint={stuAtt?.totalRecords ? `${stuAtt.presentCount ?? 0} present` : "Student check-in"}
                tone="success"
                onPress={() => router.push("/(leadership)/attendance" as never)}
              />
            </View>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label={t("Absent teachers")}
                value={data?.absentTeachersCount ?? 0}
                hint={
                  (data?.uncoveredSlotsCount ?? 0) > 0
                    ? `${data?.uncoveredSlotsCount} uncovered`
                    : "Coverage stable"
                }
                tone={(data?.uncoveredSlotsCount ?? 0) > 0 ? "warning" : "primary"}
                onPress={() => router.push("/(leadership)/academics/substitutes" as never)}
              />
            </View>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label={t("Scheduled classes")}
                value={data?.scheduledClassesToday ?? 0}
                hint="Today's periods"
                tone="accent"
                onPress={() => router.push("/(leadership)/academics/timetable" as never)}
              />
            </View>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label={t("Pending approvals")}
                value={data?.pendingApprovalsCount ?? 0}
                hint="Academic & leave queue"
                tone={(data?.pendingApprovalsCount ?? 0) > 0 ? "warning" : "primary"}
                onPress={() => router.push("/(principal)/approvals" as never)}
              />
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Academic Progress")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Pending lesson plans")}
                  value={data?.pendingLessonPlansCount ?? 0}
                  tone={(data?.pendingLessonPlansCount ?? 0) > 0 ? "warning" : "success"}
                  onPress={() => router.push("/(leadership)/academics/homework-plans" as never)}
                />
              </View>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Homework assigned")}
                  value={data?.homeworkCount ?? 0}
                  tone="accent"
                  onPress={() => router.push("/(leadership)/principal/lms" as never)}
                />
              </View>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Overloaded teachers")}
                  value={data?.workloadSummary?.overloadedTeachers ?? 0}
                  tone={(data?.workloadSummary?.overloadedTeachers ?? 0) > 0 ? "warning" : "success"}
                  onPress={() => router.push("/(leadership)/academics/workload" as never)}
                />
              </View>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Upcoming events")}
                  value={data?.upcomingEventsCount ?? 0}
                  onPress={() => router.push("/(leadership)/calendar" as never)}
                />
              </View>
            </View>
          </View>

          {(data?.absentTeachers ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Absent teachers")}
                actionLabel={caps.canManageSubstitutes ? t("Substitutes") : undefined}
                onActionPress={
                  caps.canManageSubstitutes
                    ? () => router.push("/(leadership)/academics/substitutes" as never)
                    : undefined
                }
              />
              <SurfaceGroup>
                {(data?.absentTeachers ?? []).slice(0, 4).map((tRow, idx, arr) => (
                  <ListRow
                    key={`${tRow.displayName ?? idx}`}
                    title={tRow.displayName ?? tRow.employeeName ?? "Teacher"}
                    trailing={<StatusIndicator label={tRow.status ?? "ABSENT"} tone="warning" />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Quick Actions")} />
            <SurfaceGroup>
              {quickActions.map((act, idx) => (
                <ListRow
                  key={act.key}
                  title={act.label}
                  subtitle={act.subtitle}
                  leading={act.icon}
                  showChevron
                  showDivider={idx < quickActions.length - 1}
                  onPress={act.onPress}
                />
              ))}
            </SurfaceGroup>
          </View>

          {(data?.upcomingExams ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Upcoming exams")}
                actionLabel="View all"
                onActionPress={() => router.push("/(leadership)/examinations" as never)}
              />
              <SurfaceGroup>
                {(data?.upcomingExams ?? []).slice(0, 4).map((ex, idx, arr) => (
                  <ListRow
                    key={ex.id}
                    title={ex.name}
                    subtitle={ex.startDate ? ex.startDate.slice(0, 10) : ex.status}
                    trailing={<StatusIndicator label={ex.status} tone="accent" />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({ pathname: "/(leadership)/examinations/[id]", params: { id: ex.id } } as never)
                    }
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {(data?.pendingApprovals ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Approvals")}
                actionLabel="Open queue"
                onActionPress={() => router.push("/(principal)/approvals")}
              />
              <SurfaceGroup>
                {(data?.pendingApprovals ?? []).slice(0, 4).map((task, idx, arr) => (
                  <ListRow
                    key={task.id}
                    title={task.title}
                    subtitle={task.description}
                    leading={<CheckSquare size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push("/(principal)/approvals")}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Announcements")} />
            {(data?.announcements ?? []).length === 0 ? (
              <EmptyState title="No school announcements" />
            ) : (
              <SurfaceGroup>
                {(data?.announcements ?? []).map((ann, idx, arr) => (
                  <ListRow
                    key={ann.id}
                    title={ann.title}
                    subtitle={ann.summary ?? undefined}
                    showDivider={idx < arr.length - 1}
                    onPress={
                      caps.canViewNotices
                        ? () => router.push("/(leadership)/notices" as never)
                        : undefined
                    }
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
