import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ShieldAlert } from "lucide-react-native";
import { MOBILE_ENDPOINTS, type MobileQrKind, type MobileQrVerificationResult } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { BarcodeScanner } from "@/components/forms/media-security-widgets";
import { AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppTheme } from "@/theme/ThemeProvider";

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
  const { colors, radius } = useAppTheme();
  const [expectedKind, setExpectedKind] = useState<MobileQrKind>("AUTO");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MobileQrVerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      setError(err instanceof MobileApiError ? err.message : "Could not verify scanned identifier.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen header={<AppHeader title="QR & Barcode Verification" showBack />}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {QR_KINDS.map((kind) => {
          const active = kind === expectedKind;
          return (
            <Pressable
              key={kind}
              onPress={() => setExpectedKind(kind)}
              style={{
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.border,
                backgroundColor: active ? colors.accentSoft : colors.card,
                borderRadius: radius.pill,
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: "700", color: active ? colors.accent : colors.text }}>
                {kind.replace(/_/g, " ")}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <BarcodeScanner onCodeScanned={(code) => void handleVerify(code)} busy={busy} />

      {error ? (
        <AppCard title="Verification Blocked">
          <Text style={{ fontSize: 13, color: colors.danger }}>{error}</Text>
        </AppCard>
      ) : null}

      {result ? (
        <AppCard
          title={result.verified ? `Verified: ${result.kind}` : "Not Recognized"}
          subtitle={result.notice ?? `Verification type: ${result.kind}`}
        >
          <Text style={{ fontSize: 13, color: colors.text, fontWeight: "600" }}>
            {result.record ? JSON.stringify(result.record, null, 2) : "No matching school record found."}
          </Text>
          {result.requiresStaffIdentityCheck ? (
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 4 }}>
              <ShieldAlert size={18} color={colors.danger} />
              <Text style={{ flex: 1, fontSize: 12, color: colors.danger, lineHeight: 18 }}>
                Child Safeguarding Notice: QR possession alone NEVER authorizes child release or confidential record disclosure. Staff must complete authorized identity verification.
              </Text>
            </View>
          ) : null}
        </AppCard>
      ) : null}
    </AppScreen>
  );
}
