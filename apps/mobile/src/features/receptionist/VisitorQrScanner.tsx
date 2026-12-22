import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform, StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions, type BarcodeType } from "expo-camera";
import { AppButton, AppText, SurfaceGroup, TextInputField, useAppTheme } from "@/design-system";
import { useReceptionistLocale } from "./receptionist-locale";

const qrTypes: BarcodeType[] = ["qr"];

export function VisitorQrScanner({
  onScanCode,
  busy = false,
}: {
  onScanCode: (rawContent: string) => void | Promise<void>;
  busy?: boolean;
}) {
  const { t } = useReceptionistLocale();
  const { colors, spacing } = useAppTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const [message, setMessage] = useState("");
  const mounted = useRef(true);
  const handling = useRef(false);
  const last = useRef({ code: "", time: 0 });

  const closeCamera = useCallback(() => {
    setCameraOpen(false);
  }, []);

  useEffect(() => {
    mounted.current = true;
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") closeCamera();
    });
    return () => {
      mounted.current = false;
      sub.remove();
    };
  }, [closeCamera]);

  async function openCamera() {
    setMessage("");
    try {
      const res = permission?.granted ? permission : await requestPermission();
      if (!mounted.current) return;
      if (res.granted) setCameraOpen(true);
      else setMessage("Camera access is off. Use manual pass reference entry below.");
    } catch {
      if (mounted.current) setMessage("Camera unavailable. Enter pass token manually.");
    }
  }

  async function submitCode(raw: string, fromCamera = false) {
    const clean = raw.trim();
    if (!clean) {
      setMessage("Enter a visitor pass reference or scan the QR code.");
      return;
    }
    if (busy || handling.current || !mounted.current) return;
    const now = Date.now();
    if (fromCamera && last.current.code === clean && now - last.current.time < 1500) return;
    last.current = { code: clean, time: now };
    handling.current = true;
    setMessage("");
    if (fromCamera) closeCamera();
    try {
      await onScanCode(clean);
      if (!fromCamera) setManualToken("");
    } finally {
      handling.current = false;
    }
  }

  return (
    <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
      {cameraOpen && permission?.granted ? (
        <View style={{ gap: spacing.sm }}>
          <View style={styles.preview}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: qrTypes }}
              onBarcodeScanned={({ data }) => void submitCode(data, true)}
            />
          </View>
          <AppButton label={t("Cancel")} variant="outline" compact onPress={closeCamera} />
        </View>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          <AppButton
            label={t("Scan Visitor Pass")}
            variant="outline"
            compact
            onPress={() => void openCamera()}
          />
          {permission && !permission.granted && Platform.OS !== "web" ? (
            <AppButton
              label={t("Settings")}
              variant="ghost"
              compact
              onPress={() => void Linking.openSettings()}
            />
          ) : null}
        </View>
      )}

      <TextInputField
        label="Pass Reference / QR Token"
        placeholder="VISITOR:<uuid> or UUID token"
        value={manualToken}
        onChangeText={setManualToken}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <AppButton
        label={t("Verify Pass")}
        loading={busy}
        disabled={busy || !manualToken.trim()}
        onPress={() => void submitCode(manualToken, false)}
      />

      {message ? (
        <AppText variant="micro" color={colors.warningText}>
          {message}
        </AppText>
      ) : null}
    </SurfaceGroup>
  );
}

const styles = StyleSheet.create({
  preview: {
    height: 220,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#0F172A",
  },
});
