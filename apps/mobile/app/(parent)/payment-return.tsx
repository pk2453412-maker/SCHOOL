import React, { useEffect, useState } from "react";
import { Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function ParentPaymentReturnScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { orderId, provider } = useLocalSearchParams<{
    orderId?: string;
    provider?: "RAZORPAY" | "CASHFREE";
  }>();
  const [status, setStatus] = useState("Verifying transaction with backend server...");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!orderId || !provider) {
      setStatus("Returned from hosted checkout. Open Fees to refresh verified receipts.");
      return;
    }
    setLoading(true);
    void mobileApi
      .post<{ status: string }>("/api/v1/school/payments/verify", { orderId, provider })
      .then((res) => setStatus(`Authoritative server payment status: ${res.status}`))
      .catch((err) =>
        setStatus(
          err instanceof MobileApiError
            ? err.message
            : "Verification pending. Check Fees ledger shortly.",
        ),
      )
      .finally(() => setLoading(false));
  }, [orderId, provider]);

  return (
    <AppScreen header={<AppHeader title="Payment Verification" showBack />}>
      <AppCard
        title="Server Confirmation"
        subtitle="Receipts are displayed only after backend provider verification."
      >
        <Text style={{ fontSize: 14, color: colors.text }}>{status}</Text>
        <AppButton
          label={loading ? "Checking status..." : "Return to Fee Ledger"}
          loading={loading}
          onPress={() => router.replace("/(parent)/fees")}
        />
      </AppCard>
    </AppScreen>
  );
}
