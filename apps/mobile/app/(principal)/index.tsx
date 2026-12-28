import React from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CalendarCheck,
  CheckSquare,
  Clock,
  GraduationCap,
  Megaphone,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import { SchoolBranding, WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppText,
  Avatar,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  PermissionDeniedState,
  StatusIndicator,
} from "@/design-system";
import { formatMinorMoney } from "@/features/accountant/accountant-api";
import { readAdminWidgetMetric } from "@/features/admin/admin-api";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import { PrincipalHomeHeader, PrincipalHomeSummary } from "@/features/principal/PrincipalHome";
import {
  PrincipalActionGrid,
  PrincipalBarChart,
  PrincipalCard,
  PrincipalDataCard,
  PrincipalKpiStrip,
  PrincipalProgressBar,
  PrincipalScreen,
  PrincipalSectionCard,
  PrincipalSectionHeader,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { homeRouteForRole } from "@/features/workspace/role-routes";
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
      percentage?: {
        status?: "AVAILABLE" | "UNAVAILABLE";
        percentage?: number;
        markedDays?: number;
        unmarkedDays?: number;
        value?: number | null;
      };
    };
  } | null;
  scheduledClassesToday: number;
  absentTeachersCount: number;
  uncoveredSlotsCount: number;
  absentTeachers: Array<{ employeeId?: string; displayName?: string; employeeName?: string; status?: string }>;
  upcomingExams: Array<{ id: string; name: string; status: string; startDate?: string | null }>;
  upcomingEventsCount: number;
  homeworkCount: number;
  pendingLessonPlansCount: number;
  workloadSummary: {
    teacherCount?: number;
    overloadedTeachers?: number;
  } | null;
  pendingApprovalsCount: number;
  pendingTasksCount?: number;
  pendingApprovals: Array<{
    id: string;
    category: string;
    title: string;
    description: string;
    priority: string;
  }>;
  announcements: Array<{ id: string; title: string; summary?: string | null }>;
}

interface FinanceSummaryResponse {
  currency?: string;
  feesCollectedThisMonthMinor?: string;
  totalOutstandingMinor?: string;
  collectionPercentage?: number;
}

const android = Platform.OS === "android";

export default function PrincipalDashboardScreen() {
  const router = useRouter();
  const { colors, spacing } = usePrincipalTheme();
  const { t, language } = usePrincipalLocale();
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

  const financeQ = useQuery({
    queryKey: ["principal-finance-summary", schoolId, branchId, epoch],
    queryFn: () => mobileApi.get<FinanceSummaryResponse>("/api/v1/school/finance/dashboard"),
    enabled: Boolean(schoolId) && caps.canViewFinanceDashboard,
  });

  if (!bootstrap) return null;

  if (!caps.isPrincipalProfile && !caps.canViewAcademics && !caps.canViewApprovals) {
    return (
      <PrincipalScreen>
        <PermissionDeniedState message={t("You don't have access.")} />
      </PrincipalScreen>
    );
  }

  const data = principalQ.data;
  const widgets = data?.dashboard?.widgets;
  const activeStudents = readAdminWidgetMetric(widgets, "students.active_total");
  const teacherCount = readAdminWidgetMetric(widgets, "hr.teacher_count");
  const staffCount = readAdminWidgetMetric(widgets, "hr.employee_count");
  const stuAtt = data?.attendanceSummary?.studentAttendance;
  const rate = stuAtt?.percentage;
  // Cached responses may use "value". Headcounts cannot represent weighted half-days.
  const percent = rate?.percentage ?? rate?.value;
  const attPct = rate?.status !== "UNAVAILABLE" && typeof percent === "number" && Number.isFinite(percent)
    ? percent : null;
  const attValue = attPct === null ? "—" : `${attPct}%`;
  const attHint = rate?.unmarkedDays
    ? `${rate.unmarkedDays} unmarked`
    : attPct !== null && stuAtt?.presentCount != null ? `${stuAtt.presentCount} present` : "Student check-in";

  const fin = financeQ.data;
  const finCurrency = fin?.currency ?? bootstrap.school.currency ?? "INR";
  const unreadCount = bootstrap.unreadNotificationCount ?? 0;
  const todayLabel = new Date().toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", {
    timeZone: bootstrap.school.timezone,
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  const openAttendance = () => router.push("/(leadership)/attendance" as never);
  const openApprovals = () => router.push("/(principal)/approvals" as never);
  const openSubstitutes = () => router.push("/(leadership)/academics/substitutes" as never);
  const openLessonPlans = () => router.push("/(leadership)/academics/homework-plans" as never);
  const openTimetable = () => router.push("/(leadership)/academics/timetable" as never);
  const openTeachers = () => router.push("/(leadership)/principal/hr-teachers" as never);
  const openFinance = () => router.push("/(leadership)/finance" as never);
  const openWorkspace = () => router.push("/(principal)/more" as never);
  const openNotifications = () => router.push("/(shared)/notifications" as never);

  const quickActions = [
    ...(caps.canViewTasks
      ? [
          {
            id: "tasks",
            title: t("My Tasks"),
            subtitle: "Pending actions",
            badge: data?.pendingTasksCount || undefined,
            icon: <CheckSquare size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/principal/tasks" as never),
          },
        ]
      : []),
    ...(caps.canViewAttendance
      ? [
          {
            id: "att",
            title: t("Attendance"),
            subtitle: t("Today's attendance"),
            icon: <CalendarCheck size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: openAttendance,
          },
        ]
      : []),
    ...(caps.canViewTimetable
      ? [
          {
            id: "tt",
            title: t("Timetable"),
            subtitle: `${data?.scheduledClassesToday ?? 0} periods today`,
            icon: <Clock size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: openTimetable,
          },
        ]
      : []),
    ...(caps.canManageSubstitutes
      ? [
          {
            id: "subs",
            title: t("Substitutes"),
            subtitle:
              (data?.uncoveredSlotsCount ?? 0) > 0
                ? `${data?.uncoveredSlotsCount} uncovered period(s)`
                : "Teacher coverage",
            badge: (data?.uncoveredSlotsCount ?? 0) > 0 ? data?.uncoveredSlotsCount : undefined,
            icon: <UserCheck size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: openSubstitutes,
          },
        ]
      : []),
    ...(caps.canViewExams
      ? [
          {
            id: "exams",
            title: t("Examinations"),
            subtitle: "Schedules & results",
            icon: <Award size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/examinations" as never),
          },
        ]
      : []),
    ...(caps.canViewAcademics
      ? [
          {
            id: "workload",
            title: t("Teacher Workload"),
            subtitle: "Faculty schedule load",
            icon: <Users size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/academics/workload" as never),
          },
        ]
      : []),
    ...(caps.canViewHomeworkPlans
      ? [
          {
            id: "lms",
            title: t("Lesson Plans"),
            subtitle: `${data?.pendingLessonPlansCount ?? 0} pending review`,
            icon: <BookOpen size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: openLessonPlans,
          },
          {
            id: "syllabus",
            title: t("Syllabus Progress"),
            subtitle: "Curriculum tracking",
            icon: <GraduationCap size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(principal)/syllabus" as never),
          },
        ]
      : []),
    ...(caps.canViewNotices
      ? [
          {
            id: "notices",
            title: t("Notices"),
            subtitle: "Circulars & news",
            icon: <Megaphone size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/notices" as never),
          },
        ]
      : []),
    ...(caps.canViewCalendar
      ? [
          {
            id: "cal",
            title: t("Academic Calendar"),
            subtitle: "Events & holidays",
            icon: <Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/calendar" as never),
          },
        ]
      : []),
    ...(caps.canViewAnalytics
      ? [
          {
            id: "bi",
            title: t("Analytics & BI"),
            subtitle: "KPI targets & insights",
            icon: <BarChart3 size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/principal/analytics" as never),
          },
        ]
      : []),
    ...(caps.canViewReports
      ? [
          {
            id: "reports",
            title: t("Reports"),
            subtitle: "Templates & exports",
            icon: <BarChart3 size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(principal)/reports" as never),
          },
        ]
      : []),
  ];

  const pulseChartData = [
    ...(attPct !== null ? [{
      label: t("Today's attendance"),
      value: attPct,
      displayValue: `${attValue} present`,
    }] : []),
    {
      label: t("Scheduled classes"),
      value: data?.scheduledClassesToday ?? 0,
      displayValue: `${data?.scheduledClassesToday ?? 0} periods`,
    },
    {
      label: t("Homework assigned"),
      value: data?.homeworkCount ?? 0,
      displayValue: `${data?.homeworkCount ?? 0} items`,
    },
    {
      label: t("Pending approvals"),
      value: data?.pendingApprovalsCount ?? 0,
      displayValue: `${data?.pendingApprovalsCount ?? 0} queued`,
    },
  ];

  return (
    <PrincipalScreen
      refreshing={principalQ.isRefetching || financeQ.isRefetching}
      onRefresh={() => {
        void principalQ.refetch();
        if (caps.canViewFinanceDashboard) void financeQ.refetch();
      }}
      header={
        android ? (
          <PrincipalHomeHeader
            bootstrap={bootstrap}
            onNotifications={openNotifications}
            onWorkspace={openWorkspace}
          />
        ) : (
          <View
            style={[
              styles.topBar,
              {
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.sm + 2,
              },
            ]}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <SchoolBranding
                schoolName={bootstrap.school.name}
                schoolCode={`${t("Principal")} • ${todayLabel}`}
                logoUrl={bootstrap.school.logoUrl}
              />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Notifications")}
                onPress={openNotifications}
                style={({ pressed }) => [
                  styles.bellButton,
                  {
                    backgroundColor: pressed ? colors.primarySoft : colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Bell size={19} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
                {unreadCount > 0 ? (
                  <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
                ) : null}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("My Workspace")}
                onPress={openWorkspace}
                style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
              >
                <Avatar name={bootstrap.user.fullName} size={36} />
              </Pressable>
            </View>
          </View>
        )
      }
    >
      {/* The Android header contains the session and branch controls. */}
      {!android && <PrincipalCard>
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText variant="micro" color={colors.primary} style={{ fontWeight: "700" }}>
                {bootstrap.branch.currentBranch?.name ?? bootstrap.school.shortName ?? bootstrap.school.name}
              </AppText>
              <AppText variant="sectionTitle" color={colors.textPrimary} numberOfLines={1}>
                {bootstrap.user.fullName}
              </AppText>
            </View>
            {bootstrap.academicSession.currentSession?.name ? (
              <View
                style={{
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primaryBorder,
                  borderWidth: 1,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 999,
                }}
              >
                <AppText variant="micro" color={colors.primary} style={{ fontWeight: "700" }}>
                  {bootstrap.academicSession.currentSession.name}
                </AppText>
              </View>
            ) : null}
          </View>
          <LeadershipContextBar />
        </View>
      </PrincipalCard>}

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
          {android && (
            <PrincipalHomeSummary
              date={todayLabel}
              attendance={{
                percent: attPct, value: attValue, marked: rate?.markedDays, unmarked: rate?.unmarkedDays,
                present: stuAtt?.presentCount, absent: stuAtt?.absentCount,
                students: caps.canViewStudents ? activeStudents : null,
                onPress: openAttendance,
              }}
              approvals={{
                value: data?.pendingApprovalsCount ?? 0,
                onPress: openApprovals,
              }}
              absences={{
                value: data?.absentTeachersCount ?? 0, uncovered: data?.uncoveredSlotsCount ?? 0,
                onPress: openSubstitutes,
              }}
              plans={{
                value: data?.pendingLessonPlansCount ?? 0,
                onPress: openLessonPlans,
              }}
              classes={{
                value: data?.scheduledClassesToday ?? 0,
                onPress: openTimetable,
              }}
              teachers={caps.canViewEmployees ? {
                value: teacherCount ?? "—",
                onPress: openTeachers,
              } : undefined}
              fees={caps.canViewFinanceDashboard && fin ? {
                value: typeof fin.collectionPercentage === "number" ? `${Math.round(fin.collectionPercentage)}%` : "—",
                onPress: openFinance,
              } : undefined}
              actions={quickActions}
            />
          )}
          <View style={{ gap: spacing.sm }}>
            <PrincipalSectionHeader
              title={t("School Overview")}
              subtitle={android ? [bootstrap.branch.currentBranch?.name, bootstrap.user.fullName].filter(Boolean).join(" · ") : undefined}
            />
            <PrincipalKpiStrip
              items={[
                ...(caps.canViewStudents
                  ? [
                      {
                        label: t("Students"),
                        value: activeStudents ?? "—",
                        hint: t("Active students"),
                        tone: "primary" as const,
                        icon: <GraduationCap size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
                        onPress: () => router.push("/(principal)/people" as never),
                      },
                    ]
                  : []),
                ...(caps.canViewEmployees
                  ? [
                      {
                        label: t("Teachers"),
                        value: teacherCount ?? "—",
                        hint: t("Teaching faculty"),
                        tone: "accent" as const,
                        icon: <UserCheck size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
                        onPress: openTeachers,
                      },
                      {
                        label: t("Staff"),
                        value: staffCount ?? "—",
                        hint: t("Active employees"),
                        tone: "success" as const,
                        icon: <Users size={16} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
                        onPress: () => router.push("/(leadership)/principal/hr-org" as never),
                      },
                    ]
                  : []),
              ]}
            />
          </View>

          {!android && <PrincipalKpiStrip
            items={[
              {
                label: t("Today's attendance"),
                value: attValue,
                hint: attHint,
                tone: "success",
                icon: <CalendarCheck size={16} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
                onPress: openAttendance,
              },
              {
                label: t("Absent teachers"),
                value: data?.absentTeachersCount ?? 0,
                hint:
                  (data?.uncoveredSlotsCount ?? 0) > 0
                    ? `${data?.uncoveredSlotsCount} uncovered`
                    : "Coverage stable",
                tone: (data?.uncoveredSlotsCount ?? 0) > 0 ? "warning" : "primary",
                icon: <UserCheck size={16} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />,
                onPress: openSubstitutes,
              },
              {
                label: t("Scheduled classes"),
                value: data?.scheduledClassesToday ?? 0,
                hint: "Today's periods",
                tone: "accent",
                icon: <Clock size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
                onPress: openTimetable,
              },
              {
                label: t("Pending approvals"),
                value: data?.pendingApprovalsCount ?? 0,
                hint: "Awaiting review",
                tone: (data?.pendingApprovalsCount ?? 0) > 0 ? "warning" : "primary",
                icon: <CheckSquare size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
                onPress: openApprovals,
              },
            ]}
          />}

          {/* Conditional Real Finance Snapshot (only when authorized) */}
          {caps.canViewFinanceDashboard && fin ? (
            <View style={{ gap: spacing.sm }}>
              <PrincipalSectionHeader
                title={t("Fee Collection")}
                actionLabel="Open Finance"
                onActionPress={openFinance}
              />
              <PrincipalKpiStrip
                items={[
                  {
                    label: t("Fees Collected"),
                    value: formatMinorMoney(fin.feesCollectedThisMonthMinor, finCurrency, language),
                    hint: "This month",
                    tone: "success",
                    icon: <Wallet size={16} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
                    onPress: openFinance,
                  },
                  {
                    label: t("Pending Fees"),
                    value: formatMinorMoney(fin.totalOutstandingMinor, finCurrency, language),
                    hint: `${Math.round(fin.collectionPercentage ?? 0)}% collected`,
                    tone: "warning",
                    icon: <Wallet size={16} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />,
                    onPress: openFinance,
                  },
                ]}
              />
            </View>
          ) : null}

          {/* Academic Progress */}
          <View style={{ gap: spacing.sm }}>
            <PrincipalSectionHeader
              title={t("Academic Progress")}
              actionLabel={caps.canViewAcademics ? t("Academics") : undefined}
              onActionPress={
                caps.canViewAcademics
                  ? () => router.push("/(principal)/academics" as never)
                  : undefined
              }
            />
            <PrincipalKpiStrip
              items={[
                {
                  label: t("Pending lesson plans"),
                  value: data?.pendingLessonPlansCount ?? 0,
                  tone: (data?.pendingLessonPlansCount ?? 0) > 0 ? "warning" : "success",
                  icon: <BookOpen size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
                  onPress: openLessonPlans,
                },
                {
                  label: t("Homework assigned"),
                  value: data?.homeworkCount ?? 0,
                  tone: "accent",
                  icon: <GraduationCap size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
                  onPress: () => router.push("/(leadership)/principal/lms" as never),
                },
                {
                  label: t("Overloaded teachers"),
                  value: data?.workloadSummary?.overloadedTeachers ?? 0,
                  tone: (data?.workloadSummary?.overloadedTeachers ?? 0) > 0 ? "warning" : "success",
                  icon: <Users size={16} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />,
                  onPress: () => router.push("/(leadership)/academics/workload" as never),
                },
                {
                  label: t("Upcoming events"),
                  value: data?.upcomingEventsCount ?? 0,
                  tone: "primary",
                  icon: <Calendar size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
                  onPress: () => router.push("/(leadership)/calendar" as never),
                },
              ]}
            />
          </View>

          {/* Daily Campus Pulse Chart */}
          <PrincipalCard>
            <View style={{ gap: spacing.sm }}>
              <PrincipalSectionHeader title={t("Today's Snapshot")} />
              {attPct !== null ? (
                <PrincipalProgressBar
                  label={t("Attendance Rate")}
                  valueLabel={`${attValue} · ${attHint}`}
                  percentage={attPct}
                  tone={attPct >= 85 ? "success" : attPct >= 70 ? "warning" : "error"}
                />
              ) : null}
              {caps.canViewFinanceDashboard && typeof fin?.collectionPercentage === "number" ? (
                <PrincipalProgressBar
                  label={t("Collection Rate")}
                  valueLabel={`${Math.round(fin.collectionPercentage)}%`}
                  percentage={fin.collectionPercentage}
                  tone="primary"
                />
              ) : null}
            </View>
          </PrincipalCard>

          <PrincipalBarChart
            title={t("Executive Insights")}
            subtitle={bootstrap.academicSession.currentSession?.name ?? bootstrap.school.name}
            data={pulseChartData}
          />

          {/* Absent Teachers */}
          {(data?.absentTeachers ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <PrincipalSectionHeader
                title={t("Absent teachers")}
                actionLabel={caps.canManageSubstitutes ? t("Substitutes") : undefined}
                onActionPress={
                  caps.canManageSubstitutes
                    ? openSubstitutes
                    : undefined
                }
              />
              <PrincipalSectionCard>
                {(data?.absentTeachers ?? []).slice(0, 4).map((tRow, idx, arr) => (
                  <ListRow
                    key={tRow.employeeId ?? String(idx)}
                    title={tRow.displayName ?? tRow.employeeName ?? "Teacher"}
                    trailing={<StatusIndicator label={tRow.status ?? "ABSENT"} tone="warning" />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </PrincipalSectionCard>
            </View>
          ) : null}

          {!android && <View style={{ gap: spacing.sm }}>
            <PrincipalSectionHeader title={t("Quick Actions")} />
            <PrincipalActionGrid items={quickActions} />
          </View>}

          {/* Upcoming Exams */}
          {(data?.upcomingExams ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <PrincipalSectionHeader
                title={t("Upcoming exams")}
                actionLabel="View all"
                onActionPress={() => router.push("/(leadership)/examinations" as never)}
              />
              <PrincipalSectionCard>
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
              </PrincipalSectionCard>
            </View>
          ) : null}

          {/* Pending Approvals Preview */}
          {(data?.pendingApprovals ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <PrincipalSectionHeader
                title={t("Approvals")}
                actionLabel="Open queue"
                onActionPress={() => router.push("/(principal)/approvals")}
              />
              <View style={{ gap: spacing.xs }}>
                {(data?.pendingApprovals ?? []).slice(0, 4).map((task) => (
                  <PrincipalDataCard
                    key={task.id}
                    title={task.title}
                    subtitle={task.description}
                    statusLabel={task.priority}
                    statusTone={task.priority === "HIGH" ? "error" : "accent"}
                    leading={
                      <CheckSquare size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />
                    }
                    onPress={() => router.push("/(principal)/approvals")}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {/* Announcements */}
          <View style={{ gap: spacing.sm }}>
            <PrincipalSectionHeader
              title={t("Announcements")}
              actionLabel={caps.canViewNotices ? t("Notices") : undefined}
              onActionPress={
                caps.canViewNotices ? () => router.push("/(leadership)/notices" as never) : undefined
              }
            />
            {(data?.announcements ?? []).length === 0 ? (
              <EmptyState title="No school announcements" />
            ) : (
              <PrincipalSectionCard>
                {(data?.announcements ?? []).map((ann, idx, arr) => (
                  <ListRow
                    key={ann.id}
                    title={ann.title}
                    subtitle={ann.summary ?? undefined}
                    showChevron={caps.canViewNotices}
                    showDivider={idx < arr.length - 1}
                    onPress={
                      caps.canViewNotices
                        ? () => router.push("/(leadership)/notices" as never)
                        : undefined
                    }
                  />
                ))}
              </PrincipalSectionCard>
            )}
          </View>
        </View>
      )}
    </PrincipalScreen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    gap: 8,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  unreadDot: {
    position: "absolute",
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
