import React from "react";
import { View } from "react-native";
import { storageSize } from "@arclivo/portal-core";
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
  const { spacing, colors } = useAppTheme();
  const { t } = useOwnerLocale();
  const enabledFeatures = useAuthStore((s) => s.bootstrap?.capabilities.enabledFeatures ?? []);
  const q = useOwnerBillingOverview(true);
  const sub = q.data?.subscription ?? null;
  const storage = q.data?.storage;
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
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {validUntil.slice(0, 10)}
                  </AppText>
                }
                showDivider={invoiceCount > 0}
              />
            ) : null}
            {invoiceCount > 0 ? (
              <ListRow
                title="Recent Billing Invoices"
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {invoiceCount}
                  </AppText>
                }
                showDivider={false}
              />
            ) : null}
          </SurfaceGroup>

          {storage && (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("School storage")} />
              <SurfaceGroup>
                <ListRow
                  title={storageSize(storage.usedBytes) + " " + t("used")}
                  subtitle={
                    storage.limitBytes === undefined
                      ? t("Limit unavailable")
                      : storageSize(storage.remainingBytes) + " " + t("available")
                  }
                  trailing={
                    storage.percent === null ? undefined : (
                      <StatusIndicator
                        label={storage.percent + "%"}
                        tone={storage.warning ? "warning" : "success"}
                        showIcon={false}
                      />
                    )
                  }
                />
                {storage.percent !== null && (
                  <View
                    style={{
                      marginHorizontal: spacing.md,
                      height: 6,
                      backgroundColor: colors.border,
                      borderRadius: 3,
                    }}
                    accessibilityRole="progressbar"
                    accessibilityLabel={t("School storage")}
                    accessibilityValue={{ min: 0, max: 100, now: storage.percent }}
                  >
                    <View
                      style={{
                        width: `${storage.percent}%`,
                        height: 6,
                        backgroundColor: colors.accent,
                        borderRadius: 3,
                      }}
                    />
                  </View>
                )}
                <ListRow
                  title={t("Total storage")}
                  trailing={<AppText tabular>{storageSize(storage.limitBytes)}</AppText>}
                />
                {storage.reservedBytes !== "0" && (
                  <ListRow
                    title={t("Reserved")}
                    trailing={<AppText tabular>{storageSize(storage.reservedBytes)}</AppText>}
                  />
                )}
                {storage.terms.bonusUntil && (
                  <ListRow
                    title={t("Bonus storage")}
                    subtitle={
                      t(storage.terms.bonusUntil < storage.today ? "Expired" : "Valid through") +
                      " " +
                      storage.terms.bonusUntil +
                      " UTC"
                    }
                    trailing={<AppText tabular>{storage.terms.bonusGiB} GiB</AppText>}
                  />
                )}
                {storage.paidPacks?.map((pack) => (
                  <ListRow
                    key={pack.key}
                    title={pack.name + " × " + pack.quantity}
                    subtitle={t("Ends") + " " + pack.expiresAt.slice(0, 16).replace("T", " ") + " UTC"}
                    trailing={<AppText tabular>{pack.gib} GiB</AppText>}
                  />
                ))}
                {storage.categories.map((row) => (
                  <ListRow
                    key={row.name}
                    title={t(row.name)}
                    subtitle={String(row.count) + " " + t("files")}
                    trailing={<AppText tabular>{storageSize(row.bytes)}</AppText>}
                  />
                ))}
              </SurfaceGroup>
              {storage.warning && (
                <AppText variant="bodyMedium" accessibilityLiveRegion="polite">
                  {t(storage.warning)}
                </AppText>
              )}
            </View>
          )}
          {enabledFeatures.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Enabled Modules")} />
              <SurfaceGroup>
                {enabledFeatures.map((feat, idx, arr) => (
                  <ListRow
                    key={feat}
                    title={feat.replace(/[-_]/g, " ")}
                    trailing={
                      <StatusIndicator label={t("Active")} tone="success" showIcon={false} />
                    }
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
