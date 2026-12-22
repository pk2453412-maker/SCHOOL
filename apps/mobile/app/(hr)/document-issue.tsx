import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  FilterChip,
  SegmentedControl,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  useIssueEmployeeCertificate,
  useIssueEmployeeIdCard,
} from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CERT_TYPES = [
  "APPOINTMENT_LETTER",
  "JOINING_LETTER",
  "CONFIRMATION_LETTER",
  "EXPERIENCE_CERTIFICATE",
  "RELIEVING_LETTER",
  "PROMOTION_LETTER",
  "SALARY_REVISION_LETTER",
  "EMPLOYMENT_VERIFICATION",
] as const;

export default function HrDocumentIssueScreen() {
  const params = useLocalSearchParams<{ employeeId?: string }>();
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useHrLocale();

  const idCardM = useIssueEmployeeIdCard();
  const certM = useIssueEmployeeCertificate();

  const [mode, setMode] = useState<"ID_CARD" | "CERTIFICATE">("ID_CARD");
  const [employeeId, setEmployeeId] = useState(params.employeeId ?? "");
  const [orientation, setOrientation] = useState<"PORTRAIT" | "LANDSCAPE">("PORTRAIT");
  const [expiresAt, setExpiresAt] = useState("");
  const [includeQr, setIncludeQr] = useState(true);
  const [certType, setCertType] = useState<(typeof CERT_TYPES)[number]>("EMPLOYMENT_VERIFICATION");
  const [signatoryName, setSignatoryName] = useState("");
  const [signatoryTitle, setSignatoryTitle] = useState("Principal");
  const [remarks, setRemarks] = useState("");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const submit = () => {
    if (!UUID_RE.test(employeeId.trim())) {
      setNotice({ text: "Enter a valid Employee UUID.", tone: "error" });
      return;
    }
    if (mode === "ID_CARD") {
      idCardM.mutate(
        {
          employeeId: employeeId.trim(),
          orientation,
          expiresAt: expiresAt.trim() || null,
          includeQrCode: includeQr,
        },
        {
          onSuccess: () => {
            setNotice({ text: "Employee ID card generated cleanly.", tone: "success" });
            setTimeout(() => router.back(), 450);
          },
          onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
        },
      );
    } else {
      if (signatoryName.trim().length < 2 || signatoryTitle.trim().length < 2) {
        setNotice({ text: "Enter signatory name and title.", tone: "error" });
        return;
      }
      certM.mutate(
        {
          employeeId: employeeId.trim(),
          certificateType: certType,
          signatoryName: signatoryName.trim(),
          signatoryTitle: signatoryTitle.trim(),
          remarks: remarks.trim() || null,
          issueImmediately: true,
        },
        {
          onSuccess: () => {
            setNotice({ text: "Employee certificate issued cleanly.", tone: "success" });
            setTimeout(() => router.back(), 450);
          },
          onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
        },
      );
    }
  };

  return (
    <AppScreen header={<AppHeader title={t("Issue Document")} showBack />}>
      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <View style={{ gap: spacing.md }}>
        <SegmentedControl
          options={[
            { value: "ID_CARD", label: t("ID Cards") },
            { value: "CERTIFICATE", label: t("Certificates") },
          ]}
          value={mode}
          onChange={(v) => setMode(v as "ID_CARD" | "CERTIFICATE")}
        />

        <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
          <TextInputField
            label="Employee ID (UUID)"
            value={employeeId}
            onChangeText={setEmployeeId}
            autoCapitalize="none"
            placeholder="Paste UUID or open from Staff Profile"
          />

          {mode === "ID_CARD" ? (
            <>
              <View style={{ flexDirection: "row", gap: spacing.xs }}>
                <FilterChip
                  label="Portrait"
                  selected={orientation === "PORTRAIT"}
                  onPress={() => setOrientation("PORTRAIT")}
                />
                <FilterChip
                  label="Landscape"
                  selected={orientation === "LANDSCAPE"}
                  onPress={() => setOrientation("LANDSCAPE")}
                />
              </View>
              <FilterChip
                label={includeQr ? "QR Verification: ON" : "QR Verification: OFF"}
                selected={includeQr}
                onPress={() => setIncludeQr((v) => !v)}
              />
              <TextInputField
                label="Valid Until (YYYY-MM-DD, optional)"
                value={expiresAt}
                onChangeText={setExpiresAt}
                placeholder="2027-03-31"
              />
            </>
          ) : (
            <>
              <View style={{ gap: spacing.xs }}>
                <AppText variant="micro" tone="secondary">
                  Certificate Type
                </AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  {CERT_TYPES.map((c) => (
                    <FilterChip
                      key={c}
                      label={c.replace(/_/g, " ")}
                      selected={certType === c}
                      onPress={() => setCertType(c)}
                    />
                  ))}
                </View>
              </View>
              <TextInputField
                label={t("Signatory Name")}
                value={signatoryName}
                onChangeText={setSignatoryName}
                placeholder="e.g. Dr. Kavita Sharma"
              />
              <TextInputField
                label={t("Signatory Title")}
                value={signatoryTitle}
                onChangeText={setSignatoryTitle}
                placeholder="Principal / HR Manager"
              />
              <TextInputField
                label="Remarks (optional)"
                value={remarks}
                onChangeText={setRemarks}
              />
            </>
          )}

          <AppButton
            label={mode === "ID_CARD" ? t("Issue ID Card") : t("Issue Certificate")}
            loading={idCardM.isPending || certM.isPending}
            onPress={submit}
          />
        </SurfaceGroup>
      </View>
    </AppScreen>
  );
}
