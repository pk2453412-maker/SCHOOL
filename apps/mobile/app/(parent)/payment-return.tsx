import React, { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { mobileApi, MobileApiError } from "@/api/session-client";
import {
  AppScreen,
  AppText,
  PrimaryButton,
  ScreenHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";

export default function ParentPaymentReturnScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { orderId, provider } = useLocalSearchParams<{
    orderId?: string;
    provider?: "RAZORPAY" | "CASHFREE";
  }>();
  const [status, setStatus] = useState("Verifying transaction with backend...");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!orderId || !provider) {
      setStatus("Returned from checkout. Check Fees to view verified receipts.");
      return;
    }
    setLoading(true);
    void mobileApi
      .post<{ status: string }>("/api/v1/school/payments/verify", { orderId, provider })
      .then((res) => setStatus(`Verified payment status: ${res.status}`))
      .catch((err) =>
        setStatus(
          err instanceof MobileApiError
            ? err.message
            : "Verification pending. Check Fees shortly.",
        ),
      )
      .finally(() => setLoading(false));
  }, [orderId, provider]);

  return (
    <AppScreen header={<ScreenHeader title="Payment status" showBack />}>
      <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
        <AppText variant="rowTitle">Confirmation</AppText>
        <AppText variant="body" tone="secondary">
          {status}
        </AppText>
        <PrimaryButton
          label={loading ? "Checking..." : "Back to fees"}
          loading={loading}
          onPress={() => router.replace("/(parent)/fees")}
        />
      </SurfaceGroup>
    </AppScreen>
  );
}
