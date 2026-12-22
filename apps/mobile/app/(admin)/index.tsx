import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  BarChart2,
  Bell,
  Calendar,
  CalendarCheck,
  CheckSquare,
  Clock,
  CreditCard,
  Layers,
  Search,
  UserPlus,
  Users,
} from "lucide-react-native";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { QuickActionGrid, TimetableCard } from "@/components/cards/domain-cards";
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
  NetworkStatusBanner,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  formatMinorMoney,
  readAdminWidgetMetric,
  useAdminActivity,
  useAdminAttendanceDashboard,
  useAdminDailyTimetable,
  useAdminDashboard,
  useAdminHrReports,
} from "@/features/admin/admin-api";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function SchoolAdminOverviewScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, language } = useAdminLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const caps = useMobileCapabilities();
  const todayIso = new Date().toISOString().slice(0, 10);

  const adminQ = useAdminDashboard(Boolean(bootstrap));
  const attQ = useAdminAttendanceDashboard(todayIso, Boolean(bootstrap) && caps.canViewAttendance);
  const ttQ = useAdminDailyTimetable(todayIso, Boolean(bootstrap) && caps.canViewTimetable);
  const hrQ = useAdminHrReports(Boolean(bootstrap) && caps.canViewEmployees);
  const actQ = useAdminActivity(Boolean(bootstrap));

  if (!bootstrap) return null;

  if (
    !caps.canViewPeople &&
    !caps.canViewApprovals &&
    !caps.canViewReports &&
    !caps.canViewFinanceDashboard
  ) {
    return (
      <AppScreen>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const widgets = adminQ.data?.dashboard?.widgets;
  const studentsVal = readAdminWidgetMetric(widgets, "students.active_total");
  const staffVal =
    readAdminWidgetMetric(widgets, "hr.teacher_count") ??
    readAdminWidgetMetric(widgets, "school.user_memberships");
  const admissionCount = readAdminWidgetMetric(widgets, "admissions.application_count");

  const stuAtt = attQ.data?.studentAttendance ?? adminQ.data?.attendanceSummary?.studentAttendance;
  const staffAtt = attQ.data?.staffAttendance ?? adminQ.data?.attendanceSummary?.staffAttendance;
  const attendanceDisplay =
    typeof stuAtt?.percentage?.value === "number"
      ? `${Math.round(stuAtt.percentage.value)}%`
      : stuAtt?.totalRecords
        ? `${stuAtt.presentCount ?? 0}/${stuAtt.totalRecords}`
        : readAdminWidgetMetric(widgets, "attendance.student_today") ?? "—";

  const fin = adminQ.data?.financeSummary;
  const currency = fin?.currency ?? bootstrap.school.currency ?? "INR";
  const pendingApprovalsCount = adminQ.data?.pendingApprovalsCount ?? 0;
  const pendingDocVerifications = hrQ.data?.pendingDocumentVerifications ?? 0;
  const expiringContracts = hrQ.data?.expiringContracts?.length ?? 0;
  const todaySlots = (ttQ.data?.slots ?? []).slice(0, 3);
  const activityRows = (actQ.data?.items ?? []).slice(0, 4);

  const quickActions = [
    ...(caps.canCreateStudents
      ? [
          {
            key: "add-student",
            label: t("Add Student"),
            subtitle: t("New Admission"),
            icon: <UserPlus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/students/create" as never),
          },
        ]
      : caps.canViewStudents
        ? [
            {
              key: "students",
              label: t("Students"),
              subtitle: t("People"),
              icon: <Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
              onPress: () => router.push("/(admin)/people"),
            },
          ]
        : []),
    ...(caps.canViewAdmissions
      ? [
          {
            key: "admissions",
            label: t("Admissions"),
            subtitle: "Review applications",
            icon: <UserPlus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/admissions" as never),
          },
        ]
      : []),
    ...(caps.canViewAttendance
      ? [
          {
            key: "attendance",
            label: t("Student Attendance"),
            subtitle: "Daily register",
            icon: <CalendarCheck size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/attendance" as never),
          },
        ]
      : []),
    ...(caps.canGenerateDocuments
      ? [
          {
            key: "documents",
            label: t("Generate ID Card"),
            subtitle: "ID cards & certificates",
            icon: <CreditCard size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/documents" as never),
          },
        ]
      : []),
    ...(caps.canViewTimetable
      ? [
          {
            key: "timetable",
            label: t("Timetable"),
            subtitle: t("Substitutes"),
            icon: <Clock size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/academics/timetable" as never),
          },
        ]
      : []),
    {
      key: "manage",
      label: t("Manage"),
      subtitle: t("Classes & Sections"),
      icon: <Layers size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      onPress: () => router.push("/(admin)/manage" as never),
    },
    ...(caps.canViewApprovals
      ? [
          {
            key: "approvals",
            label: t("Approvals"),
            subtitle: `${pendingApprovalsCount} pending`,
            icon: <CheckSquare size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(admin)/approvals"),
          },
        ]
      : []),
    ...(caps.canViewReports
      ? [
          {
            key: "reports",
            label: t("Reports"),
            subtitle: "Analytics & exports",
            icon: <BarChart2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(admin)/reports"),
          },
        ]
      : []),
  ];

  return (
    <AppScreen
      refreshing={adminQ.isRefetching || attQ.isRefetching || ttQ.isRefetching}
      onRefresh={() => {
        void adminQ.refetch();
        if (caps.canViewAttendance) void attQ.refetch();
        if (caps.canViewTimetable) void ttQ.refetch();
        if (caps.canViewEmployees) void hrQ.refetch();
        void actQ.refetch();
      }}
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
              schoolCode={t("School Admin")}
              logoUrl={bootstrap.school.logoUrl}
            />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
            {caps.canUseUniversalSearch ? (
              <IconButton
                accessibilityLabel={t("Search")}
                onPress={() => router.push("/(leadership)/search" as never)}
                icon={<Search size={19} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : null}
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
      <NetworkStatusBanner />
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

      {adminQ.isLoading ? (
        <DashboardSkeleton />
      ) : adminQ.isError ? (
        <ApiQueryErrorState
          error={adminQ.error}
          onRetry={() => void adminQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {/* Today's Overview KPI Grid */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Today's Overview")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {caps.canViewStudents ? (
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile
                    label={t("Total Students")}
                    value={studentsVal ?? "—"}
                    tone="accent"
                    onPress={() => router.push("/(admin)/people")}
                  />
                </View>
              ) : null}
              {caps.canViewEmployees ? (
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile
                    label={t("Staff & Faculty")}
                    value={staffVal ?? "—"}
                    onPress={() => router.push("/(admin)/people")}
                  />
                </View>
              ) : null}
              {caps.canViewAttendance ? (
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile
                    label={t("Today's Attendance")}
                    value={attendanceDisplay}
                    tone="success"
                    onPress={() => router.push("/(leadership)/attendance" as never)}
                  />
                </View>
              ) : null}
              {caps.canViewAdmissions && admissionCount !== null ? (
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile
                    label={t("Admissions")}
                    value={admissionCount}
                    onPress={() => router.push("/(leadership)/admissions" as never)}
                  />
                </View>
              ) : (
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile
                    label={t("Pending approvals")}
                    value={pendingApprovalsCount}
                    tone={pendingApprovalsCount > 0 ? "warning" : "success"}
                    onPress={() => router.push("/(admin)/approvals")}
                  />
                </View>
              )}
              {caps.canViewFinanceDashboard && fin?.feesCollectedThisMonthMinor ? (
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile
                    label={t("Monthly Collection")}
                    value={formatMinorMoney(fin.feesCollectedThisMonthMinor, currency, language)}
                    hint={
                      fin.totalOutstandingMinor
                        ? `${formatMinorMoney(fin.totalOutstandingMinor, currency, language)} due`
                        : undefined
                    }
                    tone="success"
                    onPress={() => router.push("/(leadership)/finance" as never)}
                  />
                </View>
              ) : null}
            </View>
          </View>

          {/* Quick Actions */}
          {quickActions.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Quick Actions")} />
              <QuickActionGrid actions={quickActions.slice(0, 6)} />
            </View>
          ) : null}

          {/* Action Required */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Action Required")}
              actionLabel={caps.canViewApprovals ? t("Approvals") : undefined}
              onActionPress={caps.canViewApprovals ? () => router.push("/(admin)/approvals") : undefined}
            />
            <SurfaceGroup>
              <ListRow
                leading={<CheckSquare size={17} color={pendingApprovalsCount > 0 ? colors.warning : colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                title={t("Pending approvals")}
                trailing={<StatusIndicator label={String(pendingApprovalsCount)} tone={pendingApprovalsCount > 0 ? "warning" : "success"} showIcon={false} />}
                showChevron
                onPress={() => router.push("/(admin)/approvals")}
              />
              {caps.canViewEmployees ? (
                <ListRow
                  leading={<AlertTriangle size={17} color={pendingDocVerifications > 0 ? colors.warning : colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                  title={t("Pending Documents")}
                  trailing={<StatusIndicator label={String(pendingDocVerifications)} tone={pendingDocVerifications > 0 ? "warning" : "success"} showIcon={false} />}
                  showChevron
                  showDivider={expiringContracts > 0}
                  onPress={() => router.push("/(hr)/documents" as never)}
                />
              ) : null}
              {expiringContracts > 0 ? (
                <ListRow
                  leading={<AlertTriangle size={17} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
                  title={t("Expiring Contracts")}
                  trailing={<StatusIndicator label={String(expiringContracts)} tone="error" showIcon={false} />}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(leadership)/hr" as never)}
                />
              ) : null}
            </SurfaceGroup>
          </View>

          {/* Attendance Breakdown */}
          {caps.canViewAttendance && (stuAtt || staffAtt) ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Attendance Summary")}
                actionLabel={t("Manage")}
                onActionPress={() => router.push("/(leadership)/attendance" as never)}
              />
              <SurfaceGroup>
                <ListRow
                  title={t("Students Present")}
                  trailing={
                    <StatusIndicator
                      label={`${stuAtt?.presentCount ?? 0} / ${stuAtt?.totalRecords ?? 0}`}
                      tone="success"
                      showIcon={false}
                    />
                  }
                />
                <ListRow
                  title={t("Students Absent")}
                  trailing={<StatusIndicator label={String(stuAtt?.absentCount ?? 0)} tone={(stuAtt?.absentCount ?? 0) > 0 ? "error" : "neutral"} showIcon={false} />}
                />
                <ListRow
                  title={t("Staff Present")}
                  trailing={
                    <StatusIndicator
                      label={`${staffAtt?.presentCount ?? 0} / ${staffAtt?.totalRecords ?? 0}`}
                      tone="accent"
                      showIcon={false}
                    />
                  }
                  showDivider={false}
                />
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Today's Schedule */}
          {caps.canViewTimetable ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Today's Schedule")}
                actionLabel={t("Timetable")}
                onActionPress={() => router.push("/(leadership)/academics/timetable" as never)}
              />
              {todaySlots.length === 0 ? (
                <EmptyState title={t("No classes scheduled today")} />
              ) : (
                <View style={{ gap: spacing.xs }}>
                  {todaySlots.map((slot) => (
                    <TimetableCard
                      key={slot.id}
                      subjectName={`${slot.subject_name} • ${slot.class_name}${slot.section_name ? ` ${slot.section_name}` : ""}`}
                      startTime={slot.start_time}
                      endTime={slot.end_time}
                      teacherName={slot.activeOverride?.substitute_teacher_name ?? slot.teacher_name}
                      roomCode={slot.room_code}
                      isSubstitute={Boolean(slot.activeOverride)}
                    />
                  ))}
                </View>
              )}
            </View>
          ) : null}

          {/* Recent Activity */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Recent Activity")} />
            {activityRows.length === 0 ? (
              <EmptyState title={t("No recent activity")} />
            ) : (
              <SurfaceGroup>
                {activityRows.map((item, idx, arr) => (
                  <ListRow
                    key={item.id}
                    title={item.summary || item.action}
                    subtitle={[item.actorName, item.branchName, item.createdAt?.slice(0, 10)]
                      .filter(Boolean)
                      .join(" · ")}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          {/* Announcements */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Announcements")}
              actionLabel={caps.canViewCalendar ? t("Academic Calendar") : undefined}
              onActionPress={
                caps.canViewCalendar ? () => router.push("/(leadership)/calendar" as never) : undefined
              }
            />
            {!adminQ.data || adminQ.data.announcements.length === 0 ? (
              <EmptyState title="No school announcements" />
            ) : (
              <SurfaceGroup>
                {adminQ.data.announcements.map((ann, idx, arr) => (
                  <ListRow
                    key={ann.id}
                    title={ann.title}
                    subtitle={ann.summary ?? undefined}
                    leading={<Calendar size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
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
