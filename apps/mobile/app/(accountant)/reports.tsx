import React from "react";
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
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  formatMinorMoney,
  useAccountantOutstanding,
  useAccountantReports,
  useAccountantTrialBalance,
} from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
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

export default function AccountantReportsScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t, language } = useAccountantLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);

  const reportsQ = useAccountantReports(true);
  const tbQ = useAccountantTrialBalance(true);
  const outQ = useAccountantOutstanding(true);

  const data = reportsQ.data;
  const statements = (data?.statements ?? tbQ.data ?? {}) as UnknownRecord;
  const cashAndBank = (data?.cashAndBank ?? {}) as UnknownRecord;
  const currency = String(
    statements.currency ?? outQ.data?.currency ?? bootstrap?.school.currency ?? "INR",
  );
  const incomeExp = (statements.incomeAndExpenditure ?? {}) as UnknownRecord;
  const trialBalance = (statements.trialBalance ?? {}) as UnknownRecord;
  const totals = (Object.keys(incomeExp).length > 0
    ? incomeExp
    : statements.totals ?? trialBalance ?? statements) as UnknownRecord;
  const fmt = (val: string | null) => formatMinorMoney(val, currency, language);

  const incomeMinor = readMinor(totals, ["totalIncomeMinor", "incomeMinor", "totalIncome"]);
  const expenseMinor = readMinor(totals, ["totalExpenseMinor", "expenseMinor", "totalExpense"]);
  const netMinor = readMinor(totals, ["netSurplusOrDeficitMinor", "netProfitMinor", "netSurplusMinor", "netMinor"]);
  const cashSessions = Array.isArray(cashAndBank.cashSessions)
    ? (cashAndBank.cashSessions as Array<{ expectedClosingMinor?: string }>)
    : [];
  const bankbooks = Array.isArray(cashAndBank.bankbooks)
    ? (cashAndBank.bankbooks as Array<{ closingBalanceMinor?: string }>)
    : [];
  const cashMinor =
    readMinor(cashAndBank, ["cashBalanceMinor", "cashMinor", "closingCashMinor"]) ??
    (cashSessions.length > 0
      ? String(cashSessions.reduce((s, r) => s + BigInt(r.expectedClosingMinor || "0"), 0n))
      : null);
  const bankMinor =
    readMinor(cashAndBank, ["bankBalanceMinor", "bankMinor", "closingBankMinor"]) ??
    (bankbooks.length > 0
      ? String(bankbooks.reduce((s, b) => s + BigInt(b.closingBalanceMinor || "0"), 0n))
      : null);
  const outstandingMinor = outQ.data?.totalOutstandingMinor ?? null;

  const tbRows = Array.isArray(statements.rows)
    ? (statements.rows as Array<{ accountCode?: string; accountName?: string; debitMinor?: string; creditMinor?: string; closingDebitMinor?: string; closingCreditMinor?: string }>)
    : Array.isArray(trialBalance.rows)
      ? (trialBalance.rows as Array<{ accountCode?: string; accountName?: string; debitMinor?: string; creditMinor?: string; closingDebitMinor?: string; closingCreditMinor?: string }>)
      : [];

  return (
    <AppScreen
      refreshing={reportsQ.isRefetching || tbQ.isRefetching || outQ.isRefetching}
      onRefresh={() => {
        void reportsQ.refetch();
        void tbQ.refetch();
        void outQ.refetch();
      }}
      header={
        <AppHeader
          title={t("Reports")}
          subtitle={t("Financial Reports")}
        />
      }
    >
      {reportsQ.isLoading && !data ? (
        <DirectorySkeleton rows={5} />
      ) : reportsQ.isError ? (
        <ApiQueryErrorState
          error={reportsQ.error}
          onRetry={() => void reportsQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile label={t("Total Income")} value={fmt(incomeMinor)} tone="success" />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile label={t("Total Expenses")} value={fmt(expenseMinor)} tone="warning" />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Net Position")}
                value={fmt(netMinor)}
                tone={Number(netMinor ?? 0) < 0 ? "error" : "accent"}
              />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile label={t("Receivables")} value={fmt(outstandingMinor)} tone="warning" />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile label={t("Cash Balance")} value={fmt(cashMinor)} />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile label={t("Bank Balance")} value={fmt(bankMinor)} />
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Trial Balance")} />
            {tbRows.length === 0 ? (
              <EmptyState title="No trial balance rows posted yet" />
            ) : (
              <SurfaceGroup>
                {tbRows.slice(0, 20).map((row, idx, arr) => (
                  <ListRow
                    key={`${row.accountCode ?? idx}`}
                    title={`${row.accountCode ?? ""} · ${row.accountName ?? "Account"}`}
                    subtitle={`Dr ${fmt(row.debitMinor ?? row.closingDebitMinor ?? "0")} · Cr ${fmt(row.creditMinor ?? row.closingCreditMinor ?? "0")}`}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <SurfaceGroup style={{ padding: spacing.md }}>
            <AppText variant="micro" tone="secondary">
              {t("Statutory PDF/XLSX/CSV downloads are generated by the server and remain available on the web ERP.")}
            </AppText>
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
