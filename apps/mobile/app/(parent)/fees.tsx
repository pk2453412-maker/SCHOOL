import React, { useState } from "react";
import { Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { FeeBalanceCard, PaymentStatusCard } from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";
import { useRouter } from "expo-router";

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
  checkoutOrders?: Array<{
    id: string;
    provider: "RAZORPAY" | "CASHFREE";
    providerOrderId?: string | null;
    amountDecimal: string;
    status: string;
    createdAt: string;
  }>;
  onlineCheckout?: {
    enabled: boolean;
    provider?: "RAZORPAY" | "CASHFREE" | null;
  };
}

export default function ParentFeesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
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

  const query = useQuery({
    queryKey: ["parent-fee-ledger", selectedChildId, epoch],
    queryFn: () =>
      mobileApi.get<FeeLedgerPayload>(`/api/v1/school/fees/students/${selectedChildId}/ledger`),
    enabled: Boolean(selectedChildId && canAccessFees),
  });

  const handlePayOnline = async (invoiceId: string) => {
    if (!selectedChildId || !query.data?.onlineCheckout?.provider) {
      setPayNotice("Online payment gateway is not enabled by your school yet.");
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

      // Never trust browser dismissal — always ask backend for verified payment status
      const verify = await mobileApi.post<{ status: string }>(
        "/api/v1/school/payments/verify",
        {
          orderId: res.order.id,
          ...(res.order.providerOrderId ? { providerOrderId: res.order.providerOrderId } : {}),
          provider,
        },
      );
      setPayNotice(`Payment status confirmed by server: ${verify.status}`);
      await queryClient.invalidateQueries({ queryKey: ["parent-fee-ledger"] });
    } catch (err) {
      setPayNotice(
        err instanceof MobileApiError ? err.message : "Could not complete fee checkout verification.",
      );
    } finally {
      setPayingInvoiceId(null);
    }
  };

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title={t("Fees")} subtitle={activeChild?.fullName ?? "Fee ledger & receipts"} />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      {payNotice ? (
        <AppCard title="Payment Status">
          <Text style={{ fontSize: 13, color: colors.text }}>{payNotice}</Text>
          <AppButton
            label="Refresh Verified Ledger"
            variant="secondary"
            onPress={() => void query.refetch()}
          />
        </AppCard>
      ) : null}

      {!activeChild || !canAccessFees ? (
        <AppEmptyState
          title="Fee access restricted"
          description="Only verified guardian relationships with fee permission may view invoices and receipts."
        />
      ) : query.isLoading ? (
        <AppSkeleton lines={5} height={46} />
      ) : query.isError ? (
        <AppErrorState message="Could not load student fee ledger." onRetry={() => void query.refetch()} />
      ) : query.data ? (
        <View style={{ gap: 14 }}>
          <AppCard
            title="Account Summary"
            subtitle={`Paid: ${formatCurrency(Number(query.data.totals?.paidDecimal ?? "0"), bootstrap?.school.currency)} • Credits: ${formatCurrency(Number(query.data.totals?.creditDecimal ?? "0"), bootstrap?.school.currency)}`}
          >
            <Text style={{ fontSize: 22, fontWeight: "800", color: colors.text }}>
              Outstanding:{" "}
              {formatCurrency(
                Number(query.data.totals?.outstandingDecimal ?? "0"),
                bootstrap?.school.currency,
              )}
            </Text>
          </AppCard>

          <AppCard title="Invoices">
            {(query.data.invoices ?? []).length === 0 ? (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>No open invoices found.</Text>
            ) : (
              <View style={{ gap: 10 }}>
                {query.data.invoices!.map((inv) => (
                  <FeeBalanceCard
                    key={inv.id}
                    invoiceNumber={inv.invoiceNumber}
                    title={inv.title ?? "School Fee Invoice"}
                    dueDate={inv.dueDate.slice(0, 10)}
                    balanceLabel={formatCurrency(
                      Number(inv.balanceDecimal),
                      bootstrap?.school.currency,
                    )}
                    status={inv.status}
                    onPayPress={
                      Number(inv.balanceDecimal) > 0 && payingInvoiceId !== inv.id
                        ? () => void handlePayOnline(inv.id)
                        : undefined
                    }
                  />
                ))}
              </View>
            )}
          </AppCard>

          <AppCard title="Verified Payments & Receipts">
            {(query.data.payments ?? []).length === 0 ? (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                No verified fee receipts recorded yet.
              </Text>
            ) : (
              <View style={{ gap: 10 }}>
                {query.data.payments!.map((p) => (
                  <PaymentStatusCard
                    key={p.id}
                    receiptNumber={p.receiptNumber ?? p.id.slice(0, 8)}
                    amountLabel={formatCurrency(Number(p.amountDecimal), bootstrap?.school.currency)}
                    provider={p.method ?? "ONLINE"}
                    status={p.status}
                    paidAt={p.paidAt.slice(0, 10)}
                    onOpenReceipt={() =>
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
              </View>
            )}
          </AppCard>
        </View>
      ) : null}
    </AppScreen>
  );
}
