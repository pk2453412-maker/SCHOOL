import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  EmptyState,
  ListRow,
  MetricTile,
  SegmentedControl,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  formatBranchMoney,
  useBranchAttendanceDashboard,
  useBranchFinanceDashboard,
  useBranchHrReports,
  useBranchScope,
  useBranchUiStore,
} from "@/features/branch/branch-api";
import { useBranchLocale } from "@/features/branch/branch-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

export default function BranchReportsScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t, language } = useBranchLocale();
  const { branchName, hasActiveBranch } = useBranchScope();
  const hideFinancials = useBranchUiStore((s) => s.hideFinancials);
  const caps = useMobileCapabilities();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [tab, setTab] = useState<"ATTENDANCE" | "HR" | "FINANCE" | "SAVED">("ATTENDANCE");
  const attQ = useBranchAttendanceDashboard(todayIso, hasActiveBranch && tab === "ATTENDANCE");
  const hrQ = useBranchHrReports(hasActiveBranch && tab === "HR");
  const finQ = useBranchFinanceDashboard(hasActiveBranch && tab === "FINANCE");

  if (!hasActiveBranch) {
    return (
      <AppScreen header={<AppHeader title={t("Reports")} />}>
        <EmptyState title={t("No active branch assigned")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={attQ.isRefetching || hrQ.isRefetching || finQ.isRefetching}
      onRefresh={() => {
        if (tab === "ATTENDANCE") void attQ.refetch();
        if (tab === "HR") void hrQ.refetch();
        if (tab === "FINANCE") void finQ.refetch();
      }}
      header={<AppHeader title={t("Reports")} subtitle={branchName} />}
    >
      <View style={{ gap: spacing.md }}>
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "ATTENDANCE", label: t("Attendance") },
            { value: "HR", label: t("HR & Staff") },
            { value: "FINANCE", label: t("Finance") },
            { value: "SAVED", label: t("Saved Reports") },
          ]}
        />

        {tab === "ATTENDANCE" ? (
          attQ.isLoading ? (
            <DirectorySkeleton rows={4} />
          ) : attQ.isError ? (
            <ApiQueryErrorState error={attQ.error} onRetry={() => void attQ.refetch()} />
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Students Present")} value={attQ.data?.studentAttendance?.presentCount ?? 0} tone="success" />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Students Absent")} value={attQ.data?.studentAttendance?.absentCount ?? 0} tone="error" />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Staff Present")} value={attQ.data?.staffAttendance?.presentCount ?? 0} tone="accent" />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile
                  label={t("Pending Approvals")}
                  value={(attQ.data?.pendingLeaves ?? 0) + (attQ.data?.pendingCorrections ?? 0)}
                  tone="warning"
                />
              </View>
            </View>
          )
        ) : null}

        {tab === "HR" ? (
          hrQ.isLoading ? (
            <DirectorySkeleton rows={4} />
          ) : hrQ.isError ? (
            <ApiQueryErrorState error={hrQ.error} onRetry={() => void hrQ.refetch()} />
          ) : (hrQ.data?.byDepartment ?? []).length === 0 ? (
            <EmptyState title="No department breakdown available" />
          ) : (
            <SurfaceGroup>
              {(hrQ.data?.byDepartment ?? []).map((row, idx, arr) => (
                <ListRow
                  key={row.label}
                  title={row.label}
                  trailing={<AppText variant="bodyMedium" tabular>{row.count}</AppText>}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )
        ) : null}

        {tab === "FINANCE" ? (
          finQ.isLoading ? (
            <DirectorySkeleton rows={4} />
          ) : finQ.isError ? (
            <ApiQueryErrorState error={finQ.error} onRetry={() => void finQ.refetch()} />
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Collected Today")} value={formatBranchMoney(finQ.data?.feesCollectedTodayMinor, finQ.data?.currency ?? "INR", language, hideFinancials)} tone="success" />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Collected This Month")} value={formatBranchMoney(finQ.data?.feesCollectedThisMonthMinor, finQ.data?.currency ?? "INR", language, hideFinancials)} tone="accent" />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Outstanding Fees")} value={formatBranchMoney(finQ.data?.totalOutstandingMinor, finQ.data?.currency ?? "INR", language, hideFinancials)} tone="warning" />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Overdue Fees")} value={formatBranchMoney(finQ.data?.totalOverdueMinor, finQ.data?.currency ?? "INR", language, hideFinancials)} tone="error" />
              </View>
            </View>
          )
        ) : null}

        {tab === "SAVED" ? (
          <SurfaceGroup>
            {caps.canViewReports ? (
              <ListRow title={t("Saved Reports")} showChevron onPress={() => router.push("/(admin)/reports" as never)} />
            ) : null}
            <ListRow title={t("Financial Reports")} showChevron showDivider={false} onPress={() => router.push("/(leadership)/finance/reports" as never)} />
          </SurfaceGroup>
        ) : null}
      </View>
    </AppScreen>
  );
}
