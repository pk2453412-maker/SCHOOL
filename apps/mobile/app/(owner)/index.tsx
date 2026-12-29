import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { storageSize } from "@arclivo/portal-core";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  Eye,
  EyeOff,
  Megaphone,
  ReceiptIndianRupee,
  UserPlus,
  Wallet,
} from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DashboardSkeleton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  NetworkStatusBanner,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  formatOwnerMoney,
  readOwnerWidgetMetric,
  useOwnerActivity,
  useOwnerAdminDashboard,
  useOwnerBillingOverview,
  useOwnerBranches,
  useOwnerFinanceDashboard,
  useOwnerHrReports,
  useOwnerUiStore,
} from "@/features/owner/owner-api";
import { useOwnerLocale } from "@/features/owner/owner-locale";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function OwnerExecutiveHomeScreen() {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { t, language } = useOwnerLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const caps = useMobileCapabilities();

  const hideFinancials = useOwnerUiStore((s) => s.hideFinancials);
  const toggleHideFinancials = useOwnerUiStore((s) => s.toggleHideFinancials);
  const period = useOwnerUiStore((s) => s.reportingPeriod);
  const setPeriod = useOwnerUiStore((s) => s.setReportingPeriod);

  const canFinance = caps.canViewFinanceDashboard || caps.canCollectFees;
  const adminQ = useOwnerAdminDashboard(true);
  const canViewBilling = bootstrap?.capabilities.permissions.includes("school.billing.view") ?? false;
  const billing = useOwnerBillingOverview(canViewBilling);
  const storage = canViewBilling ? billing.data?.storage : undefined;
  const finQ = useOwnerFinanceDashboard(canFinance);
  const branchQ = useOwnerBranches(true);
  const hrQ = useOwnerHrReports(true);
  const actQ = useOwnerActivity(true);

  const currency = finQ.data?.currency ?? adminQ.data?.financeSummary?.currency ?? bootstrap?.school.currency ?? "INR";
  const fmt = (minor?: string | number | bigint | null) =>
    formatOwnerMoney(minor, currency, language, hideFinancials);

  const widgets = adminQ.data?.dashboard?.widgets;
  const studentsVal = readOwnerWidgetMetric(widgets, "students.active_total");
  const staffVal =
    readOwnerWidgetMetric(widgets, "hr.teacher_count") ??
    readOwnerWidgetMetric(widgets, "school.user_memberships");
  const admissionsVal = readOwnerWidgetMetric(widgets, "admissions.application_count");
  const stuAtt = adminQ.data?.attendanceSummary?.studentAttendance;
  const attDisplay =
    typeof stuAtt?.percentage?.value === "number"
      ? `${Math.round(stuAtt.percentage.value)}%`
      : stuAtt?.totalRecords
        ? `${stuAtt.presentCount ?? 0}/${stuAtt.totalRecords}`
        : readOwnerWidgetMetric(widgets, "attendance.student_today") ?? "—";

  const finCollected =
    period === "TODAY"
      ? finQ.data?.feesCollectedTodayMinor
      : period === "THIS_SESSION"
        ? finQ.data?.schoolIncomeMinor ??
          finQ.data?.feesCollectedThisMonthMinor ??
          adminQ.data?.financeSummary?.feesCollectedThisMonthMinor
        : finQ.data?.feesCollectedThisMonthMinor ?? adminQ.data?.financeSummary?.feesCollectedThisMonthMinor;
  const finCollectedLabel =
    period === "TODAY"
      ? t("Collected Today")
      : period === "THIS_SESSION"
        ? t("Total Income")
        : t("Collected This Month");
  const finOutstanding =
    finQ.data?.totalOutstandingMinor ?? adminQ.data?.financeSummary?.totalOutstandingMinor;
  const finOverdue = finQ.data?.totalOverdueMinor ?? null;
  const pendingApprovals = adminQ.data?.pendingApprovalsCount ?? 0;
  const expiringContracts = hrQ.data?.expiringContracts?.length ?? 0;
  const branches = branchQ.data?.branches ?? [];
  const activityRows = (actQ.data?.items ?? actQ.data?.events ?? []).slice(0, 4);

  const quickActions = [
    { label: t("Finance"), Icon: Wallet, route: "/(owner)/finance" as const, show: canFinance },
    { label: t("Branches"), Icon: Building2, route: "/(owner)/branches" as const, show: true },
    { label: t("Approvals"), Icon: CheckSquare, route: "/(admin)/approvals" as const, show: caps.canViewApprovals },
    { label: t("Reports"), Icon: BarChart3, route: "/(owner)/reports" as const, show: true },
    { label: t("Admissions"), Icon: UserPlus, route: "/(leadership)/admissions" as const, show: caps.canViewAdmissions },
    { label: t("Announcements"), Icon: Megaphone, route: "/(leadership)/notices" as const, show: caps.canViewNotices },
  ].filter((q) => q.show);

  const headerActions = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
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
        <Bell size={19} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
      </Pressable>
    </View>
  );

  return (
    <AppScreen
      refreshing={adminQ.isRefetching || finQ.isRefetching || branchQ.isRefetching}
      onRefresh={() => {
        void adminQ.refetch();
        if (canViewBilling) void billing.refetch();
        void finQ.refetch();
        void branchQ.refetch();
        void hrQ.refetch();
        void actQ.refetch();
      }}
      header={
        <AppHeader
          title={bootstrap?.school.shortName || bootstrap?.school.name || t("School Owner")}
          subtitle={[
            t("Executive Overview"),
            bootstrap?.branch.currentBranch?.name ?? t("All Branches"),
            bootstrap?.academicSession.currentSession?.name,
          ]
            .filter(Boolean)
            .join(" · ")}
          rightAction={headerActions}
        />
      }
    >
      <NetworkStatusBanner />

      <LeadershipContextBar />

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

      <View style={{ gap: spacing.lg }}>
        {/* Reporting Period Selector */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          <FilterChip label={t("Today")} selected={period === "TODAY"} onPress={() => setPeriod("TODAY")} />
          <FilterChip label={t("This Month")} selected={period === "THIS_MONTH"} onPress={() => setPeriod("THIS_MONTH")} />
          <FilterChip label={t("Academic Session")} selected={period === "THIS_SESSION"} onPress={() => setPeriod("THIS_SESSION")} />
        </View>

        {/* Financial Overview */}
        {canFinance ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Financial Overview")}
              actionLabel={t("Finance")}
              onActionPress={() => router.push("/(owner)/finance" as never)}
            />
            {finQ.isError && adminQ.isError ? (
              <ApiQueryErrorState error={finQ.error} onRetry={() => void finQ.refetch()} />
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile
                    label={finCollectedLabel}
                    value={finQ.isLoading && !finCollected ? "—" : fmt(finCollected)}
                    tone="success"
                    onPress={() => router.push("/(owner)/finance" as never)}
                  />
                </View>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile
                    label={t("Total Outstanding")}
                    value={finQ.isLoading && !finOutstanding ? "—" : fmt(finOutstanding)}
                    tone="warning"
                    onPress={() => router.push("/(owner)/finance" as never)}
                  />
                </View>
                {finOverdue !== null ? (
                  <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                    <MetricTile
                      label={t("Overdue Fees")}
                      value={fmt(finOverdue)}
                      tone={Number(finOverdue) > 0 ? "error" : "success"}
                      onPress={() => router.push("/(owner)/finance" as never)}
                    />
                  </View>
                ) : null}
                {typeof finQ.data?.collectionPercentage === "number" ? (
                  <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                    <MetricTile
                      label={t("Collection Rate")}
                      value={hideFinancials ? "••%" : `${Math.min(100, Math.max(0, finQ.data.collectionPercentage)).toFixed(1)}%`}
                      tone="accent"
                    />
                  </View>
                ) : null}
              </View>
            )}
          </View>
        ) : null}

        {/* School at a Glance */}
        {adminQ.isLoading && !adminQ.data ? (
          <DashboardSkeleton />
        ) : adminQ.isError ? (
          <ApiQueryErrorState
            error={adminQ.error}
            onRetry={() => void adminQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("School at a Glance")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Students")} value={studentsVal ?? "—"} onPress={() => router.push("/(admin)/people" as never)} />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Staff")} value={staffVal ?? "—"} tone="accent" onPress={() => router.push("/(admin)/people" as never)} />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Student Attendance")} value={attDisplay} tone="success" onPress={() => router.push("/(leadership)/attendance" as never)} />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Admissions")} value={admissionsVal ?? "—"} onPress={() => router.push("/(leadership)/admissions" as never)} />
              </View>
            </View>
          </View>
        )}

        {storage && (
          <SurfaceGroup>
            <ListRow
              title={t("School storage")}
              subtitle={storage.warning ? t(storage.warning) : storageSize(storage.remainingBytes) + " " + t("available")}
              trailing={<StatusIndicator
                label={storage.percent === null ? storageSize(storage.usedBytes) : storage.percent + "%"}
                tone={storage.warning ? "warning" : "success"} showIcon={false} />}
              onPress={() => router.push("/(owner)/subscription" as never)}
              showChevron showDivider={false}
            />
          </SurfaceGroup>
        )}
        {/* Action Required */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeader
            title={t("Action Required")}
            actionLabel={t("Smart Alerts")}
            onActionPress={() => router.push("/(owner)/alerts" as never)}
          />
          <SurfaceGroup>
            <ListRow
              leading={<CheckSquare size={17} color={pendingApprovals > 0 ? colors.warning : colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
              title={t("Pending Approvals")}
              trailing={<StatusIndicator label={String(pendingApprovals)} tone={pendingApprovals > 0 ? "warning" : "success"} showIcon={false} />}
              showChevron
              onPress={() => router.push("/(admin)/approvals" as never)}
            />
            <ListRow
              leading={<AlertTriangle size={17} color={expiringContracts > 0 ? colors.error : colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
              title={t("Smart Alerts")}
              subtitle={`${expiringContracts} contracts · ${hrQ.data?.pendingDocumentVerifications ?? 0} docs`}
              trailing={<ReceiptIndianRupee size={16} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(owner)/alerts" as never)}
            />
          </SurfaceGroup>
        </View>

        {/* Quick Actions */}
        {quickActions.length > 0 ? (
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
        ) : null}

        {/* Branches Preview */}
        {branches.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Branch Performance")}
              actionLabel={t("Branches")}
              onActionPress={() => router.push("/(owner)/branches" as never)}
            />
            <SurfaceGroup>
              {branches.slice(0, 3).map((b, idx, arr) => (
                <ListRow
                  key={b.id}
                  leading={<Building2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  title={b.name}
                  subtitle={[b.code, b.city].filter(Boolean).join(" · ") || undefined}
                  trailing={
                    <StatusIndicator
                      label={b.isActive === false || b.is_active === false ? t("Inactive") : t("Active")}
                      tone={b.isActive === false || b.is_active === false ? "neutral" : "success"}
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => router.push("/(owner)/branches" as never)}
                />
              ))}
            </SurfaceGroup>
          </View>
        ) : null}

        {/* Recent Activity */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeader
            title={t("Recent Activity")}
            actionLabel={t("All")}
            onActionPress={() => router.push("/(owner)/activity" as never)}
          />
          {activityRows.length === 0 ? (
            <EmptyState title={t("No recent activity")} />
          ) : (
            <SurfaceGroup>
              {activityRows.map((item, idx, arr) => (
                <ListRow
                  key={item.id}
                  title={item.summary || item.description || item.action}
                  subtitle={[item.actorName, item.branchName, item.createdAt?.slice(0, 10)].filter(Boolean).join(" · ")}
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
