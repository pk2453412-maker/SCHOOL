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
                value={fmt(data?.cashBalanceMinor ?? data?.closingCashMinor)}
              />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Bank Balance")}
                value={fmt(data?.bankBalanceMinor ?? data?.closingBankMinor)}
                tone="accent"
              />
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Bankbook")} />
            {(data?.bankAccounts ?? []).length === 0 ? (
              <EmptyState title={t("No bank accounts configured")} />
            ) : (
              <SurfaceGroup>
                {(data?.bankAccounts ?? []).map((acct, idx, arr) => (
                  <ListRow
                    key={acct.id}
                    title={acct.label ?? acct.bankName ?? "Bank Account"}
                    subtitle={[acct.bankName, acct.accountNumberMasked ?? acct.accountNumber]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <AppText variant="body" style={{ fontWeight: "600" }}>
                        {fmt(acct.balanceMinor ?? acct.closingBalanceMinor)}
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
