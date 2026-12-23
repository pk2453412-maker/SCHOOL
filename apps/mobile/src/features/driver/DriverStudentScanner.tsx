import React, { useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { AppButton, AppText, ConfirmationDialog, TextInputField } from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";

export function DriverStudentScanner({
  tripId,
  stopId,
  onStudent,
}: {
  tripId: string;
  stopId: string;
  onStudent: (student: { id: string; name: string }) => void;
}) {
  const { language } = useAppLocale();
  const tr = (en: string, hi: string) => (language === "hi" ? hi : en);
  const [permission, requestPermission] = useCameraPermissions();
  const [confirmStopped, setConfirmStopped] = useState(false);
  const [open, setOpen] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [lastScannedName, setLastScannedName] = useState<string | null>(null);
  const [error, setError] = useState("");
  const scanning = useRef(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        setOpen(false);
        setTorchOn(false);
        request.current?.abort();
      }
    });
    return () => {
      sub.remove();
      request.current?.abort();
    };
  }, []);

  async function openCamera() {
    setConfirmStopped(false);
    setError("");
    setLastScannedName(null);
    try {
      if (permission?.granted || (await requestPermission()).granted) setOpen(true);
      else
        setError(
          tr(
            "Camera denied. Use manual ID lookup or attendance buttons.",
            "कैमरा अनुमति नहीं मिली। मैन्युअल कोड या उपस्थिति बटन उपयोग करें।",
          ),
        );
    } catch {
      setError(
        tr(
          "Camera unavailable. Use manual ID lookup or attendance buttons.",
          "कैमरा उपलब्ध नहीं है। मैन्युअल कोड या उपस्थिति बटन उपयोग करें।",
        ),
      );
    }
  }

  async function scan(rawCode: string) {
    const code = rawCode.trim();
    if (!code || scanning.current) return;
    scanning.current = true;
    setOpen(false);
    setTorchOn(false);
    setError("");
    const controller = new AbortController();
    request.current = controller;
    try {
      const normalized = code.startsWith("STUDENT:") ? code : `STUDENT:${code}`;
      const student = await mobileApi.post<{ id: string; name: string }>(
        "/api/v1/school/transport/driver/trips/" + tripId + "/student-card",
        { code: normalized, stopId },
        { signal: controller.signal },
      );
      if (!controller.signal.aborted) {
        setLastScannedName(student.name);
        setManualCode("");
        onStudent(student);
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(toConciseErrorMessage(cause));
    } finally {
      scanning.current = false;
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <ConfirmationDialog
        visible={confirmStopped}
        title={tr("Open student QR scanner", "विद्यार्थी QR स्कैन करें")}
        message={tr(
          "Confirm the vehicle is safely stopped before opening the camera.",
          "कैमरा खोलने से पहले वाहन सुरक्षित रूप से रोकें।",
        )}
        onCancel={() => setConfirmStopped(false)}
        onConfirm={() => void openCamera()}
      />
      {open ? (
        <>
          <View style={{ height: 220, overflow: "hidden", borderRadius: 12 }}>
            <CameraView
              style={StyleSheet.absoluteFill}
              enableTorch={torchOn}
              barcodeScannerSettings={{ barcodeTypes: ["qr", "code128", "code39"] }}
              onBarcodeScanned={({ data }) => void scan(data)}
              onMountError={() => {
                setOpen(false);
                setTorchOn(false);
                setError(
                  tr(
                    "Camera unavailable. Use manual code or attendance buttons.",
                    "कैमरा उपलब्ध नहीं है। मैन्युअल कोड या उपस्थिति उपयोग करें।",
                  ),
                );
              }}
            />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <AppButton
                label={torchOn ? tr("Flashlight Off", "फ्लैशलाइट बंद") : tr("Flashlight On", "फ्लैशलाइट चालू")}
                variant="outline"
                onPress={() => setTorchOn((prev) => !prev)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppButton
                label={tr("Close camera", "कैमरा बंद करें")}
                variant="secondary"
                onPress={() => {
                  setOpen(false);
                  setTorchOn(false);
                }}
              />
            </View>
          </View>
        </>
      ) : (
        <View style={{ gap: 8 }}>
          <AppButton
            label={tr("Scan student QR / Card", "विद्यार्थी QR / कार्ड स्कैन करें")}
            onPress={() => setConfirmStopped(true)}
          />
          <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
            <View style={{ flex: 1 }}>
              <TextInputField
                label={tr("Manual QR / Card Code", "मैन्युअल QR / कार्ड कोड")}
                value={manualCode}
                onChangeText={setManualCode}
                placeholder="STUDENT:..."
              />
            </View>
            <AppButton
              label={tr("Verify", "जाँचें")}
              variant="outline"
              disabled={manualCode.trim().length < 6}
              onPress={() => void scan(manualCode)}
            />
          </View>
        </View>
      )}
      {lastScannedName ? (
        <AppText variant="body" accessibilityLiveRegion="polite">
          {tr(`Verified: ${lastScannedName}`, `सत्यापित: ${lastScannedName}`)}
        </AppText>
      ) : null}
      {error ? <AppText accessibilityRole="alert">{error}</AppText> : null}
    </View>
  );
}
