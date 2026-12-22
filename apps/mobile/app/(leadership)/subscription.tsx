import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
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
import type { OwnerBillingOverview } from "@/features/owner/owner-api";
import { useAuthStore } from "@/stores/auth.store";

function readPlanName(snapshot: Record<string, unknown> | null | undefined): string {
  if (!snapshot) return "Current Plan";
  for (const k of ["planName", "name", "displayName", "planCode", "code"]) {
    const v = snapshot[k];
    if (typeof v === "string" && v.trim().length > 0) return v.trim();
  }
  const nested = snapshot.plan as Record<string, unknown> | undefined;
  if (nested) {
    for (const k of ["name", "displayName", "code"]) {
      const v = nested[k];
      if (typeof v === "string" && v.trim().length > 0) return v.trim();
    }
  }
  return "Current Plan";
}

export default function SchoolSubscriptionOverviewScreen() {
  const { spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const enabledFeatures = bootstrap?.capabilities.enabledFeatures ?? [];

  const q = useQuery({
    queryKey: ["leadership-billing-overview", schoolId, epoch],
    enabled: Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<OwnerBillingOverview>("/api/v1/school/billing/overview", { signal }),
  });

  const sub = q.data?.subscription ?? null;
  const status = sub?.status ?? "—";
  const validUntil = sub?.renewalAt ?? sub?.currentPeriodEnd ?? sub?.trialEndsAt ?? null;
  const invoices = q.data?.invoices ?? [];

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title="Subscription & Billing" subtitle={bootstrap?.school.name} showBack />}
    >
      {q.isLoading ? (
        <DirectorySkeleton rows={4} />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup>
            <ListRow
              title={readPlanName(sub?.snapshot)}
              subtitle={sub?.billingCycle ?? undefined}
              trailing={
                <StatusIndicator
                  label={status}
                  tone={status === "ACTIVE" || status === "TRIALING" ? "success" : "warning"}
                  showIcon={false}
                />
              }
              showDivider={Boolean(validUntil) || invoices.length > 0}
            />
            {validUntil ? (
              <ListRow
                title="Valid Until"
                showDivider={invoices.length > 0}
                trailing={<AppText variant="bodyMedium" tabular>{validUntil.slice(0, 10)}</AppText>}
              />
            ) : null}
            {invoices.length > 0 ? (
              <ListRow
                title="Recent Billing Invoices"
                showDivider={false}
                trailing={<AppText variant="bodyMedium" tabular>{invoices.length}</AppText>}
              />
            ) : null}
          </SurfaceGroup>

          {enabledFeatures.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={`Enabled Modules (${enabledFeatures.length})`} />
              <SurfaceGroup>
                {enabledFeatures.map((feat, idx, arr) => (
                  <ListRow
                    key={feat}
                    title={feat.replace(/[-_]/g, " ")}
                    trailing={<StatusIndicator label="ACTIVE" tone="success" showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <AppText variant="micro" tone="secondary">
            Subscription upgrades and invoice settlements remain read-only on mobile to protect school billing integrity.
          </AppText>
        </View>
      )}
    </AppScreen>
  );
}
