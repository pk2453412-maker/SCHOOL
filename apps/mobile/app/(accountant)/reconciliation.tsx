import React from "react";
import { View } from "react-native";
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
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  formatMinorMoney,
  useAccountantReconciliation,
} from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function AccountantReconciliationScreen() {
  const { spacing } = useAppTheme();
  const { t, language } = useAccountantLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const q = useAccountantReconciliation(true);

  const data = q.data;
  const currency = data?.currency ?? bootstrap?.school.currency ?? "INR";
  const fmt = (val?: string | null) => formatMinorMoney(val, currency, language);

  const cashSessions = data?.cashSessions ?? [];
  const bankList = data?.bankbooks ?? data?.bankAccounts ?? [];
  const computedCashMinor =
    data?.cashBalanceMinor ??
    data?.closingCashMinor ??
    (cashSessions.length > 0
      ? String(cashSessions.reduce((sum, s) => sum + BigInt(s.expectedClosingMinor || "0"), 0n))
      : "0");
  const computedBankMinor =
    data?.bankBalanceMinor ??
    data?.closingBankMinor ??
    (bankList.length > 0
      ? String(bankList.reduce((sum, b) => sum + BigInt(b.closingBalanceMinor ?? b.balanceMinor ?? "0"), 0n))
      : "0");

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Bank & Reconciliation")} showBack />}
    >
      {q.isLoading && !data ? (
        <DirectorySkeleton rows={4} />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Cash Balance")}
                value={fmt(computedCashMinor)}
              />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Bank Balance")}
                value={fmt(computedBankMinor)}
                tone="accent"
              />
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Cashier Sessions")} />
            {cashSessions.length === 0 ? (
              <EmptyState title={t("No cashier sessions recorded")} />
            ) : (
              <SurfaceGroup>
                {cashSessions.map((sess, idx, arr) => (
                  <ListRow
                    key={sess.id}
                    title={sess.registerName}
                    subtitle={`Opening: ${fmt(sess.openingBalanceMinor)}${
                      sess.varianceMinor && sess.varianceMinor !== "0"
                        ? ` · Variance: ${fmt(sess.varianceMinor)}`
                        : ""
                    }`}
                    trailing={
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        <AppText variant="body" style={{ fontWeight: "600" }}>
                          {fmt(sess.expectedClosingMinor)}
                        </AppText>
                        <StatusIndicator
                          label={sess.requiresVarianceReview ? "VARIANCE" : sess.status}
                          tone={sess.requiresVarianceReview ? "error" : sess.status === "OPEN" ? "success" : "info"}
                          showIcon={false}
                        />
                      </View>
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Bankbook")} />
            {bankList.length === 0 ? (
              <EmptyState title={t("No bank accounts configured")} />
            ) : (
              <SurfaceGroup>
                {bankList.map((acct, idx, arr) => (
                  <ListRow
                    key={acct.bankAccountId ?? acct.id ?? String(idx)}
                    title={acct.label ?? acct.bankName ?? "Bank Account"}
                    subtitle={[
                      acct.bankName,
                      acct.maskedAccount ?? acct.accountNumberMasked ?? acct.accountNumber,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <AppText variant="body" style={{ fontWeight: "600" }}>
                        {fmt(acct.closingBalanceMinor ?? acct.balanceMinor)}
                      </AppText>
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          {(data?.unmatchedTransactions ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Reconciliation")} />
              <SurfaceGroup>
                {(data?.unmatchedTransactions ?? []).map((tx, idx, arr) => (
                  <ListRow
                    key={tx.id}
                    title={tx.description ?? "Unmatched transaction"}
                    subtitle={tx.date?.slice(0, 10) ?? ""}
                    trailing={
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        <AppText variant="body" style={{ fontWeight: "600" }}>{fmt(tx.amountMinor)}</AppText>
                        <StatusIndicator
                          label={tx.status ?? "UNMATCHED"}
                          tone="warning"
                          showIcon={false}
                        />
                      </View>
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
