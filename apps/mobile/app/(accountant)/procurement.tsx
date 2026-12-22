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
  useAccountantProcurement,
} from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function AccountantProcurementScreen() {
  const { spacing } = useAppTheme();
  const { t, language } = useAccountantLocale();
  const currency = useAuthStore((s) => s.bootstrap?.school.currency ?? "INR");
  const fmt = (val?: string | null) => formatMinorMoney(val, currency, language);
  const q = useAccountantProcurement(true);

  const reqs = q.data?.requisitions ?? [];
  const orders = q.data?.purchaseOrders ?? [];

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Vendors & Purchases")} showBack />}
    >
      {q.isLoading && !q.data ? (
        <DirectorySkeleton rows={4} />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Purchase Requisitions")} />
            {reqs.length === 0 ? (
              <EmptyState title={t("No requisitions found")} />
            ) : (
              <SurfaceGroup>
                {reqs.map((r, idx, arr) => (
                  <ListRow
                    key={r.id}
                    title={r.title ?? r.requisitionNumber ?? "Requisition"}
                    subtitle={[r.requisitionNumber, r.department].filter(Boolean).join(" · ")}
                    trailing={
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        {r.estimatedTotalMinor ? (
                          <AppText variant="body" style={{ fontWeight: "600" }}>{fmt(r.estimatedTotalMinor)}</AppText>
                        ) : null}
                        <StatusIndicator
                          label={r.status}
                          tone={r.status === "APPROVED" ? "success" : "warning"}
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

          {orders.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Purchase Orders")} />
              <SurfaceGroup>
                {orders.map((po, idx, arr) => (
                  <ListRow
                    key={po.id}
                    title={po.poNumber ?? "Purchase Order"}
                    subtitle={po.vendorName ?? ""}
                    trailing={
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        {po.totalMinor ? <AppText variant="body" style={{ fontWeight: "600" }}>{fmt(po.totalMinor)}</AppText> : null}
                        <StatusIndicator label={po.status} tone="info" showIcon={false} />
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
