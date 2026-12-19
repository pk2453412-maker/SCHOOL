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
  const { orderId, provider, sandbox, amountMinor } = useLocalSearchParams<{
    orderId?: string;
    provider?: "RAZORPAY" | "CASHFREE";
    sandbox?: string;
    amountMinor?: string;
  }>();

  const [statusMessage, setStatusMessage] = useState(
    sandbox === "1"
      ? t("Sandbox payment order created. Choose a server-verified test outcome below.")
      : t("Verifying transaction with school server..."),
  );
  const [orderStatus, setOrderStatus] = useState<string>(sandbox === "1" ? "CREATED" : "CHECKING");
  const [verifying, setVerifying] = useState(false);

  const isSandboxMode = sandbox === "1";

  useEffect(() => {
    if (!orderId || !provider || isSandboxMode) {
      if (!orderId && !isSandboxMode) {
        setOrderStatus("UNKNOWN");
        setStatusMessage(t("Returned from checkout. Check Fees to view verified receipts."));
      }
      return;
    }
    setVerifying(true);
    void mobileApi
      .post<{ id: string; status: string }>(MOBILE_ENDPOINTS.parentFeeVerify, {
        orderId,
        provider,
      })
      .then((res) => {
        setOrderStatus(res.status);
        setStatusMessage(`${t("Server verification status")}: ${res.status}`);
        void qc.invalidateQueries({ queryKey: ["parent-fee-ledger"] });
        void qc.invalidateQueries({ queryKey: ["parent-documents"] });
        void qc.invalidateQueries({ queryKey: ["parent-dashboard"] });
      })
      .catch((err) => {
        setOrderStatus("PENDING");
        setStatusMessage(toConciseErrorMessage(err));
      })
      .finally(() => setVerifying(false));
  }, [orderId, provider, isSandboxMode, qc, t]);

  const sandboxMutation = useMutation({
    mutationFn: (outcome: "SUCCEED" | "FAIL" | "PENDING") =>
      mobileApi.post<{ id: string; status: string; providerPaymentId?: string }>(
        MOBILE_ENDPOINTS.parentFeeSandbox,
        { orderId: orderId!, outcome },
      ),
    onSuccess: (res, outcome) => {
      setOrderStatus(res.status);
      setStatusMessage(
        outcome === "SUCCEED"
          ? t("Sandbox payment verified by server and official receipt generated.")
          : outcome === "FAIL"
            ? t("Sandbox payment marked FAILED by server.")
            : t("Payment remains PENDING on server."),
      );
      void qc.invalidateQueries({ queryKey: ["parent-fee-ledger"] });
      void qc.invalidateQueries({ queryKey: ["parent-documents"] });
      void qc.invalidateQueries({ queryKey: ["parent-dashboard"] });
    },
    onError: (err) => {
      setStatusMessage(toConciseErrorMessage(err));
    },
  });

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
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <AppText variant="rowTitle">{t("Transaction Confirmation")}</AppText>
            <StatusIndicator label={orderStatus} tone={tone} />
          </View>

          {amountMinor ? (
            <AppText variant="sectionTitle" tabular>
              {formatMinorCurrency(amountMinor, bootstrap?.school.currency ?? "INR", formatCurrency)}
            </AppText>
          ) : null}

          <AppText variant="body" tone="secondary">
            {statusMessage}
          </AppText>

          {isSandboxMode && orderId && orderStatus !== "CAPTURED" && orderStatus !== "FAILED" ? (
            <View style={{ gap: spacing.sm, paddingTop: 4 }}>
              <AppText variant="micro" tone="secondary">
                {t("SANDBOX TEST CONTROLS (Server-verified only)")}
              </AppText>
              <PrimaryButton
                label={sandboxMutation.isPending ? t("Verifying...") : t("Simulate Paid (Verify Server)")}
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
          label={verifying ? t("Checking...") : t("Return to Fees & Receipts")}
          loading={verifying}
          onPress={() => router.replace("/(parent)/fees")}
        />
      </View>
    </AppScreen>
  );
}
