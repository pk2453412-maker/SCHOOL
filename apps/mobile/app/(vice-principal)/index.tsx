import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  Calendar,
  CalendarCheck,
  Clock,
  GraduationCap,
  UserCheck,
  Users,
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
  buildNeedsAttentionItems,
  classifyDailySlots,
  formatAttendanceMetric,
  hasVpPermission,
  type VicePrincipalDashboardPayload,
} from "@/features/vice-principal/vp-api";
import { useVpLocale } from "@/features/vice-principal/vp-locale";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function VicePrincipalDashboardScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useVpLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const sessionId = bootstrap?.academicSession.currentSession?.id ?? "NONE";
  const canViewTeachers = hasVpPermission(bootstrap, "teachers.view", "employees.view");

  const dashQ = useQuery({
    queryKey: ["vp-dashboard", schoolId, branchId, sessionId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<VicePrincipalDashboardPayload>(MOBILE_ENDPOINTS.dashboard("vice-principal"), {
        signal,
      }),
    enabled: Boolean(schoolId),
  });

  if (!bootstrap) return null;

  if (!caps.canViewAcademics && !caps.canViewAttendance && !caps.canViewApprovals && !caps.canViewTimetable) {
    return (
      <AppScreen>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const data = dashQ.data;
  const stuAtt = data?.attendanceSummary?.studentAttendance;
  const attValue = formatAttendanceMetric(stuAtt);
  const nowMin = data?.currentTimeMinutes ?? new Date().getHours() * 60 + new Date().getMinutes();
  const slotBuckets = classifyDailySlots(data?.dailySlots ?? [], nowMin);
  const currentPeriod = slotBuckets.current[0];
  const nextPeriod = slotBuckets.upcoming[0];
  const activeSubsCount =
    typeof data?.activeSubstitutionsCount === "number"
      ? data.activeSubstitutionsCount
      : (data?.dailySlots ?? []).filter((s) => Boolean(s.activeOverride)).length;

  const needsAttention = buildNeedsAttentionItems(data, {
    canManageSubstitutes: caps.canManageSubstitutes,
    canViewHomeworkPlans: caps.canViewHomeworkPlans,
    canViewApprovals: caps.canViewApprovals,
    canViewAcademics: caps.canViewAcademics,
    canViewExams: caps.canViewExams,
  });

  const prioritizedActions = [
    ...(caps.canManageSubstitutes
      ? [
          {
            key: "subs",
            label: t("Substitutions"),
            subtitle:
              (data?.uncoveredSlotsCount ?? 0) > 0
                ? `${data?.uncoveredSlotsCount} uncovered period(s)`
                : "Arrange teacher coverage",
            icon: <UserCheck size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(vice-principal)/substitutions" as never),
          },
        ]
      : []),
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
    ...(caps.canViewApprovals
      ? [
          {
            key: "approvals",
            label: t("Approvals"),
            subtitle: `${data?.pendingApprovalsCount ?? 0} pending request(s)`,
            icon: <Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(vice-principal)/approvals" as never),
          },
        ]
      : []),
    ...(canViewTeachers
      ? [
          {
            key: "teachers",
            label: t("Teacher Coordination"),
            subtitle: "Faculty directory & workload",
            icon: <Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(vice-principal)/teachers" as never),
          },
        ]
      : []),
    ...(caps.canViewStudents
      ? [
          {
            key: "students",
            label: t("Student Monitoring"),
            subtitle: "Search & attendance profile",
            icon: <GraduationCap size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(vice-principal)/students" as never),
          },
        ]
      : []),
    ...(caps.canViewHomeworkPlans
      ? [
          {
            key: "plans",
            label: t("Lesson Plans"),
            subtitle: `${data?.pendingLessonPlansCount ?? 0} pending review`,
            icon: <BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/academics/homework-plans" as never),
          },
        ]
      : []),
    ...(caps.canViewCalendar
      ? [
          {
            key: "cal",
            label: t("Academic Calendar"),
            subtitle: `${data?.upcomingEventsCount ?? 0} event(s)`,
            icon: <Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/calendar" as never),
          },
        ]
      : []),
  ];

  const todayHeaderDate = data?.todayIso ?? new Date().toISOString().slice(0, 10);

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
              schoolCode={`${t("Vice Principal")} • ${bootstrap.user.fullName}`}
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
          {/* Section B: Current School Status */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Current School Status")}
              actionLabel={todayHeaderDate}
            />
            <SurfaceGroup>
              <ListRow
                title={data?.isWorkingDay === false ? t("Non-Working Day") : t("Working Day")}
                subtitle={
                  data?.shifts?.[0]
                    ? `${data.shifts[0].name} (${data.shifts[0].start_time}–${data.shifts[0].end_time})`
                    : data?.timezone ?? bootstrap.school.timezone
                }
                trailing={
                  <StatusIndicator
                    label={data?.isWorkingDay === false ? "HOLIDAY" : "ACTIVE"}
                    tone={data?.isWorkingDay === false ? "neutral" : "success"}
                    showIcon={false}
                  />
                }
              />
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
                        : `${data?.scheduledClassesToday ?? 0} scheduled periods today`
                  }
                  showChevron
                  onPress={() => router.push("/(vice-principal)/operations" as never)}
                />
              ) : null}
              <ListRow
                title={t("Active Substitutions")}
                subtitle={`${data?.uncoveredSlotsCount ?? 0} uncovered period(s)`}
                trailing={
                  <StatusIndicator
                    label={String(activeSubsCount)}
                    tone={(data?.uncoveredSlotsCount ?? 0) > 0 ? "warning" : "success"}
                    showIcon={false}
                  />
                }
                showChevron={caps.canManageSubstitutes}
                showDivider={false}
                onPress={
                  caps.canManageSubstitutes
                    ? () => router.push("/(vice-principal)/substitutions" as never)
                    : undefined
                }
              />
            </SurfaceGroup>
          </View>

          {/* Section C: Needs Attention */}
          {needsAttention.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Needs Attention")} />
              <SurfaceGroup>
                {needsAttention.map((item, idx) => (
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
                        label={item.tone === "error" ? "URGENT" : item.tone === "warning" ? "ACTION" : "INFO"}
                        tone={item.tone}
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={idx < needsAttention.length - 1}
                    onPress={() => router.push(item.route as never)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Section D: Live Summary */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {typeof data?.totalStudentsCount === "number" ? (
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Total Students")}
                  value={data.totalStudentsCount}
                  hint={attValue !== "—" ? `${t("Today's attendance")}: ${attValue}` : undefined}
                  onPress={
                    caps.canViewStudents
                      ? () => router.push("/(vice-principal)/students" as never)
                      : undefined
                  }
                />
              </View>
            ) : null}
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label={t("Today's attendance")}
                value={attValue}
                hint={
                  stuAtt?.totalRecords
                    ? `${stuAtt.presentCount ?? 0} present / ${stuAtt.absentCount ?? 0} absent`
                    : "Student check-in"
                }
                tone="success"
                onPress={
                  caps.canViewAttendance
                    ? () => router.push("/(leadership)/attendance" as never)
                    : undefined
                }
              />
            </View>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label={t("Absent teachers")}
                value={data?.absentTeachersCount ?? 0}
                hint={
                  typeof data?.totalTeachersCount === "number" && data.totalTeachersCount > 0
                    ? `${data.presentTeachersCount ?? 0}/${data.totalTeachersCount} present`
                    : (data?.uncoveredSlotsCount ?? 0) > 0
                      ? `${data?.uncoveredSlotsCount} ${t("Uncovered")}`
                      : t("Coverage stable")
                }
                tone={(data?.uncoveredSlotsCount ?? 0) > 0 ? "warning" : "primary"}
                onPress={
                  caps.canManageSubstitutes
                    ? () => router.push("/(vice-principal)/substitutions" as never)
                    : undefined
                }
              />
            </View>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label={t("Pending approvals")}
                value={data?.pendingApprovalsCount ?? 0}
                hint="Leave & requests"
                tone={(data?.pendingApprovalsCount ?? 0) > 0 ? "warning" : "primary"}
                onPress={
                  caps.canViewApprovals
                    ? () => router.push("/(vice-principal)/approvals" as never)
                    : undefined
                }
              />
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Academic Snapshot")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Pending lesson plans")}
                  value={data?.pendingLessonPlansCount ?? 0}
                  tone={(data?.pendingLessonPlansCount ?? 0) > 0 ? "warning" : "success"}
                />
              </View>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Homework Grading")}
                  value={data?.homeworkPendingGradingCount ?? data?.homeworkCount ?? 0}
                  hint={`${data?.homeworkCount ?? 0} ${t("Homework assigned")}`}
                  tone={(data?.homeworkPendingGradingCount ?? 0) > 0 ? "warning" : "accent"}
                />
              </View>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Overloaded teachers")}
                  value={data?.workloadSummary?.overloadedTeachers ?? 0}
                  tone={(data?.workloadSummary?.overloadedTeachers ?? 0) > 0 ? "warning" : "success"}
                />
              </View>
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Upcoming events")}
                  value={data?.upcomingEventsCount ?? 0}
                />
              </View>
            </View>
          </View>

          {(data?.absentTeachers ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Absent teachers")}
                actionLabel={caps.canManageSubstitutes ? t("Substitutions") : undefined}
                onActionPress={
                  caps.canManageSubstitutes
                    ? () => router.push("/(vice-principal)/substitutions" as never)
                    : undefined
                }
              />
              <SurfaceGroup>
                {(data?.absentTeachers ?? []).slice(0, 5).map((row, idx, arr) => (
                  <ListRow
                    key={`${row.employeeId ?? row.displayName ?? idx}`}
                    title={row.displayName ?? row.employeeName ?? "Teacher"}
                    trailing={<StatusIndicator label={row.status ?? "ABSENT"} tone="warning" />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Section E: Quick Actions */}
          {prioritizedActions.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Quick Actions")} />
              <SurfaceGroup>
                {prioritizedActions.slice(0, 6).map((act, idx, arr) => (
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
                title={t("Upcoming exams")}
                actionLabel={t("View all")}
                onActionPress={() => router.push("/(vice-principal)/exams" as never)}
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

          {(data?.announcements ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Announcements")} />
              <SurfaceGroup>
                {(data?.announcements ?? []).map((ann, idx, arr) => (
                  <ListRow
                    key={ann.id}
                    title={ann.title}
                    subtitle={ann.summary ?? undefined}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {!data?.announcements?.length && needsAttention.length === 0 ? (
            <EmptyState title="Daily operations look steady" description="No urgent alerts right now." />
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
