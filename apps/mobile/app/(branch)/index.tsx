import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  Bell,
  CalendarCheck,
  CheckSquare,
  CreditCard,
  Eye,
  EyeOff,
  Megaphone,
  Receipt,
  UserPlus,
} from "lucide-react-native";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { QuickActionGrid, TimetableCard } from "@/components/cards/domain-cards";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import { SchoolBranding, WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  Avatar,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  MetricTile,
  NetworkStatusBanner,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  formatBranchMoney,
  readAdminWidgetMetric,
  useBranchActivity,
  useBranchAttendanceDashboard,
  useBranchDailyTimetable,
  useBranchDashboard,
  useBranchFinanceDashboard,
  useBranchHrReports,
  useBranchScope,
  useBranchUiStore,
} from "@/features/branch/branch-api";
import { useBranchLocale } from "@/features/branch/branch-locale";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function BranchAdminHomeScreen() {
  const router = useRouter();
  const { colors, spacing, touchTargets } = useAppTheme();
  const { t, language } = useBranchLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const caps = useMobileCapabilities();
  const { hasActiveBranch, branchName } = useBranchScope();
  const hideFinancials = useBranchUiStore((s) => s.hideFinancials);
  const toggleHideFinancials = useBranchUiStore((s) => s.toggleHideFinancials);
  const todayIso = new Date().toISOString().slice(0, 10);

  const canFinance = caps.canViewFinanceDashboard || caps.canCollectFees;
  const dashQ = useBranchDashboard(hasActiveBranch);
  const finQ = useBranchFinanceDashboard(hasActiveBranch && canFinance);
  const attQ = useBranchAttendanceDashboard(todayIso, hasActiveBranch && caps.canViewAttendance);
  const ttQ = useBranchDailyTimetable(todayIso, hasActiveBranch && caps.canViewTimetable);
  const hrQ = useBranchHrReports(hasActiveBranch && caps.canViewEmployees);
  const actQ = useBranchActivity(hasActiveBranch);

  if (!bootstrap) return null;

  // Scenario C — No active branch assignment
  if (!hasActiveBranch) {
    return (
      <AppScreen
        header={
          <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
            <SchoolBranding
              schoolName={bootstrap.school.name}
              schoolCode={t("Branch Admin")}
              logoUrl={bootstrap.school.logoUrl}
            />
          </View>
        }
      >
        <View style={{ gap: spacing.lg }}>
          <EmptyState
            title={t("No active branch assigned")}
            description={t(
              "Contact your school administrator to assign an active branch before accessing branch records.",
            )}
          />
          <View style={{ gap: spacing.sm }}>
            {bootstrap.workspaces.availableRoles.length > 1 ? (
              <AppButton
                label={t("Switch Workspace")}
                onPress={() => router.push("/(workspace)/select" as never)}
              />
            ) : null}
            <AppButton
              label={t("Support")}
              variant="outline"
              onPress={() => router.push("/(shared)/requests" as never)}
            />
            <AppButton
              label={t("Sign out")}
              variant="danger"
              onPress={async () => {
                await performSecureLogout();
                router.replace(getFallbackRouteForUnauthenticated());
              }}
            />
          </View>
        </View>
      </AppScreen>
    );
  }

  const widgets = dashQ.data?.dashboard?.widgets;
  const studentsVal = readAdminWidgetMetric(widgets, "students.active_total");
  const staffVal =
    readAdminWidgetMetric(widgets, "hr.teacher_count") ??
    readAdminWidgetMetric(widgets, "school.user_memberships");
  const admissionsVal = readAdminWidgetMetric(widgets, "admissions.application_count");
  const stuAtt = attQ.data?.studentAttendance ?? dashQ.data?.attendanceSummary?.studentAttendance;
  const staffAtt = attQ.data?.staffAttendance ?? dashQ.data?.attendanceSummary?.staffAttendance;
  const currency = finQ.data?.currency ?? dashQ.data?.financeSummary?.currency ?? bootstrap.school.currency ?? "INR";
  const fmt = (val?: string | number | bigint | null) =>
    formatBranchMoney(val, currency, language, hideFinancials);

  const pendingApprovals = dashQ.data?.pendingApprovalsCount ?? 0;
  const pendingDocs = hrQ.data?.pendingDocumentVerifications ?? 0;
  const todaySlots = (ttQ.data?.slots ?? []).slice(0, 3);
  const activityRows = (actQ.data?.items ?? []).slice(0, 4);

  const quickActions = [
    ...(caps.canCreateStudents
      ? [{ key: "add-stu", label: t("Add Student"), subtitle: branchName, icon: <UserPlus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, onPress: () => router.push("/(leadership)/students/create" as never) }]
      : []),
    ...(caps.canViewAttendance
      ? [{ key: "att", label: t("Student Attendance"), subtitle: "Daily register", icon: <CalendarCheck size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />, onPress: () => router.push("/(leadership)/attendance" as never) }]
      : []),
    ...(caps.canCollectFees
      ? [{ key: "fee", label: t("Collect Fee"), subtitle: "Payment & receipt", icon: <Receipt size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />, onPress: () => router.push("/(leadership)/finance/collect" as never) }]
      : []),
    ...(caps.canGenerateDocuments
      ? [{ key: "id", label: t("ID Cards & Certificates"), subtitle: "Branch docs", icon: <CreditCard size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, onPress: () => router.push("/(leadership)/documents" as never) }]
      : []),
    ...(caps.canViewNotices
      ? [{ key: "notice", label: t("Announcements"), subtitle: "Branch notice", icon: <Megaphone size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, onPress: () => router.push("/(leadership)/notices" as never) }]
      : []),
    ...(caps.canViewApprovals
      ? [{ key: "approvals", label: t("Approvals"), subtitle: `${pendingApprovals} pending`, icon: <CheckSquare size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />, onPress: () => router.push("/(admin)/approvals" as never) }]
      : []),
  ];

  return (
    <AppScreen
      refreshing={dashQ.isRefetching || finQ.isRefetching || attQ.isRefetching}
      onRefresh={() => {
        void dashQ.refetch();
        if (canFinance) void finQ.refetch();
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
              schoolName={branchName}
              schoolCode={`${bootstrap.school.shortName || bootstrap.school.name} · ${t("Branch Admin")}`}
              logoUrl={bootstrap.school.logoUrl}
            />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {canFinance ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={hideFinancials ? t("Show amounts") : t("Hide amounts")}
                onPress={toggleHideFinancials}
                style={{
                  minWidth: touchTargets.iconButtonSize,
                  minHeight: touchTargets.iconButtonSize,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {hideFinancials ? (
                  <EyeOff size={19} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
                ) : (
                  <Eye size={19} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
                )}
              </Pressable>
            ) : null}
            <IconButton
              accessibilityLabel={t("Notifications")}
              onPress={() => router.push("/(shared)/notifications" as never)}
              icon={<Bell size={19} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
            />
            <Avatar name={bootstrap.user.fullName} size={32} />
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
          onSelectRole={(nextRole) => {
            void clearPrivateMobileQueryCache();
            setActiveRole(nextRole);
            router.replace(homeRouteForRole(nextRole, bootstrap) as never);
          }}
        />
      ) : null}

      <View style={{ gap: spacing.lg }}>
        {/* Today's Branch Overview (independent of finance errors) */}
        {dashQ.isLoading && !dashQ.data ? (
          <DashboardSkeleton />
        ) : dashQ.isError ? (
          <ApiQueryErrorState
            error={dashQ.error}
            onRetry={() => void dashQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Today's Branch Overview")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Students")} value={studentsVal ?? "—"} tone="accent" onPress={() => router.push("/(branch)/people" as never)} />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Employees")} value={staffVal ?? "—"} onPress={() => router.push("/(branch)/people" as never)} />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile
                  label={t("Students Present")}
                  value={stuAtt?.presentCount ?? "—"}
                  hint={typeof stuAtt?.absentCount === "number" ? `${stuAtt.absentCount} absent` : undefined}
                  tone="success"
                  onPress={() => router.push("/(leadership)/attendance" as never)}
                />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile
                  label={t("Staff Present")}
                  value={staffAtt?.presentCount ?? "—"}
                  hint={admissionsVal !== null ? `${admissionsVal} admissions` : undefined}
                  onPress={() => router.push("/(leadership)/attendance" as never)}
                />
              </View>
            </View>
          </View>
        )}

        {/* Branch Financial Overview (isolated error state) */}
        {canFinance ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Financial Overview")}
              actionLabel={t("Finance")}
              onActionPress={() => router.push("/(leadership)/finance" as never)}
            />
            {finQ.isError ? (
              <ApiQueryErrorState error={finQ.error} onRetry={() => void finQ.refetch()} />
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Collected Today")} value={fmt(finQ.data?.feesCollectedTodayMinor)} tone="success" />
                </View>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Collected This Month")} value={fmt(finQ.data?.feesCollectedThisMonthMinor)} tone="accent" />
                </View>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Outstanding Fees")} value={fmt(finQ.data?.totalOutstandingMinor)} tone="warning" />
                </View>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Overdue Fees")} value={fmt(finQ.data?.totalOverdueMinor)} tone="error" />
                </View>
              </View>
            )}
          </View>
        ) : null}

        {/* Action Required */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Action Required")} />
          <SurfaceGroup>
            <ListRow
              leading={<CheckSquare size={17} color={pendingApprovals > 0 ? colors.warning : colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
              title={t("Pending Approvals")}
              trailing={<StatusIndicator label={String(pendingApprovals)} tone={pendingApprovals > 0 ? "warning" : "success"} showIcon={false} />}
              showChevron
              showDivider={caps.canViewEmployees}
              onPress={() => router.push("/(admin)/approvals" as never)}
            />
            {caps.canViewEmployees ? (
              <ListRow
                leading={<AlertTriangle size={17} color={pendingDocs > 0 ? colors.warning : colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                title={t("Pending Documents")}
                trailing={<StatusIndicator label={String(pendingDocs)} tone={pendingDocs > 0 ? "warning" : "success"} showIcon={false} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(hr)/documents" as never)}
              />
            ) : null}
          </SurfaceGroup>
        </View>

        {/* Quick Actions */}
        {quickActions.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Quick Actions")} />
            <QuickActionGrid actions={quickActions.slice(0, 6)} />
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
      </View>
    </AppScreen>
  );
}
