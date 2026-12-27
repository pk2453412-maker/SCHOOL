import { orderState, paymentNotice } from "@arclivo/portal-core";
import { useParentFeeLedger } from "@/features/parent/parent-queries";
import { getMobilePublicEnvironment } from "@/config/public-env";
import * as WebBrowser from "expo-web-browser";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  AppScreen,
  AppText,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { formatMinorCurrency } from "@/features/parent/parent-widgets";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentPaymentReturnScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selected = useAuthStore((s) => s.selectedChildId);
  const children = bootstrap?.workspaces.identities.children ?? [];
  const child = children.find((c) => c.id === selected) ?? children[0];
  const { orderId, studentId } = useLocalSearchParams<{ orderId?: string; studentId?: string }>();
  const allowed = Boolean(
    orderId && child?.can_access_fees && (!studentId || studentId === child?.id),
  );
  const ledger = useParentFeeLedger(child?.id, allowed);
  const current = allowed
    ? ledger.data?.onlinePaymentOrders?.find((row) => row.id === orderId)
    : undefined;
  const provider = current?.provider;
  const amountMinor = current?.amountMinor;
  const isSandboxMode = Boolean(current?.providerOrderId?.startsWith("sbx_"));
  const [result, setResult] = useState<{ id: string; status: string; message?: string } | null>(
    null,
  );
  const [version, refresh] = useState(0);
  const [verifying, setVerifying] = useState(false);
  const state = current ? orderState(current) : null;
  const confirmed = result && result.id === current?.id ? result : null;
  const orderStatus =
    state === "CREATED" && confirmed
      ? confirmed.status
      : (state ?? (allowed && ledger.isLoading ? "CHECKING" : "UNKNOWN"));
  const statusMessage = !current
    ? t(
        allowed && ledger.isLoading
          ? "Checking payment history…"
          : "Order unavailable for this child. Check Fees & Receipts.",
      )
    : (state === "CREATED" && confirmed?.message) || t(paymentNotice(orderStatus));
  useEffect(() => {
    // Razorpay requires the signed callback from the browser. Read its recorded status here.
    if (!orderId || provider !== "CASHFREE" || isSandboxMode || state !== "CREATED") return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setVerifying(true);
      try {
        const response = await mobileApi.post<{ id: string; status: string }>(
          MOBILE_ENDPOINTS.parentFeeVerify,
          { orderId, provider },
        );
        if (!active) return;
        setResult({ id: orderId, status: response.status });
        if (response.status !== "PENDING")
          void qc.invalidateQueries({ queryKey: ["parent-fee-ledger"] });
      } catch (error) {
        if (active)
          setResult({ id: orderId, status: "PENDING", message: toConciseErrorMessage(error) });
      } finally {
        if (active) setVerifying(false);
      }
    });
    return () => {
      active = false;
    };
  }, [orderId, provider, state, isSandboxMode, version, qc]);
  useEffect(() => {
    if (orderStatus === "CAPTURED") {
      void qc.invalidateQueries({ queryKey: ["parent-documents"] });
      void qc.invalidateQueries({ queryKey: ["parent-dashboard"] });
    }
  }, [orderStatus, qc]);

  const recheck = async () => {
    if (!allowed) return;
    if (provider === "CASHFREE" && state === "CREATED" && !isSandboxMode) refresh((n) => n + 1);
    else await ledger.refetch();
  };

  const sandboxMutation = useMutation({
    mutationFn: (outcome: "SUCCEED" | "FAIL" | "PENDING") =>
      mobileApi.post<{ id: string; status: string; providerPaymentId?: string }>(
        MOBILE_ENDPOINTS.parentFeeSandbox,
        { orderId: orderId!, outcome },
      ),
    onSuccess: (res) => {
      setResult({ id: res.id, status: res.status });
      void qc.invalidateQueries({ queryKey: ["parent-fee-ledger"] });
      void qc.invalidateQueries({ queryKey: ["parent-documents"] });
      void qc.invalidateQueries({ queryKey: ["parent-dashboard"] });
    },
    onError: (err) => {
      setResult({ id: orderId!, status: "PENDING", message: toConciseErrorMessage(err) });
    },
  });

  const busy = verifying && state === "CREATED";
  const tone =
    orderStatus === "CAPTURED" || orderStatus === "VERIFIED"
      ? "success"
      : orderStatus === "FAILED"
        ? "error"
        : "warning";

  return (
    <AppScreen header={<ScreenHeader title={t("Payment Status")} showBack />}>
      <View style={{ gap: spacing.lg }}>
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
            }}
          >
            <AppText variant="rowTitle">{t("Transaction Confirmation")}</AppText>
            <StatusIndicator label={orderStatus} tone={tone} />
          </View>

          {amountMinor ? (
            <AppText variant="sectionTitle" tabular>
              {formatMinorCurrency(
                amountMinor,
                current?.currency ?? bootstrap?.school.currency ?? "INR",
                formatCurrency,
              )}
            </AppText>
          ) : null}

          <AppText variant="body" tone="secondary">
            {statusMessage}
          </AppText>

          {allowed && (!current || orderStatus === "PENDING" || orderStatus === "CREATED") && (
            <SecondaryButton
              label={t("Check status")}
              disabled={ledger.isFetching || busy}
              onPress={() => void recheck()}
            />
          )}
          {current && !isSandboxMode && orderStatus === "CREATED" && !busy && (
            <SecondaryButton
              label={t("Continue checkout")}
              onPress={() => {
                const base = getMobilePublicEnvironment().portalBaseUrl.replace(/\/$/, "");
                void WebBrowser.openBrowserAsync(
                  base + "/portal/parent/payments?orderId=" + encodeURIComponent(current.id),
                )
                  .then(recheck)
                  .catch((err) =>
                    setResult({
                      id: current.id,
                      status: "CREATED",
                      message: toConciseErrorMessage(err),
                    }),
                  );
              }}
            />
          )}
          {isSandboxMode && orderId && (orderStatus === "CREATED" || orderStatus === "PENDING") ? (
            <View style={{ gap: spacing.sm, paddingTop: 4 }}>
              <AppText variant="micro" tone="secondary">
                {t("SANDBOX TEST CONTROLS (Server-verified only)")}
              </AppText>
              <PrimaryButton
                label={
                  sandboxMutation.isPending ? t("Verifying...") : t("Simulate Paid (Verify Server)")
                }
                loading={sandboxMutation.isPending}
                disabled={sandboxMutation.isPending}
                onPress={() => sandboxMutation.mutate("SUCCEED")}
              />
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <SecondaryButton
                    label={t("Simulate Pending")}
                    compact
                    disabled={sandboxMutation.isPending}
                    onPress={() => sandboxMutation.mutate("PENDING")}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <SecondaryButton
                    label={t("Simulate Failed")}
                    compact
                    disabled={sandboxMutation.isPending}
                    onPress={() => sandboxMutation.mutate("FAIL")}
                  />
                </View>
              </View>
            </View>
          ) : null}
        </SurfaceGroup>

        <PrimaryButton
          label={busy ? t("Checking...") : t("Return to Fees & Receipts")}
          loading={busy}
          onPress={() => router.replace("/(parent)/fees")}
        />
      </View>
    </AppScreen>
  );
}
