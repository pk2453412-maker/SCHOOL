import React from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Receipt } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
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
import { useAppLocale } from "@/localization/i18n";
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
  const { t, formatCurrency } = useAppLocale();
  const { portalBaseUrl } = getMobilePublicEnvironment();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const q = useQuery({
    queryKey: ["leadership-student-ledger", schoolId, studentId, epoch],
    queryFn: () => mobileApi.get<StudentLedgerRes>(`/api/v1/school/fees/students/${studentId}/ledger`),
    enabled: caps.canViewFinanceDashboard && Boolean(studentId),
  });

  if (!caps.canViewFinanceDashboard) {
    return (
      <AppScreen header={<AppHeader title="Student Fee Ledger" showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const d = q.data;
  const currency = d?.currency ?? "INR";
  const fmt = (minor?: string | number | null) => formatCurrency(Number(minor ?? 0) / 100, currency);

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
              <MetricTile label="Outstanding" value={fmt(d.totals.totalOutstandingMinor)} tone="warning" />
            </View>
            <View style={{ flex: 1 }}>
              <MetricTile label="Collected" value={fmt(d.totals.totalCollectedMinor)} tone="success" />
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
            <SectionHeader title="Invoices" />
            {d.invoices.length === 0 ? (
              <EmptyState title="No invoices generated" />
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
            <SectionHeader title="Payments & Receipts" />
            {d.payments.length === 0 ? (
              <EmptyState title="No payments recorded" />
            ) : (
              <SurfaceGroup>
                {d.payments.map((pay, idx, arr) => (
                  <ListRow
                    key={pay.id}
                    title={pay.receipt ? `Receipt ${pay.receipt.receiptNumber}` : `${pay.method} Payment`}
                    subtitle={`${fmt(pay.amountMinor)} • ${pay.status}`}
                    trailing={
                      pay.receipt ? (
                        <ExternalLink size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                      ) : undefined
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
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
