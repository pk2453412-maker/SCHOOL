import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  Briefcase,
  CalendarClock,
  CheckSquare,
  FileWarning,
  Search,
  UserPlus,
  Users,
} from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  NetworkStatusBanner,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import {
  getIsoCalendarDateInTimeZone,
  useHrAttendanceDashboard,
  useHrReports,
} from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function HrHomeScreen() {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { t } = useHrLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);

  const todayIso = getIsoCalendarDateInTimeZone(new Date(), bootstrap?.school.timezone);
  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const canViewHr =
    perms.has("hr.reports.view") ||
    perms.has("hr.view") ||
    perms.has("employees.view") ||
    perms.has("school.employees.view") ||
    (bootstrap?.workspaces.roleKeys ?? []).some((k) => k.toUpperCase().startsWith("HR"));

  const reportsQ = useHrReports(canViewHr);
  const attQ = useHrAttendanceDashboard(todayIso, canViewHr);

  const headerActions = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("Find Employee")}
        onPress={() => router.push("/(hr)/employees" as never)}
        style={{
          minWidth: touchTargets.iconButtonSize,
          minHeight: touchTargets.iconButtonSize,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Search size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("Notifications")}
        onPress={() => router.push("/(shared)/notifications" as never)}
        style={{
          minWidth: touchTargets.iconButtonSize,
          minHeight: touchTargets.iconButtonSize,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Bell size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
      </Pressable>
    </View>
  );

  if (!canViewHr) {
    return (
      <AppScreen header={<AppHeader title={t("HR Desk")} rightAction={headerActions} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const r = reportsQ.data;
  const att = attQ.data;
  const totalStaff =
    r?.capacity?.activeEmployees ??
    (r?.byStatus ?? []).reduce((sum, row) => sum + Number(row.count ?? 0), 0);
  const presentCount = att?.staffAttendance?.presentCount ?? 0;
  const leaveCount = att?.staffAttendance?.leaveCount ?? 0;
  const pendingApprovals = (att?.pendingLeaves ?? 0) + (att?.pendingCorrections ?? 0);
  const maxDeptCount = Math.max(
    1,
    ...(r?.byDepartment ?? []).map((d) => Number(d.count ?? 0)),
  );

  const quickActions = [
    { label: t("Add Employee"), Icon: UserPlus, route: "/(hr)/add-employee" as const },
    { label: t("Attendance"), Icon: CalendarClock, route: "/(hr)/attendance" as const },
    { label: t("Leave"), Icon: CheckSquare, route: "/(hr)/leave" as const },
    { label: t("Payroll"), Icon: Briefcase, route: "/(leadership)/payroll" as const },
    { label: t("Onboarding"), Icon: Users, route: "/(leadership)/hr-onboarding" as const },
    { label: t("Recruitment"), Icon: FileWarning, route: "/(leadership)/hr-recruitment" as const },
  ];

  return (
    <AppScreen
      refreshing={reportsQ.isRefetching || attQ.isRefetching}
      onRefresh={() => {
        void reportsQ.refetch();
        void attQ.refetch();
      }}
      header={
        <AppHeader
          title={bootstrap?.user.fullName ?? t("HR Desk")}
          subtitle={[
            bootstrap?.school.shortName || bootstrap?.school.name,
            bootstrap?.branch.currentBranch?.name,
            todayIso,
          ]
            .filter(Boolean)
            .join(" · ")}
          rightAction={headerActions}
        />
      }
    >
      <NetworkStatusBanner />

      {bootstrap && activeRole ? (
        <WorkspaceSwitcher
          bootstrap={bootstrap}
          activeRole={activeRole}
          onSelectRole={(nextRole) => {
            setActiveRole(nextRole);
            router.replace(homeRouteForRole(nextRole, bootstrap) as never);
          }}
        />
      ) : null}

      {reportsQ.isLoading && !r ? (
        <DashboardSkeleton />
      ) : reportsQ.isError ? (
        <ApiQueryErrorState
          error={reportsQ.error}
          onRetry={() => void reportsQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {/* Primary HR Operations KPI grid */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Total Staff")}
                value={totalStaff}
                tone="accent"
                onPress={() => router.push("/(hr)/employees" as never)}
              />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Present Today")}
                value={presentCount}
                tone="success"
                onPress={() => router.push("/(hr)/attendance" as never)}
              />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("On Leave")}
                value={leaveCount}
                tone="warning"
                onPress={() => router.push("/(hr)/leave" as never)}
              />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Pending Approvals")}
                value={pendingApprovals}
                tone={pendingApprovals > 0 ? "error" : "success"}
                onPress={() => router.push("/(hr)/approvals" as never)}
              />
            </View>
          </View>

          {/* Compact HR Quick Actions (3x2) */}
          <SurfaceGroup>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {quickActions.map((qa) => {
                const IconComp = qa.Icon;
                return (
                  <Pressable
                    key={qa.route}
                    accessibilityRole="button"
                    accessibilityLabel={qa.label}
                    onPress={() => router.push(qa.route as never)}
                    style={{
                      width: "33.33%",
                      minHeight: Math.max(68, touchTargets.controlHeight + 16),
                      alignItems: "center",
                      justifyContent: "center",
                      paddingVertical: spacing.sm,
                      paddingHorizontal: 4,
                      gap: 6,
                    }}
                  >
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: radius.md,
                        backgroundColor: colors.accentSoft,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <IconComp size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                    </View>
                    <AppText variant="micro" numberOfLines={2} style={{ textAlign: "center" }}>
                      {qa.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </SurfaceGroup>

          {/* Actionable HR items */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("HR Operations")} />
            <SurfaceGroup>
              <ListRow
                title={t("Pending Docs")}
                subtitle={t("Documents & ID Cards")}
                trailing={
                  <StatusIndicator
                    label={String(r?.pendingDocumentVerifications ?? 0)}
                    tone={(r?.pendingDocumentVerifications ?? 0) > 0 ? "warning" : "success"}
                    showIcon={false}
                  />
                }
                showChevron
                onPress={() => router.push("/(hr)/documents" as never)}
              />
              <ListRow
                title={t("Active Onboarding")}
                subtitle={t("Onboarding")}
                trailing={
                  <StatusIndicator
                    label={String(r?.pendingOnboardings ?? 0)}
                    tone={(r?.pendingOnboardings ?? 0) > 0 ? "info" : "success"}
                    showIcon={false}
                  />
                }
                showChevron
                onPress={() => router.push("/(leadership)/hr-onboarding" as never)}
              />
              <ListRow
                title={t("Expiring Contracts")}
                subtitle={t("Within 60 days")}
                trailing={
                  <StatusIndicator
                    label={String(r?.expiringContracts?.length ?? 0)}
                    tone={(r?.expiringContracts?.length ?? 0) > 0 ? "error" : "success"}
                    showIcon={false}
                  />
                }
                showDivider={false}
                showChevron
                onPress={() => router.push("/(hr)/reports" as never)}
              />
            </SurfaceGroup>
          </View>

          {/* Department distribution */}
          {(r?.byDepartment ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Department Strength")}
                actionLabel={t("Reports")}
                onActionPress={() => router.push("/(hr)/reports" as never)}
              />
              <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
                {(r?.byDepartment ?? []).slice(0, 6).map((dept) => {
                  const pct = Math.max(4, Math.round((Number(dept.count) / maxDeptCount) * 100));
                  return (
                    <View key={dept.label} style={{ gap: 4 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                        <AppText variant="micro" numberOfLines={1} style={{ flex: 1 }}>
                          {dept.label}
                        </AppText>
                        <AppText variant="micro" tabular style={{ fontWeight: "600" }}>
                          {dept.count}
                        </AppText>
                      </View>
                      <View
                        style={{
                          height: 6,
                          borderRadius: 999,
                          backgroundColor: colors.surfaceMuted,
                          overflow: "hidden",
                        }}
                      >
                        <View
                          style={{
                            height: "100%",
                            width: `${pct}%`,
                            borderRadius: 999,
                            backgroundColor: colors.accent,
                          }}
                        />
                      </View>
                    </View>
                  );
                })}
              </SurfaceGroup>
            </View>
          ) : (
            <EmptyState title={t("No workforce records found")} />
          )}
        </View>
      )}
    </AppScreen>
  );
}
