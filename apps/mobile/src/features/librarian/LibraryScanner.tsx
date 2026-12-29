import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform, Pressable, StyleSheet, View } from "react-native";
import { ScanLine, Flashlight, X } from "lucide-react-native";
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
  const generation = useRef(0);
  const close = useCallback(() => {
    generation.current++;
    setCamera(false);
    setTorch(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      live.current = true;
      return () => {
        live.current = false;
        close();
      };
    }, [close]),
  );
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") close();
    });
    return () => listener.remove();
  }, [close]);

  async function open() {
    if (requesting.current || busy) return;
    const current = generation.current;
    requesting.current = true;
    setMessage("");
    try {
      const result = permission?.granted ? permission : await requestPermission();
      if (!live.current || current !== generation.current) return;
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
      setMessage(
        kind === "card" ? "Scan an official student card." : "Check the code and try again.",
      );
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
    <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm, borderRadius: 17 }}>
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
            <View pointerEvents="none" style={styles.frame}>
              <View style={styles.line} />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Close camera")}
              onPress={close}
              style={[styles.icon, { right: 10 }]}
            >
              <X size={21} color="white" />
            </Pressable>
            {Platform.OS === "android" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(torch ? "Torch off" : "Torch on")}
                onPress={() => setTorch(!torch)}
                style={[styles.icon, { left: 10 }]}
              >
                <Flashlight size={21} color={torch ? "#66ffab" : "white"} />
              </Pressable>
            ) : null}
            <View style={styles.caption}>
              <AppText variant="body" color="white">
                {t(
                  kind === "card"
                    ? "Scan an official student card."
                    : "Align the barcode inside the frame",
                )}
              </AppText>
            </View>
          </View>
        </>
      ) : (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={styles.preview}
          onPress={() => void open()}
        >
          <ScanLine size={52} color="#d3f5e4" strokeWidth={1.4} />
          <View style={styles.caption}>
            <AppText variant="body" color="white">
              {t("Open camera")}
            </AppText>
          </View>
        </Pressable>
      )}
      {!permission?.canAskAgain && permission && !permission.granted && Platform.OS !== "web" ? (
        <AppButton
          variant="outline"
          label={t("Device settings")}
          onPress={() =>
            void Linking.openSettings().catch(() =>
              setMessage("Open the app permissions in device settings."),
            )
          }
        />
      ) : null}
      {kind !== "card" ? (
        <>
          <View style={{ alignItems: "center" }}>
            <AppText variant="body" tone="secondary">
              {t("or enter manually")}
            </AppText>
          </View>
          <TextInputField
            label={t(kind === "isbn" ? "ISBN" : "Barcode or accession number")}
            value={input}
            onChangeText={setInput}
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => void submit(input)}
            editable={!busy}
            autoCapitalize="characters"
            maxLength={104}
          />
          <Pressable
            accessibilityRole="button"
            disabled={!input.trim() || busy}
            style={{
              borderRadius: 17,
              alignItems: "center",
              padding: 15,
              backgroundColor: "#145a46",
              opacity: !input.trim() || busy ? 0.55 : 1,
            }}
            onPress={() => void submit(input)}
          >
            <AppText color="#ffffff" variant="body">
              {t(
                busy
                  ? "Checking…"
                  : continuous
                    ? "Add observation"
                    : kind === "isbn"
                      ? "Look up"
                      : "Find copy",
              )}
            </AppText>
          </Pressable>
        </>
      ) : null}
      {message ? (
        <AppText accessibilityRole="alert" color={colors.error} variant="body">
          {t(message)}
        </AppText>
      ) : null}
    </SurfaceGroup>
  );
}

const styles = StyleSheet.create({
  preview: {
    height: 230,
    borderRadius: 17,
    overflow: "hidden",
    backgroundColor: "#143c32",
    alignItems: "center",
    justifyContent: "center",
  },
  frame: {
    width: "79%",
    height: "48%",
    borderColor: "#bdffda",
    borderWidth: 2,
    borderRadius: 17,
    justifyContent: "center",
  },
  line: { height: 2, backgroundColor: "#62ff9d" },
  icon: {
    position: "absolute",
    top: 8,
    borderRadius: 24,
    backgroundColor: "#102e28bd",
    padding: 12,
  },
  caption: {
    position: "absolute",
    bottom: 10,
    backgroundColor: "#102e28db",
    borderRadius: 17,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
});
