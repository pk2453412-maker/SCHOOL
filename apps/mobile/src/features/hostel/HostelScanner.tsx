import React, { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { AppButton, AppText } from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";

export function HostelScanner({
  hostelId,
  onResident,
}: {
  hostelId: string;
  onResident: (allocationId: string) => void;
}) {
  const { language } = useAppLocale();
  const tr = (en: string, hi: string) => (language === "hi" ? hi : en);
  const [permission, requestPermission] = useCameraPermissions();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const scanning = useRef(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        setOpen(false);
        controller.current?.abort();
      }
    });
    return () => {
      listener.remove();
      controller.current?.abort();
    };
  }, []);
  async function scan(code: string) {
    if (scanning.current) return;
    scanning.current = true;
    setOpen(false);
    setError("");
    const request = new AbortController();
    controller.current = request;
    try {
      const result = await mobileApi.post<{ allocationId: string }>(
        "/api/v1/school/hostel/workspace/student-card",
        { hostelId, code },
        { signal: request.signal },
      );
      if (!request.signal.aborted) onResident(result.allocationId);
    } catch (e) {
      if (!request.signal.aborted) setError(toConciseErrorMessage(e));
    } finally {
      scanning.current = false;
    }
  }
  return (
    <View style={{ gap: 8 }}>
      {open ? (
        <>
          <CameraView
            style={{ height: 240 }}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={({ data }) => void scan(data)}
            onMountError={() => {
              setOpen(false);
              setError(
                tr(
                  "Camera unavailable. Select a resident manually.",
                  "कैमरा उपलब्ध नहीं है। निवासी मैन्युअल चुनें।",
                ),
              );
            }}
          />
          <AppButton label={tr("Close camera", "कैमरा बंद करें")} onPress={() => setOpen(false)} />
        </>
      ) : (
        <AppButton
          label={tr("Scan student QR", "विद्यार्थी QR स्कैन करें")}
          onPress={() => {
            void (async () => {
              try {
                if (permission?.granted || (await requestPermission()).granted) setOpen(true);
                else
                  setError(
                    tr(
                      "Camera permission denied. Manual attendance is available.",
                      "कैमरा अनुमति नहीं मिली। मैन्युअल उपस्थिति उपलब्ध है।",
                    ),
                  );
              } catch {
                setError(tr("Camera unavailable", "कैमरा उपलब्ध नहीं है"));
              }
            })();
          }}
        />
      )}
      <AppText tone="secondary">
        {tr(
          "A scan identifies the resident. Confirm attendance separately; it never authorizes departure.",
          "स्कैन निवासी की पहचान करता है। उपस्थिति अलग से दर्ज करें; यह प्रस्थान की अनुमति नहीं देता।",
        )}
      </AppText>
      {error ? <AppText accessibilityRole="alert">{error}</AppText> : null}
    </View>
  );
}
