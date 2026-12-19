import React, { useState } from "react";
import { View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  DocumentRow,
  EmptyState,
  ListRow,
  ListSkeleton,
  MetricTile,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface FeeLedgerPayload {
  totals?: {
    outstandingDecimal?: string;
    overdueDecimal?: string;
    paidDecimal?: string;
    creditDecimal?: string;
  };
  invoices?: Array<{
    id: string;
    invoiceNumber: string;
    title?: string;
    dueDate: string;
    balanceDecimal: string;
    status: string;
  }>;
  payments?: Array<{
    id: string;
    receiptNumber?: string | null;
    amountDecimal: string;
    method?: string;
    status: string;
    paidAt: string;
  }>;
  onlineCheckout?: {
    enabled: boolean;
    provider?: "RAZORPAY" | "CASHFREE" | null;
  };
}

export default function ParentFeesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);
  const [payNotice, setPayNotice] = useState<string | null>(null);

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? null;
  const canAccessFees = Boolean(activeChild?.can_access_fees);
  const currency = bootstrap?.school.currency;

  const query = useQuery({
    queryKey: ["parent-fee-ledger", selectedChildId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<FeeLedgerPayload>(`/api/v1/school/fees/students/${selectedChildId}/ledger`, { signal }),
    enabled: Boolean(selectedChildId && canAccessFees),
  });

  const handlePayOnline = async (invoiceId: string) => {
    if (!selectedChildId || !query.data?.onlineCheckout?.provider) {
      setPayNotice("Online payment is not enabled by this school.");
      return;
    }
    setPayingInvoiceId(invoiceId);
    setPayNotice(null);
    try {
      const provider = query.data.onlineCheckout.provider;
      const res = await mobileApi.post<{
        order: { id: string; providerOrderId?: string | null; checkoutUrl?: string | null };
      }>("/api/v1/school/payments/checkout", {
        studentId: selectedChildId,
        invoiceId,
        provider,
        idempotencyKey: createIdempotencyKey("fee"),
      });

      const { portalBaseUrl } = getMobilePublicEnvironment();
      const targetUrl =
        res.order.checkoutUrl ??
        `${portalBaseUrl}/portal/parent/fees?orderId=${encodeURIComponent(res.order.id)}`;
      await WebBrowser.openAuthSessionAsync(targetUrl, "arclivoschool://payments");

      // Authoritative server verification after checkout dismissal
      const verify = await mobileApi.post<{ status: string }>(
        "/api/v1/school/payments/verify",
        {
          orderId: res.order.id,
          ...(res.order.providerOrderId ? { providerOrderId: res.order.providerOrderId } : {}),
          provider,
        },
      );
      setPayNotice(`Payment status: ${verify.status}`);
      await queryClient.invalidateQueries({ queryKey: ["parent-fee-ledger"] });
    } catch (err) {
      setPayNotice(
        err instanceof MobileApiError ? err.message : "Could not verify fee payment.",
      );
    } finally {
      setPayingInvoiceId(null);
    }
  };

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Fees")} subtitle={activeChild?.fullName} />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      <Toast
        message={payNotice}
        tone="info"
        actionLabel="Refresh"
        onAction={() => void query.refetch()}
        onDismiss={() => setPayNotice(null)}
      />

      {!activeChild || !canAccessFees ? (
        <EmptyState
          title="Fee access unavailable"
          description="Guardian fee visibility must be enabled for this student."
        />
      ) : query.isLoading ? (
        <ListSkeleton rows={5} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data ? (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile
              label="Outstanding"
              value={formatCurrency(Number(query.data.totals?.outstandingDecimal ?? "0"), currency)}
              tone={Number(query.data.totals?.outstandingDecimal ?? "0") > 0 ? "warning" : "success"}
            />
            <MetricTile
              label="Paid"
              value={formatCurrency(Number(query.data.totals?.paidDecimal ?? "0"), currency)}
              tone="success"
            />
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Invoices" />
            {(query.data.invoices ?? []).length === 0 ? (
              <EmptyState title="No open invoices" />
            ) : (
              <SurfaceGroup>
                {query.data.invoices!.map((inv, idx, arr) => {
                  const balance = Number(inv.balanceDecimal);
                  return (
                    <View key={inv.id}>
                      <ListRow
                        title={inv.title ?? inv.invoiceNumber}
                        subtitle={`${inv.invoiceNumber} · Due ${inv.dueDate.slice(0, 10)}`}
                        trailing={
                          <StatusIndicator
                            label={formatCurrency(balance, currency)}
                            tone={balance > 0 ? "warning" : "success"}
                            showIcon={false}
                          />
                        }
                        showDivider={idx < arr.length - 1 || balance > 0}
                      />
                      {balance > 0 ? (
                        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                          <PrimaryButton
                            label={payingInvoiceId === inv.id ? "Processing..." : "Pay online"}
                            compact
                            loading={payingInvoiceId === inv.id}
                            onPress={() => void handlePayOnline(inv.id)}
                          />
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Receipts" />
            {(query.data.payments ?? []).length === 0 ? (
              <EmptyState title="No receipts recorded" />
            ) : (
              <SurfaceGroup>
                {query.data.payments!.map((p, idx, arr) => (
                  <DocumentRow
                    key={p.id}
                    title={`Receipt ${p.receiptNumber ?? p.id.slice(0, 8)}`}
                    subtitle={`${formatCurrency(Number(p.amountDecimal), currency)} · ${p.method ?? "ONLINE"} · ${p.paidAt.slice(0, 10)}`}
                    actionLabel="PDF"
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(shared)/document-viewer",
                        params: {
                          title: `Receipt ${p.receiptNumber ?? ""}`.trim(),
                          path: `/api/v1/school/fees/receipts/${p.id}/pdf`,
                          mimeType: "application/pdf",
                          sensitive: "1",
                        },
                      })
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      ) : null}
    </AppScreen>
  );
}
