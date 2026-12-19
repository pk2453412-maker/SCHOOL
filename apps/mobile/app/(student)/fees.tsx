import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { FileText, Info, Lock, Receipt } from "lucide-react-native";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useStudentFees } from "@/features/student/student-queries";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

export default function StudentFeeOverviewScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, formatCurrency, formatDate } = useAppLocale();
  const caps = useMobileCapabilities();

  const fees = useStudentFees(caps.canViewOwnFeesReadOnly);

  if (!caps.canViewOwnFeesReadOnly) {
    return (
      <AppScreen header={<ScreenHeader title={t("Fee Information")} showBack />}>
        <PermissionDeniedState
          message={t("Fee billing and payment details are restricted to parents and guardians by school policy.")}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={fees.isRefetching}
      onRefresh={() => void fees.refetch()}
      header={<ScreenHeader title={t("Fee Information")} showBack />}
    >
      {fees.isLoading ? (
        <ListSkeleton rows={4} rowHeight={60} />
      ) : fees.isError || !fees.data ? (
        <ErrorState
          title={t("Fee Information")}
          message={toConciseErrorMessage(fees.error)}
          onRetry={() => void fees.refetch()}
        />
      ) : !fees.data.allowedByPolicy ? (
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Lock size={18} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />
            <AppText variant="rowTitle">{t("Restricted by school policy")}</AppText>
          </View>
          <AppText variant="meta" tone="secondary">
            {fees.data.reason ?? t("Fee payments and billing records are managed through your parent or guardian portal.")}
          </AppText>
        </SurfaceGroup>
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup style={{ padding: spacing.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Info size={16} color={colors.info} strokeWidth={ICON_STROKE_WIDTH} />
              <AppText variant="micro" tone="secondary" style={{ flex: 1 }}>
                {t("Read-only student fee summary. Online payments are performed via guardian workspace.")}
              </AppText>
            </View>
          </SurfaceGroup>

          <MetricTile
            label={t("Outstanding amount")}
            value={formatCurrency(fees.data.outstandingMinor / 100, fees.data.currency)}
            tone={fees.data.outstandingMinor > 0 ? "warning" : "success"}
          />

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Fee installments")} />
            {fees.data.invoices.length === 0 ? (
              <EmptyState title={t("No fee invoices")} />
            ) : (
              <SurfaceGroup>
                {fees.data.invoices.map((inv, idx) => (
                  <ListRow
                    key={inv.id}
                    title={`#${inv.invoiceNumber} · ${inv.billingPeriodKey}`}
                    subtitle={`${t("Due")}: ${formatDate(inv.dueDate)} · Paid ${formatCurrency(inv.paidMinor / 100, inv.currency)}`}
                    trailing={
                      <StatusIndicator
                        label={inv.balanceMinor > 0 ? formatCurrency(inv.balanceMinor / 100, inv.currency) : t("Paid")}
                        tone={inv.balanceMinor > 0 ? "warning" : "success"}
                      />
                    }
                    showDivider={idx < fees.data!.invoices.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          {fees.data.receipts.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Issued receipts")} />
              <SurfaceGroup>
                {fees.data.receipts.map((rcpt, idx) => (
                  <ListRow
                    key={rcpt.id}
                    title={`${t("Receipt")} #${rcpt.receiptNumber}`}
                    subtitle={formatDate(rcpt.issuedAt)}
                    leading={<Receipt size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={rcpt.hasPdf ? <FileText size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} /> : undefined}
                    showDivider={idx < fees.data!.receipts.length - 1}
                    onPress={rcpt.hasPdf ? () => router.push("/(student)/documents") : undefined}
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
