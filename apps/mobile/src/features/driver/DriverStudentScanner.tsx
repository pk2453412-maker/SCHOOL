import React, { useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { AppButton, AppText, ConfirmationDialog } from "@/design-system";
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
  const [error, setError] = useState("");
  const scanning = useRef(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        setOpen(false);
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
    try {
      if (permission?.granted || (await requestPermission()).granted) setOpen(true);
      else
        setError(
          tr(
            "Camera denied. Use manual attendance.",
            "कैमरा अनुमति नहीं मिली। मैन्युअल उपस्थिति उपयोग करें।",
          ),
        );
    } catch {
      setError(
        tr(
          "Camera unavailable. Use manual attendance.",
          "कैमरा उपलब्ध नहीं है। मैन्युअल उपस्थिति उपयोग करें।",
        ),
      );
    }
  }

  async function scan(code: string) {
    if (scanning.current) return;
    scanning.current = true;
    setOpen(false);
    const controller = new AbortController();
    request.current = controller;
    try {
      const student = await mobileApi.post<{ id: string; name: string }>(
        "/api/v1/school/transport/driver/trips/" + tripId + "/student-card",
        { code, stopId },
        { signal: controller.signal },
      );
      if (!controller.signal.aborted) onStudent(student);
    } catch (cause) {
      if (!controller.signal.aborted) setError(toConciseErrorMessage(cause));
    } finally {
      scanning.current = false;
    }
  }

  return (
    <View>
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
          <View style={{ height: 220, overflow: "hidden" }}>
            <CameraView
              style={StyleSheet.absoluteFill}
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }) => void scan(data)}
              onMountError={() => {
                setOpen(false);
                setError(
                  tr(
                    "Camera unavailable. Use manual attendance.",
                    "कैमरा उपलब्ध नहीं है। मैन्युअल उपस्थिति उपयोग करें।",
                  ),
                );
              }}
            />
          </View>
          <AppButton label={tr("Close camera", "कैमरा बंद करें")} onPress={() => setOpen(false)} />
        </>
      ) : (
        <AppButton
          label={tr("Scan student QR", "विद्यार्थी QR स्कैन करें")}
          onPress={() => setConfirmStopped(true)}
        />
      )}
      {error ? <AppText accessibilityRole="alert">{error}</AppText> : null}
    </View>
  );
}
