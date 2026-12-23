import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useNetInfo } from "@react-native-community/netinfo";
import { QrCode } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { verifyAdmitCardQrToken, type AdmitCardVerificationState } from "@arclivo/examinations/controller";
import {
  AppButton,
  AppText,
  ICON_STROKE_WIDTH,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useExamStrings } from "./exams-locale";

export function ExamScanner({
  examinationId,
  onVerifiedCandidate,
}: {
  examinationId: string;
  onVerifiedCandidate?: (info: { cardNumber: string; studentName: string; examRollNumber: string }) => void;
}) {
  const { colors, spacing } = useAppTheme();
  const strings = useExamStrings();
  const isOnline = useNetInfo().isConnected !== false;
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [state, setState] = useState<AdmitCardVerificationState>("VERIFICATION_PENDING");
  const [message, setMessage] = useState("");
  const scanningRef = useRef(false);

  useEffect(() => {
    if (!isOnline) {
      setState("NETWORK_UNAVAILABLE");
      setMessage(
        strings.tr(
          "Network unavailable. Proceed with authorized manual candidate verification without denying entry.",
          "नेटवर्क उपलब्ध नहीं है। बिना छात्र को रोके अधिकृत मैनुअल जाँच करें।",
        ),
      );
    }
  }, [isOnline, strings]);

  async function verifyReference(raw: string) {
    const code = raw.trim();
    if (!code || scanningRef.current) return;
    scanningRef.current = true;
    try {
      if (!isOnline) {
        const offlineRes = verifyAdmitCardQrToken({
          scannedCode: code,
          expectedExaminationId: examinationId,
          isOffline: true,
        });
        setState(offlineRes.state);
        setMessage(offlineRes.message);
        return;
      }

      const res = await mobileApi.post<{
        kind: string;
        verified: boolean;
        record?: {
          cardNumber: string;
          examinationId: string;
          examRollNumber: string;
          studentName: string;
          revokedAt: string | null;
        };
      }>(MOBILE_ENDPOINTS.verifyQr, {
        rawContent: code.includes(":") ? code : `ADMIT:${code}`,
        expectedKind: "ADMIT_CARD",
      });

      const outcome = verifyAdmitCardQrToken({
        scannedCode: code,
        expectedExaminationId: examinationId,
        record: res.record
          ? {
              examinationId: res.record.examinationId,
              cardNumber: res.record.cardNumber,
              revokedAt: res.record.revokedAt,
              eligible: res.verified,
            }
          : null,
      });
      setState(outcome.state);
      setMessage(outcome.message);
      if (outcome.state === "VALID" && res.record) {
        onVerifiedCandidate?.({
          cardNumber: res.record.cardNumber,
          studentName: res.record.studentName,
          examRollNumber: res.record.examRollNumber,
        });
      }
    } catch (e) {
      setState("REGISTRATION_UNAVAILABLE");
      setMessage(toConciseErrorMessage(e));
    } finally {
      scanningRef.current = false;
    }
  }

  const tone =
    state === "VALID"
      ? "success"
      : state === "CANCELLED_DOCUMENT" || state === "INCORRECT_EXAMINATION"
        ? "error"
        : "warning";

  return (
    <SurfaceGroup style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <QrCode size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
          <AppText variant="rowTitle">{strings.tr("Admit Card QR Verification", "प्रवेश पत्र QR सत्यापन")}</AppText>
        </View>
        <StatusIndicator label={state.replace(/_/g, " ")} tone={tone} />
      </View>

      {cameraOpen && permission?.granted ? (
        <View style={{ height: 180, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: colors.border }}>
          <CameraView
            style={{ flex: 1 }}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={(event) => {
              void verifyReference(event.data);
              setCameraOpen(false);
            }}
          />
        </View>
      ) : null}

      <TextInputField
        label={strings.tr("Admit Card / Roll Reference", "प्रवेश पत्र / अनुक्रमांक संदर्भ")}
        value={manualCode}
        onChangeText={setManualCode}
        placeholder="AC-2027-0001"
      />
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <AppButton
          label={strings.tr("Verify Reference", "संदर्भ सत्यापित करें")}
          onPress={() => void verifyReference(manualCode)}
        />
        <AppButton
          label={cameraOpen ? strings.tr("Close Camera", "कैमरा बंद करें") : strings.tr("Scan QR", "QR स्कैन करें")}
          variant="secondary"
          onPress={async () => {
            if (!permission?.granted) {
              const perm = await requestPermission();
              if (!perm.granted) {
                setState("ADDITIONAL_REVIEW_REQUIRED");
                setMessage(strings.tr("Camera permission denied; use manual verification.", "कैमरा अनुमति अस्वीकृत; मैनुअल जाँच उपयोग करें।"));
                return;
              }
            }
            setCameraOpen((prev) => !prev);
          }}
        />
      </View>
      {message ? (
        <AppText variant="micro" color={tone === "error" ? "error" : "secondary"}>
          {message}
        </AppText>
      ) : null}
    </SurfaceGroup>
  );
}
