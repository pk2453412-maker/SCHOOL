import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { ShieldAlert } from "lucide-react-native";
import { MOBILE_ENDPOINTS, type MobileQrKind, type MobileQrVerificationResult } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { BarcodeScanner } from "@/components/forms/media-security-widgets";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  FilterChip,
  ICON_STROKE_WIDTH,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";

const QR_KINDS: MobileQrKind[] = [
  "AUTO",
  "LIBRARY_COPY",
  "ASSET",
  "STUDENT_ID",
  "EMPLOYEE_ID",
  "VISITOR_PASS",
  "GATE_PASS",
];

export default function QrBarcodeScannerScreen() {
  const { colors, spacing } = useAppTheme();
  const [expectedKind, setExpectedKind] = useState<MobileQrKind>("AUTO");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MobileQrVerificationResult | null>(null);
  const [error, setError] = useState<unknown>(null);

  const handleVerify = async (rawContent: string) => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await mobileApi.post<MobileQrVerificationResult>(MOBILE_ENDPOINTS.verifyQr, {
        rawContent,
        expectedKind,
      });
      setResult(res);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen header={<ScreenHeader title="QR Verification" showBack />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {QR_KINDS.map((kind) => (
          <FilterChip
            key={kind}
            label={kind.replace(/_/g, " ")}
            selected={kind === expectedKind}
            onPress={() => setExpectedKind(kind)}
          />
        ))}
      </ScrollView>

      <BarcodeScanner onCodeScanned={(code) => void handleVerify(code)} busy={busy} />

      {error ? <ApiQueryErrorState error={error} /> : null}

      {result ? (
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
            <AppText variant="rowTitle">
              {result.verified ? result.kind.replace(/_/g, " ") : "Unrecognized code"}
            </AppText>
            <StatusIndicator
              label={result.verified ? "Verified" : "Not matched"}
              tone={result.verified ? "success" : "warning"}
            />
          </View>
          {result.notice ? (
            <AppText variant="meta" tone="secondary">
              {result.notice}
            </AppText>
          ) : null}
          {result.record ? (
            <AppText variant="micro" tone="secondary">
              {JSON.stringify(result.record, null, 2)}
            </AppText>
          ) : null}
          {result.requiresStaffIdentityCheck ? (
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, marginTop: spacing.xs }}>
              <ShieldAlert size={18} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />
              <AppText variant="micro" color={colors.error} style={{ flex: 1, lineHeight: 18 }}>
                Staff identity verification required before releasing a student or record.
              </AppText>
            </View>
          ) : null}
        </SurfaceGroup>
      ) : null}
    </AppScreen>
  );
}
