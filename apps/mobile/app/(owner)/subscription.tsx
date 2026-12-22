import React from "react";
import { View } from "react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  ListRow,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useOwnerBillingOverview } from "@/features/owner/owner-api";
import { useOwnerLocale } from "@/features/owner/owner-locale";
import { useAuthStore } from "@/stores/auth.store";

function readSnapshotPlanName(snapshot: Record<string, unknown> | null | undefined): string {
  if (!snapshot) return "Current Plan";
  for (const key of ["planName", "name", "displayName", "planCode", "code"]) {
    const v = snapshot[key];
    if (typeof v === "string" && v.trim().length > 0) return v.trim();
  }
  const nestedPlan = snapshot.plan as Record<string, unknown> | undefined;
  if (nestedPlan) {
    for (const key of ["name", "displayName", "code"]) {
      const v = nestedPlan[key];
      if (typeof v === "string" && v.trim().length > 0) return v.trim();
    }
  }
  return "Current Plan";
}

export default function OwnerSubscriptionScreen() {
  const { spacing } = useAppTheme();
  const { t } = useOwnerLocale();
  const enabledFeatures = useAuthStore((s) => s.bootstrap?.capabilities.enabledFeatures ?? []);
  const q = useOwnerBillingOverview(true);
  const sub = q.data?.subscription ?? null;
  const status = sub?.status ?? "—";
  const validUntil = sub?.renewalAt ?? sub?.currentPeriodEnd ?? sub?.trialEndsAt ?? null;
  const invoiceCount = q.data?.invoices?.length ?? 0;

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Subscription & Plan")} showBack />}
    >
      {q.isLoading ? (
        <DirectorySkeleton rows={4} />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup>
            <ListRow
              title={readSnapshotPlanName(sub?.snapshot)}
              subtitle={sub?.billingCycle ?? undefined}
              trailing={
                <StatusIndicator
                  label={status}
                  tone={status === "ACTIVE" || status === "TRIALING" ? "success" : "warning"}
                  showIcon={false}
                />
              }
              showDivider={Boolean(validUntil) || invoiceCount > 0}
            />
            {validUntil ? (
              <ListRow
                title="Valid Until"
                trailing={<AppText variant="bodyMedium" tabular>{validUntil.slice(0, 10)}</AppText>}
                showDivider={invoiceCount > 0}
              />
            ) : null}
            {invoiceCount > 0 ? (
              <ListRow
                title="Recent Billing Invoices"
                trailing={<AppText variant="bodyMedium" tabular>{invoiceCount}</AppText>}
                showDivider={false}
              />
            ) : null}
          </SurfaceGroup>

          {enabledFeatures.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Enabled Modules")} />
              <SurfaceGroup>
                {enabledFeatures.map((feat, idx, arr) => (
                  <ListRow
                    key={feat}
                    title={feat.replace(/[-_]/g, " ")}
                    trailing={<StatusIndicator label={t("Active")} tone="success" showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <AppText variant="micro" tone="secondary">
            {t("Plan billing changes remain read-only on mobile.")}
          </AppText>
        </View>
      )}
    </AppScreen>
  );
}
