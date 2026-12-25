import React, { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { QrCode, ShieldCheck } from "lucide-react-native";
import {
  AppButton,
  AppText,
  FilterChip,
  ICON_STROKE_WIDTH,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { useNetInfo } from "@react-native-community/netinfo";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useHostelStrings } from "./hostel-locale";

export type QrScannerState =
  | "READY"
  | "SCANNING"
  | "STUDENT_FOUND"
  | "RECORDED"
  | "ALREADY_RECORDED"
  | "NOT_ASSIGNED"
  | "INVALID_QR"
  | "SESSION_CLOSED"
  | "CAMERA_DENIED"
  | "OFFLINE";

export interface ScannedResidentInfo {
  allocationId: string;
  studentId?: string;
  studentName?: string;
  admissionNumber?: string;
  roomNumber?: string;
  bedCode?: string;
  code: string;
}

export function HostelScanner({
  hostelId,
  onResident,
  recordedAllocationIds = [],
  sessionClosed = false,
  onManualLookup,
}: {
  hostelId: string;
  onResident: (allocationId: string, info?: ScannedResidentInfo) => void;
  recordedAllocationIds?: string[];
  sessionClosed?: boolean;
  onManualLookup?: () => void;
}) {
  const { colors, spacing } = useAppTheme();
  const strings = useHostelStrings();
  const isOnline = useNetInfo().isConnected !== false;
  const [permission, requestPermission] = useCameraPermissions();
  const [open, setOpen] = useState(false);
  const [continuousMode, setContinuousMode] = useState(false);
  const [state, setState] = useState<QrScannerState>(isOnline ? "READY" : "OFFLINE");
  const [error, setError] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [lastFound, setLastFound] = useState<ScannedResidentInfo | null>(null);
  const [scanHistory, setScanHistory] = useState<Array<{ code: string; name: string; status: string; at: string }>>([]);

  const scanning = useRef(false);
  const seenCodes = useRef<Set<string>>(new Set());
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    const listener = AppState.addEventListener("change", (next) => {
      if (next !== "active") {
        setOpen(false);
        controller.current?.abort();
      }
    });
    return () => {
      listener.remove();
      controller.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!isOnline && state === "READY") {
      setState("OFFLINE");
    } else if (isOnline && state === "OFFLINE") {
      setState("READY");
    }
  }, [isOnline, state]);

  async function scan(rawCode: string) {
    const code = rawCode.trim();
    if (!code) return;
    if (sessionClosed) {
      setState("SESSION_CLOSED");
      setError(strings.tr("Attendance session is locked/closed.", "उपस्थिति सत्र बंद/लॉक है।"));
      return;
    }
    if (!isOnline) {
      setState("OFFLINE");
      setError(
        strings.tr(
          "Network unavailable for live QR lookup. Record attendance manually to offline draft.",
          "ऑफलाइन होने के कारण लाइव QR सत्यापन अनुपलब्ध है। मैन्युअल रूप से ऑफलाइन मसौदे में दर्ज करें।",
        ),
      );
      return;
    }
    if (seenCodes.current.has(code)) {
      setState("ALREADY_RECORDED");
      return;
    }
    if (scanning.current) return;
    scanning.current = true;
    if (!continuousMode) setOpen(false);
    setError("");
    setState("SCANNING");

    const request = new AbortController();
    controller.current = request;
    try {
      const result = await mobileApi.post<{
        allocationId: string;
        studentId?: string;
        studentName?: string;
        displayName?: string;
        admissionNumber?: string;
        roomNumber?: string;
        bedCode?: string;
      }>(
        "/api/v1/school/hostel/workspace/student-card",
        { hostelId, code },
        { signal: request.signal },
      );
      if (request.signal.aborted) return;

      const info: ScannedResidentInfo = {
        ...result,
        studentName: result.studentName ?? result.displayName,
        code,
      };
      setLastFound(info);
      seenCodes.current.add(code);

      if (recordedAllocationIds.includes(result.allocationId)) {
        setState("ALREADY_RECORDED");
        setScanHistory((h) => [
          { code, name: result.studentName ?? result.allocationId, status: "Duplicate skipped", at: new Date().toLocaleTimeString() },
          ...h.slice(0, 9),
        ]);
        return;
      }

      setState("STUDENT_FOUND");
      onResident(result.allocationId, info);
      setState("RECORDED");
      setScanHistory((h) => [
        { code, name: info.studentName ?? info.allocationId, status: "Verified", at: new Date().toLocaleTimeString() },
        ...h.slice(0, 9),
      ]);
    } catch (e) {
      if (request.signal.aborted) return;
      const msg = toConciseErrorMessage(e);
      if (/not assigned|not found/i.test(msg)) setState("NOT_ASSIGNED");
      else if (/locked|closed/i.test(msg)) setState("SESSION_CLOSED");
      else setState("INVALID_QR");
      setError(msg);
    } finally {
      scanning.current = false;
    }
  }

  const badgeTone =
    state === "RECORDED" || state === "STUDENT_FOUND"
      ? "success"
      : state === "ALREADY_RECORDED" || state === "OFFLINE"
        ? "warning"
        : state === "INVALID_QR" || state === "NOT_ASSIGNED" || state === "CAMERA_DENIED" || state === "SESSION_CLOSED"
          ? "error"
          : "info";

  return (
    <SurfaceGroup>
      <View style={{ padding: spacing.md, gap: spacing.sm }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <QrCode size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
            <AppText variant="bodyMedium">{strings.modules.qrScan}</AppText>
          </View>
          <StatusIndicator label={state.replace(/_/g, " ")} tone={badgeTone} showIcon={false} />
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          <FilterChip
            label={
              continuousMode
                ? strings.tr("Continuous scan: ON", "लगातार स्कैन: चालू")
                : strings.tr("Single scan", "एकल स्कैन")
            }
            selected={continuousMode}
            onPress={() => setContinuousMode((v) => !v)}
          />
          {onManualLookup ? (
            <FilterChip
              label={strings.tr("Manual list", "मैन्युअल सूची")}
              selected={false}
              onPress={onManualLookup}
            />
          ) : null}
        </View>

        {open ? (
          <>
            <CameraView
              style={{ height: 220 }}
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }) => void scan(data)}
              onMountError={() => {
                setOpen(false);
                setState("CAMERA_DENIED");
                setError(
                  strings.tr(
                    "Camera unavailable. Enter QR code manually or select resident from list.",
                    "कैमरा उपलब्ध नहीं है। कोड मैन्युअल दर्ज करें या सूची से विद्यार्थी चुनें।",
                  ),
                );
              }}
            />
            <AppButton
              variant="secondary"
              label={strings.tr("Close camera", "कैमरा बंद करें")}
              onPress={() => setOpen(false)}
            />
          </>
        ) : (
          <AppButton
            label={strings.tr("Scan student QR", "विद्यार्थी QR स्कैन करें")}
            disabled={sessionClosed}
            onPress={() => {
              void (async () => {
                try {
                  if (permission?.granted || (await requestPermission()).granted) {
                    setError("");
                    setState("READY");
                    setOpen(true);
                  } else {
                    setState("CAMERA_DENIED");
                    setError(
                      strings.tr(
                        "Camera permission denied. Manual attendance is available.",
                        "कैमरा अनुमति नहीं मिली। मैन्युअल उपस्थिति उपलब्ध है।",
                      ),
                    );
                  }
                } catch {
                  setState("CAMERA_DENIED");
                  setError(strings.tr("Camera unavailable", "कैमरा उपलब्ध नहीं है"));
                }
              })();
            }}
          />
        )}

        {/* Authorized QR token manual entry fallback */}
        <View style={{ flexDirection: "row", gap: spacing.xs, alignItems: "flex-end" }}>
          <View style={{ flex: 1 }}>
            <TextInputField
              label={strings.tr("Student card / QR code fallback", "विद्यार्थी कार्ड / QR कोड")}
              value={manualCode}
              onChangeText={setManualCode}
              placeholder="STUDENT:QR-..."
            />
          </View>
          <AppButton
            compact
            variant="secondary"
            label={strings.tr("Verify", "सत्यापित करें")}
            onPress={() => void scan(manualCode)}
          />
        </View>

        {lastFound ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              padding: spacing.sm,
              borderRadius: 8,
              backgroundColor: colors.successSoft,
            }}
          >
            <ShieldCheck size={16} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
            <AppText variant="micro" color={colors.success} style={{ flex: 1 }}>
              {lastFound.studentName ?? strings.tr("Resident verified", "निवासी सत्यापित")}
              {lastFound.admissionNumber ? ` (${lastFound.admissionNumber})` : ""}
              {lastFound.roomNumber ? ` · Room ${lastFound.roomNumber}` : ""}
              {lastFound.bedCode ? `/${lastFound.bedCode}` : ""}
            </AppText>
          </View>
        ) : null}

        <AppText variant="micro" tone="secondary">
          {strings.tr(
            "A scan identifies the resident via opaque reference only. Attendance never grants automatic exit permission.",
            "स्कैन केवल सुरक्षित संदर्भ से निवासी की पहचान करता है। उपस्थिति से बाहर जाने की अनुमति नहीं मिलती।",
          )}
        </AppText>
        {error ? (
          <AppText variant="micro" tone="error" accessibilityRole="alert">
            {error}
          </AppText>
        ) : null}

        {scanHistory.length > 0 ? (
          <View style={{ gap: 2 }}>
            <AppText variant="micro" tone="secondary">
              {strings.tr("Recent scans", "हाल के स्कैन")} ({scanHistory.length})
            </AppText>
            {scanHistory.slice(0, 4).map((item, idx) => (
              <AppText key={`${item.code}-${idx}`} variant="micro" tone="secondary">
                • {item.at} — {item.name} ({item.status})
              </AppText>
            ))}
          </View>
        ) : null}
      </View>
    </SurfaceGroup>
  );
}
