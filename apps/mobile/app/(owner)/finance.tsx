import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Eye, EyeOff } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  formatOwnerMoney,
  useOwnerFinanceDashboard,
  useOwnerFinanceReports,
  useOwnerOutstanding,
  useOwnerUiStore,
} from "@/features/owner/owner-api";
import { useOwnerLocale } from "@/features/owner/owner-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

type UnknownRecord = Record<string, unknown>;

function readMinor(record: UnknownRecord | undefined, keys: string[]): string | null {
  if (!record) return null;
  for (const k of keys) {
    const v = record[k];
    if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return v;
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  return null;
}

export default function OwnerFinanceScreen() {
  const router = useRouter();
  const { colors, spacing, touchTargets } = useAppTheme();
  const { t, language } = useOwnerLocale();
  const caps = useMobileCapabilities();
  const fallbackCurrency = useAuthStore((s) => s.bootstrap?.school.currency ?? "INR");
  const hideFinancials = useOwnerUiStore((s) => s.hideFinancials);
  const toggleHideFinancials = useOwnerUiStore((s) => s.toggleHideFinancials);

  const [tab, setTab] = useState<"OVERVIEW" | "OVERDUE" | "STATEMENTS">("OVERVIEW");
  const canView = caps.canViewFinanceDashboard || caps.canCollectFees;

  const dashQ = useOwnerFinanceDashboard(canView);
  const repQ = useOwnerFinanceReports(canView && tab === "STATEMENTS");
  const outQ = useOwnerOutstanding(canView && tab === "OVERDUE");

  const currency = dashQ.data?.currency ?? outQ.data?.currency ?? fallbackCurrency;
  const fmt = (val?: string | number | bigint | null) =>
    formatOwnerMoney(val, currency, language, hideFinancials);

  const privacyBtn = (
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
  );

  if (!canView) {
    return (
      <AppScreen header={<AppHeader title={t("Finance")} rightAction={privacyBtn} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const statements = (repQ.data?.statements ?? {}) as UnknownRecord;
  const cashAndBank = (repQ.data?.cashAndBank ?? {}) as UnknownRecord;
  const totals = (statements.totals ?? statements) as UnknownRecord;
  const incomeMinor =
    readMinor(totals, ["totalIncomeMinor", "incomeMinor", "totalIncome"]) ??
    dashQ.data?.schoolIncomeMinor ??
    null;
  const expenseMinor =
    readMinor(totals, ["totalExpenseMinor", "expenseMinor", "totalExpense"]) ??
    dashQ.data?.schoolExpensesMinor ??
    null;
  const netMinor =
    readMinor(totals, ["netProfitMinor", "netSurplusMinor", "netMinor"]) ??
    dashQ.data?.netSurplusOrDeficitMinor ??
    null;
  const cashMinor =
    readMinor(cashAndBank, ["cashBalanceMinor", "cashMinor", "closingCashMinor"]) ??
    dashQ.data?.cashBalanceMinor ??
    null;
  const bankMinor =
    readMinor(cashAndBank, ["bankBalanceMinor", "bankMinor", "closingBankMinor"]) ??
    dashQ.data?.bankBalanceMinor ??
    null;
  const overdueItems = (outQ.data?.items ?? []).filter((i) => i.daysOverdue > 0);

  return (
    <AppScreen
      refreshing={dashQ.isRefetching || repQ.isRefetching || outQ.isRefetching}
      onRefresh={() => {
        void dashQ.refetch();
        if (tab === "STATEMENTS") void repQ.refetch();
        if (tab === "OVERDUE") void outQ.refetch();
      }}
      header={<AppHeader title={t("Finance")} subtitle={t("Financial Overview")} rightAction={privacyBtn} />}
    >
      <View style={{ gap: spacing.md }}>
        <SegmentedControl
          options={[
            { value: "OVERVIEW", label: t("Overview") },
            { value: "OVERDUE", label: t("Overdue") },
            { value: "STATEMENTS", label: t("Statements") },
          ]}
          value={tab}
          onChange={(v) => setTab(v as "OVERVIEW" | "OVERDUE" | "STATEMENTS")}
        />

        {tab === "OVERVIEW" ? (
          dashQ.isLoading && !dashQ.data ? (
            <DirectorySkeleton rows={4} />
          ) : dashQ.isError ? (
            <ApiQueryErrorState error={dashQ.error} onRetry={() => void dashQ.refetch()} />
          ) : (
            <View style={{ gap: spacing.lg }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Collected Today")} value={fmt(dashQ.data?.feesCollectedTodayMinor)} tone="success" />
                </View>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Collected This Month")} value={fmt(dashQ.data?.feesCollectedThisMonthMinor)} tone="accent" />
                </View>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Total Outstanding")} value={fmt(dashQ.data?.totalOutstandingMinor)} tone="warning" />
                </View>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Overdue Fees")} value={fmt(dashQ.data?.totalOverdueMinor)} tone={Number(dashQ.data?.totalOverdueMinor ?? 0) > 0 ? "error" : "success"} />
                </View>
              </View>

              <SurfaceGroup>
                {caps.canCollectFees ? (
                  <ListRow
                    title={t("Collect Fee")}
                    showChevron
                    onPress={() => router.push("/(leadership)/finance/collect" as never)}
                  />
                ) : null}
                {caps.canManageExpenses ? (
                  <ListRow
                    title={t("Expense Approvals")}
                    showChevron
                    onPress={() => router.push("/(leadership)/finance/expenses" as never)}
                  />
                ) : null}
                <ListRow
                  title={t("Financial Reports")}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(leadership)/finance/reports" as never)}
                />
              </SurfaceGroup>
            </View>
          )
        ) : null}

        {tab === "OVERDUE" ? (
          outQ.isLoading ? (
            <DirectorySkeleton rows={4} />
          ) : outQ.isError ? (
            <ApiQueryErrorState error={outQ.error} onRetry={() => void outQ.refetch()} />
          ) : overdueItems.length === 0 ? (
            <EmptyState title={t("No overdue invoices")} />
          ) : (
            <SurfaceGroup>
              {overdueItems.map((item, idx, arr) => (
                <ListRow
                  key={item.invoiceId}
                  title={item.studentName}
                  subtitle={`${item.invoiceNumber} · ${item.admissionNumber}`}
                  trailing={
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <AppText variant="body" style={{ fontWeight: "600" }}>
                        {fmt(item.outstandingMinor)}
                      </AppText>
                      <StatusIndicator label={`${item.daysOverdue}d`} tone="error" showIcon={false} />
                    </View>
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() =>
                    router.push({
                      pathname: "/(leadership)/finance/ledger/[studentId]",
                      params: { studentId: item.studentId },
                    } as never)
                  }
                />
              ))}
            </SurfaceGroup>
          )
        ) : null}

        {tab === "STATEMENTS" ? (
          repQ.isLoading ? (
            <DirectorySkeleton rows={4} />
          ) : repQ.isError ? (
            <ApiQueryErrorState error={repQ.error} onRetry={() => void repQ.refetch()} />
          ) : (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Statements")} />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Total Income")} value={fmt(incomeMinor)} tone="success" />
                </View>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Total Expenses")} value={fmt(expenseMinor)} tone="warning" />
                </View>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Net Position")} value={fmt(netMinor)} tone="accent" />
                </View>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Cash Balance")} value={fmt(cashMinor)} />
                </View>
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile label={t("Bank Balance")} value={fmt(bankMinor)} />
                </View>
              </View>
            </View>
          )
        ) : null}
      </View>
    </AppScreen>
  );
}
