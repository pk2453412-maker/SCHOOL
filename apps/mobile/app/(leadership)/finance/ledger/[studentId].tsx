import React from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Receipt, RotateCcw } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { formatMinorMoney } from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface StudentLedgerRes {
  currency: string;
  student: { id: string; admissionNumber: string; name: string; className: string };
  totals: {
    totalInvoicedMinor: string;
    totalCollectedMinor: string;
    totalOutstandingMinor: string;
    totalOverdueMinor: string;
  };
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    totalMinor: string;
    outstandingMinor: string;
    derivedStatus: string;
    dueDate: string;
  }>;
  payments: Array<{
    id: string;
    amountMinor: string;
    method: string;
    status: string;
    receipt?: { id: string; receiptNumber: string } | null;
  }>;
}

export default function StudentFeeLedgerScreen() {
  const { studentId } = useLocalSearchParams<{ studentId: string }>();
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, language } = useAccountantLocale();
  const { portalBaseUrl } = getMobilePublicEnvironment();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const canAccessLedger = caps.canViewFinanceDashboard || caps.canCollectFees;
  const q = useQuery({
    queryKey: ["leadership-student-ledger", schoolId, studentId, epoch],
    queryFn: () => mobileApi.get<StudentLedgerRes>(`/api/v1/school/fees/students/${studentId}/ledger`),
    enabled: canAccessLedger && Boolean(studentId),
  });

  if (!canAccessLedger) {
    return (
      <AppScreen header={<AppHeader title={t("Student Fee Ledger")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const d = q.data;
  const currency = d?.currency ?? "INR";
  const fmt = (minor?: string | number | null) => formatMinorMoney(minor, currency, language);

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={d?.student.name ?? "Fee Ledger"} subtitle={d?.student.admissionNumber} showBack />}
    >
      {q.isLoading ? (
        <ListSkeleton rows={5} rowHeight={60} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : !d ? (
        <EmptyState title="Fee ledger unavailable" />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <MetricTile label={t("Outstanding")} value={fmt(d.totals.totalOutstandingMinor)} tone="warning" />
            </View>
            <View style={{ flex: 1 }}>
              <MetricTile label={t("Collected")} value={fmt(d.totals.totalCollectedMinor)} tone="success" />
            </View>
          </View>

          {caps.canCollectFees ? (
            <AppButton
              label={t("Collect Fee")}
              icon={<Receipt size={16} color="#FFFFFF" strokeWidth={ICON_STROKE_WIDTH} />}
              onPress={() =>
                router.push({ pathname: "/(leadership)/finance/collect", params: { studentId: d.student.id } } as never)
              }
            />
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Invoices")} />
            {d.invoices.length === 0 ? (
              <EmptyState title={t("No invoices generated")} />
            ) : (
              <SurfaceGroup>
                {d.invoices.map((inv, idx, arr) => (
                  <ListRow
                    key={inv.id}
                    title={inv.invoiceNumber}
                    subtitle={`Due ${inv.dueDate.slice(0, 10)} • Balance ${fmt(inv.outstandingMinor)}`}
                    trailing={
                      <StatusIndicator
                        label={inv.derivedStatus}
                        tone={inv.derivedStatus === "PAID" ? "success" : inv.derivedStatus === "OVERDUE" ? "error" : "warning"}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Payments & Receipts")} />
            {d.payments.length === 0 ? (
              <EmptyState title={t("No payments recorded")} />
            ) : (
              <SurfaceGroup>
                {d.payments.map((pay, idx, arr) => {
                  const refundable = pay.status === "VERIFIED" || pay.status === "COMPLETED";
                  return (
                    <ListRow
                      key={pay.id}
                      title={pay.receipt ? `Receipt ${pay.receipt.receiptNumber}` : `${pay.method} Payment`}
                      subtitle={`${fmt(pay.amountMinor)} • ${pay.status}`}
                      trailing={
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          {refundable && caps.canCollectFees ? (
                            <AppButton
                              label={t("Refunds & Reversals").split(" ")[0]}
                              compact
                              variant="outline"
                              icon={<RotateCcw size={13} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                              onPress={() =>
                                router.push({
                                  pathname: "/(accountant)/refunds",
                                  params: { paymentId: pay.id },
                                } as never)
                              }
                            />
                          ) : null}
                          {pay.receipt ? (
                            <ExternalLink size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                          ) : null}
                        </View>
                      }
                      showDivider={idx < arr.length - 1}
                      onPress={
                        pay.receipt
                          ? () =>
                              void Linking.openURL(
                                `${portalBaseUrl}/api/v1/school/fees/receipts/${pay.receipt!.id}/pdf`,
                              )
                          : undefined
                      }
                    />
                  );
                })}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
