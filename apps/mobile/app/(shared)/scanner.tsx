import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Receipt, ShieldAlert } from "lucide-react-native";
import { MOBILE_ENDPOINTS, type MobileQrKind, type MobileQrVerificationResult } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { BarcodeScanner } from "@/components/forms/media-security-widgets";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  AppText,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

const QR_KINDS: MobileQrKind[] = [
  "AUTO",
  "LIBRARY_COPY",
  "ASSET",
  "STUDENT_ID",
  "EMPLOYEE_ID",
  "VISITOR_PASS",
  "GATE_PASS",
];

function formatRecordEntries(record: Record<string, unknown>): Array<{ label: string; value: string }> {
  return Object.entries(record)
    .filter(([, val]) => val !== null && val !== undefined && val !== "" && typeof val !== "object")
    .slice(0, 12)
    .map(([key, val]) => ({
      label: key
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/_/g, " ")
        .replace(/^./, (ch) => ch.toUpperCase()),
      value: String(val),
    }));
}

export default function QrBarcodeScannerScreen() {
  const { colors, spacing } = useAppTheme();
  const router = useRouter();
  const caps = useMobileCapabilities();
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

  const fields =
    result?.record && typeof result.record === "object"
      ? formatRecordEntries(result.record as Record<string, unknown>)
      : [];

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
        <View style={{ gap: spacing.md }}>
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
            {result.requiresStaffIdentityCheck ? (
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, marginTop: spacing.xs }}>
                <ShieldAlert size={18} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="micro" color={colors.error} style={{ flex: 1, lineHeight: 18 }}>
                  Staff identity verification required before releasing a student or record.
                </AppText>
              </View>
            ) : null}
          </SurfaceGroup>

          {fields.length > 0 ? (
            <SurfaceGroup>
              {fields.map((field, idx, arr) => (
                <ListRow
                  key={field.label}
                  title={field.label}
                  trailing={
                    <AppText variant="bodyMedium" tabular numberOfLines={2} style={{ maxWidth: "56%", textAlign: "right" }}>
                      {field.value}
                    </AppText>
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          ) : null}

          {result.verified &&
          result.kind === "STUDENT_ID" &&
          caps.canViewFinanceDashboard &&
          typeof result.record === "object" &&
          result.record !== null &&
          (() => {
            const rec = result.record as Record<string, unknown>;
            const sid = typeof rec.studentId === "string" ? rec.studentId : typeof rec.id === "string" ? rec.id : null;
            return sid ? (
              <AppButton
                label="Open Fee Ledger"
                icon={<Receipt size={16} color="#FFFFFF" strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() =>
                  router.push({
                    pathname: "/(leadership)/finance/ledger/[studentId]",
                    params: { studentId: sid },
                  } as never)
                }
              />
            ) : null;
          })()}
        </View>
      ) : null}
    </AppScreen>
  );
}
