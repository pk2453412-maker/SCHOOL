import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  DirectorySkeleton,
  EmptyState,
  ListRow,
  MetricTile,
  PermissionDeniedState,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

type UnknownRecord = Record<string, unknown>;

function readNumber(record: UnknownRecord | undefined, keys: string[]): number | null {
  if (!record) return null;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  }
  return null;
}

export default function FinanceReportsScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const caps = useMobileCapabilities();
  const allowed = caps.canViewFinanceReports || caps.canViewFinanceDashboard;

  const reportsQ = useQuery({
    queryKey: ["leadership-finance-reports", bootstrap?.school.id, bootstrap?.branch.currentBranch?.id, bootstrap?.academicSession.currentSession?.id],
    queryFn: ({ signal }) => mobileApi.get<UnknownRecord>("/api/v1/school/finance/reports", { signal }),
    enabled: allowed,
  });
  const outstandingQ = useQuery({
    queryKey: ["leadership-finance-reports-outstanding", bootstrap?.school.id],
    queryFn: ({ signal }) =>
      mobileApi.get<{ currency?: string; totalOutstandingMinor?: string; items?: Array<{ invoiceId: string; studentId: string; studentName: string; invoiceNumber: string; outstandingMinor: string }> }>(
        "/api/v1/school/fees/outstanding",
        { signal },
      ),
    enabled: allowed,
  });

  if (!allowed) {
    return (
      <AppScreen header={<ScreenHeader title="Financial reports" showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const data = reportsQ.data;
  const statements = (data?.statements ?? {}) as UnknownRecord;
  const cashAndBank = (data?.cashAndBank ?? {}) as UnknownRecord;
  const aging = (data?.receivablesAging ?? {}) as UnknownRecord;
  const currency = String(statements.currency ?? outstandingQ.data?.currency ?? bootstrap?.school.currency ?? "INR");
  const totals = (statements.totals ?? statements.trialBalance ?? statements) as UnknownRecord;
  const income = readNumber(totals, ["totalIncomeMinor", "incomeMinor", "totalIncome", "income"]);
  const expense = readNumber(totals, ["totalExpenseMinor", "expenseMinor", "totalExpense", "expense"]);
  const net = readNumber(totals, ["netProfitMinor", "netSurplusMinor", "netMinor", "net"]);
  const cash = readNumber(cashAndBank, ["cashBalanceMinor", "cashMinor", "closingCashMinor"]);
  const bank = readNumber(cashAndBank, ["bankBalanceMinor", "bankMinor", "closingBankMinor"]);
  const outstandingMinor = Number(outstandingQ.data?.totalOutstandingMinor ?? readNumber(aging, ["totalOutstandingMinor", "outstandingMinor"]) ?? 0);
  const fmt = (minor: number | null) => (minor === null ? "—" : formatCurrency(minor / 100, currency));

  return (
    <AppScreen
      header={<ScreenHeader title="Financial reports" subtitle={bootstrap?.branch.currentBranch?.name} showBack />}
      refreshing={reportsQ.isRefetching || outstandingQ.isRefetching}
      onRefresh={() => { void reportsQ.refetch(); void outstandingQ.refetch(); }}
    >
      {reportsQ.isLoading ? <DirectorySkeleton rows={4} /> : reportsQ.isError ? (
        <ApiQueryErrorState error={reportsQ.error} onRetry={() => void reportsQ.refetch()} onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile label="Outstanding fees" value={formatCurrency(outstandingMinor / 100, currency)} hint="Receivables" tone="warning" />
            <MetricTile label="Income" value={fmt(income)} hint="Current financial year" tone="success" />
            <MetricTile label="Expenses" value={fmt(expense)} hint="Current financial year" tone="primary" />
            <MetricTile label="Net" value={fmt(net)} hint="Income minus expenses" tone={(net ?? 0) < 0 ? "error" : "accent"} />
            <MetricTile label="Cash" value={fmt(cash)} hint="Cashbook balance" tone="primary" />
            <MetricTile label="Bank" value={fmt(bank)} hint="Bankbook balance" tone="primary" />
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Outstanding fees" />
            {(outstandingQ.data?.items ?? []).length === 0 ? <EmptyState title="No outstanding balances" /> : (
              <SurfaceGroup>
                {(outstandingQ.data?.items ?? []).slice(0, 15).map((item, idx, arr) => (
                  <ListRow
                    key={item.invoiceId}
                    title={item.studentName}
                    subtitle={item.invoiceNumber}
                    trailing={formatCurrency(Number(item.outstandingMinor) / 100, currency)}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push({ pathname: "/(leadership)/finance/ledger/[studentId]", params: { studentId: item.studentId } } as never)}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
          <AppText variant="micro" tone="secondary">
            Figures come from the school accounting service. Export and statutory statements remain on the web ERP.
          </AppText>
        </View>
      )}
    </AppScreen>
  );
}
