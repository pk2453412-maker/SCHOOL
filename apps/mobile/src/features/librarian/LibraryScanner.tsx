import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform, StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions, type BarcodeType } from "expo-camera";
import { useFocusEffect } from "expo-router";
import { AppButton, AppText, SurfaceGroup, TextInputField, useAppTheme } from "@/design-system";
import { useLibraryLocale } from "./library-locale";
import { normalizeLibraryScan, type LibraryScanKind } from "./scan-input";

const bookTypes: BarcodeType[] = ["qr", "ean13", "ean8", "upc_a", "upc_e", "code128", "code39"];
const cardTypes: BarcodeType[] = ["qr"];

export function LibraryScanner({
  kind,
  onCode,
  busy = false,
  continuous = false,
}: {
  kind: LibraryScanKind;
  onCode: (code: string) => void | Promise<void>;
  busy?: boolean;
  continuous?: boolean;
}) {
  const { t } = useLibraryLocale();
  const { colors, spacing } = useAppTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [camera, setCamera] = useState(false);
  const [torch, setTorch] = useState(false);
  const [input, setInput] = useState("");
  const [message, setMessage] = useState("");
  const live = useRef(false);
  const requesting = useRef(false);
  const handling = useRef(false);
  const last = useRef({ code: "", time: 0 });
  const close = useCallback(() => {
    setCamera(false);
    setTorch(false);
  }, []);

  useFocusEffect(useCallback(() => {
    live.current = true;
    return () => {
      live.current = false;
      close();
    };
  }, [close]));
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") close();
    });
    return () => listener.remove();
  }, [close]);

  async function open() {
    if (requesting.current) return;
    requesting.current = true;
    setMessage("");
    try {
      const result = permission?.granted ? permission : await requestPermission();
      if (!live.current) return;
      if (result.granted) setCamera(true);
      else setMessage("Camera access is off. Use manual entry or change device settings.");
    } catch {
      if (live.current) setMessage("Camera unavailable. Use manual entry.");
    } finally {
      requesting.current = false;
    }
  }

  async function submit(raw: string, fromCamera = false) {
    if (busy || handling.current || !live.current) return;
    const code = normalizeLibraryScan(raw, kind);
    if (!code) {
      setMessage(kind === "card" ? "Scan an official student card." : "Check the code and try again.");
      return;
    }
    const now = Date.now();
    if (fromCamera && last.current.code === code && now - last.current.time < 1600) return;
    last.current = { code, time: now };
    handling.current = true;
    setMessage("");
    if (!continuous) close();
    if (!fromCamera) setInput("");
    try {
      await onCode(code);
    } finally {
      handling.current = false;
    }
  }

  return (
    <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
      {camera && permission?.granted ? (
        <>
          <View style={styles.preview}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torch}
              barcodeScannerSettings={{ barcodeTypes: kind === "card" ? cardTypes : bookTypes }}
              onBarcodeScanned={({ data }) => void submit(data, true)}
              onMountError={() => {
                close();
                setMessage("Camera unavailable. Use manual entry.");
              }}
            />
            <View pointerEvents="none" style={styles.frame} />
          </View>
          {Platform.OS === "android" ? <AppButton variant="outline" label={t(torch ? "Torch off" : "Torch on")} onPress={() => setTorch(!torch)} /> : null}
          <AppButton variant="secondary" label={t("Close camera")} onPress={close} />
        </>
      ) : <AppButton label={t("Open camera")} disabled={busy} onPress={() => void open()} />}
      {!permission?.canAskAgain && permission && !permission.granted && Platform.OS !== "web" ? (
        <AppButton variant="outline" label={t("Device settings")} onPress={() => void Linking.openSettings().catch(() => setMessage("Open the app permissions in device settings."))} />
      ) : null}
      {kind !== "card" ? (
        <>
          <TextInputField
            label={t(kind === "isbn" ? "ISBN" : "Barcode or accession number")}
            value={input}
            onChangeText={setInput}
            autoCorrect={false}
            autoCapitalize="characters"
            maxLength={104}
          />
          <AppButton variant="secondary" label={t(continuous ? "Add observation" : "Look up")} disabled={!input.trim()} loading={busy} onPress={() => void submit(input)} />
        </>
      ) : null}
      {message ? <AppText accessibilityRole="alert" color={colors.error} variant="body">{t(message)}</AppText> : null}
    </SurfaceGroup>
  );
}

const styles = StyleSheet.create({
  preview: { height: 220, borderRadius: 12, overflow: "hidden", backgroundColor: "#101014", alignItems: "center", justifyContent: "center" },
  frame: { width: "76%", height: "58%", borderColor: "#fff", borderWidth: 2, borderRadius: 10 },
});
