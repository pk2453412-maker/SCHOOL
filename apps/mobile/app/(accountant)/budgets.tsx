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
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  formatMinorMoney,
  useAccountantBudgets,
  useAccountantFinancialYears,
} from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function AccountantBudgetsScreen() {
  const { spacing } = useAppTheme();
  const { t, language } = useAccountantLocale();
  const currency = useAuthStore((s) => s.bootstrap?.school.currency ?? "INR");
  const fmt = (val?: string | null) => formatMinorMoney(val, currency, language);

  const fyQ = useAccountantFinancialYears(true);
  const bQ = useAccountantBudgets(true);

  return (
    <AppScreen
      refreshing={fyQ.isRefetching || bQ.isRefetching}
      onRefresh={() => {
        void fyQ.refetch();
        void bQ.refetch();
      }}
      header={<AppHeader title={t("Financial Years & Budgets")} showBack />}
    >
      {fyQ.isLoading && bQ.isLoading ? (
        <DirectorySkeleton rows={4} />
      ) : fyQ.isError ? (
        <ApiQueryErrorState error={fyQ.error} onRetry={() => void fyQ.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Financial Years")} />
            {(fyQ.data?.financialYears ?? []).length === 0 ? (
              <EmptyState title={t("No financial years configured")} />
            ) : (
              <SurfaceGroup>
                {(fyQ.data?.financialYears ?? []).map((fy, idx, arr) => (
                  <ListRow
                    key={fy.id}
                    title={fy.name}
                    subtitle={`${fy.startDate?.slice(0, 10)} → ${fy.endDate?.slice(0, 10)}`}
                    trailing={
                      <StatusIndicator
                        label={fy.status}
                        tone={fy.status === "OPEN" || fy.isCurrent ? "success" : "info"}
                        showIcon={false}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Budgets")} />
            {(bQ.data?.budgets ?? []).length === 0 ? (
              <EmptyState title={t("No budgets configured")} />
            ) : (
              <SurfaceGroup>
                {(bQ.data?.budgets ?? []).map((b, idx, arr) => (
                  <ListRow
                    key={b.id}
                    title={b.name ?? b.accountName ?? b.category ?? "Budget"}
                    subtitle={`Spent ${fmt(b.spentMinor)} / ${fmt(b.allocatedMinor)}`}
                    trailing={
                      <AppText variant="body" style={{ fontWeight: "600" }}>
                        {b.utilizationPercent !== undefined ? `${b.utilizationPercent.toFixed(0)}%` : "—"}
                      </AppText>
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
