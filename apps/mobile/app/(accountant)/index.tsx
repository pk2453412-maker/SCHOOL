import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  PlusCircle,
  ReceiptIndianRupee,
  Search,
  Wallet,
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
  formatMinorMoney,
  useAccountantDashboard,
  useAccountantOutstanding,
} from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function AccountantHomeScreen() {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { t, language } = useAccountantLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const caps = useMobileCapabilities();

  const canViewDash = caps.canViewFinanceDashboard || caps.canCollectFees || caps.canManageExpenses;
  const dashQ = useAccountantDashboard(canViewDash);
  const outQ = useAccountantOutstanding(canViewDash);

  const headerActions = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("Search Student")}
        onPress={() => router.push("/(accountant)/fees" as never)}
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

  if (!canViewDash) {
    return (
      <AppScreen header={<AppHeader title={t("Accounts Desk")} rightAction={headerActions} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const d = dashQ.data;
  const currency = d?.currency ?? bootstrap?.school.currency ?? "INR";
  const fmt = (val?: string | null) => formatMinorMoney(val, currency, language);
  const overdueItems = (outQ.data?.items ?? []).filter((i) => i.daysOverdue > 0).slice(0, 6);
  const pct = Math.min(100, Math.max(0, Number(d?.collectionPercentage ?? 0)));

  const quickActions = [
    {
      label: t("Collect Fees"),
      Icon: ReceiptIndianRupee,
      route: "/(leadership)/finance/collect" as const,
      visible: caps.canCollectFees || canViewDash,
    },
    {
      label: t("Add Expense"),
      Icon: PlusCircle,
      route: "/(accountant)/add-expense" as const,
      visible: caps.canManageExpenses || canViewDash,
    },
    {
      label: t("Accounts"),
      Icon: BookOpen,
      route: "/(accountant)/accounts" as const,
      visible: true,
    },
    {
      label: t("Reconciliation"),
      Icon: Wallet,
      route: "/(accountant)/reconciliation" as const,
      visible: true,
    },
    {
      label: t("Reports"),
      Icon: BarChart3,
      route: "/(accountant)/reports" as const,
      visible: true,
    },
    {
      label: t("Payroll"),
      Icon: Briefcase,
      route: "/(leadership)/payroll" as const,
      visible: true,
    },
  ].filter((q) => q.visible);

  return (
    <AppScreen
      refreshing={dashQ.isRefetching || outQ.isRefetching}
      onRefresh={() => {
        void dashQ.refetch();
        void outQ.refetch();
      }}
      header={
        <AppHeader
          title={bootstrap?.user.fullName ?? t("Accounts Desk")}
          subtitle={[
            bootstrap?.school.shortName || bootstrap?.school.name,
            bootstrap?.branch.currentBranch?.name,
            bootstrap?.academicSession.currentSession?.name,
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

      {dashQ.isLoading && !d ? (
        <DashboardSkeleton />
      ) : dashQ.isError ? (
        <ApiQueryErrorState
          error={dashQ.error}
          onRetry={() => void dashQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : d ? (
        <View style={{ gap: spacing.lg }}>
          {/* Primary financial KPI tiles */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Collected Today")}
                value={fmt(d.feesCollectedTodayMinor)}
                tone="success"
                onPress={() => router.push("/(accountant)/fees" as never)}
              />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("This Month")}
                value={fmt(d.feesCollectedThisMonthMinor)}
                tone="accent"
                onPress={() => router.push("/(accountant)/reports" as never)}
              />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Outstanding Fees")}
                value={fmt(d.totalOutstandingMinor)}
                tone="warning"
                onPress={() => router.push("/(accountant)/fees" as never)}
              />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Overdue Fees")}
                value={fmt(d.totalOverdueMinor)}
                tone={Number(d.totalOverdueMinor ?? 0) > 0 ? "error" : "success"}
                onPress={() => router.push("/(accountant)/fees" as never)}
              />
            </View>
          </View>

          {/* Authoritative collection rate indicator */}
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <AppText variant="body" style={{ fontWeight: "600" }}>{t("Collection Rate")}</AppText>
              <AppText variant="body" tone="accent" style={{ fontWeight: "600" }}>
                {pct.toFixed(1)}%
              </AppText>
            </View>
            <View
              style={{
                height: 8,
                borderRadius: 999,
                backgroundColor: colors.surfaceMuted,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  height: "100%",
                  width: `${pct}%`,
                  backgroundColor: colors.accent,
                  borderRadius: 999,
                }}
              />
            </View>
          </SurfaceGroup>

          {/* Quick Actions (3x2 grid) */}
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

          {/* Overdue Invoices requiring attention */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Overdue Invoices")}
              actionLabel={t("All")}
              onActionPress={() => router.push("/(accountant)/fees" as never)}
            />
            {overdueItems.length === 0 ? (
              <EmptyState title={t("No overdue invoices")} />
            ) : (
              <SurfaceGroup>
                {overdueItems.map((item, idx) => (
                  <ListRow
                    key={item.invoiceId}
                    title={item.studentName}
                    subtitle={`${item.invoiceNumber} · ${item.admissionNumber}`}
                    trailing={
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        <AppText variant="body" style={{ fontWeight: "600" }}>{fmt(item.outstandingMinor)}</AppText>
                        <StatusIndicator
                          label={`${item.daysOverdue}d`}
                          tone="error"
                          showIcon={false}
                        />
                      </View>
                    }
                    showChevron
                    showDivider={idx < overdueItems.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(leadership)/finance/ledger/[studentId]",
                        params: { studentId: item.studentId },
                      } as never)
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      ) : null}
    </AppScreen>
  );
}
