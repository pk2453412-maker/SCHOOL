import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useNetInfo } from "@react-native-community/netinfo";
import { Flashlight, QrCode } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { validateInventoryBarcode } from "@arclivo/operations/inventory";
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
import { useInventoryStrings } from "./inventory-locale";

export type InventoryScannerState =
  | "READY"
  | "SCANNING"
  | "ITEM_FOUND"
  | "ASSET_FOUND"
  | "LOCATION_FOUND"
  | "UNKNOWN_ITEM"
  | "INVALID_BARCODE"
  | "ALREADY_SCANNED"
  | "PERMISSION_DENIED"
  | "NETWORK_UNAVAILABLE";

export interface ScannedInventoryEntity {
  kind: string;
  code: string;
  name: string;
  unitCode?: string;
  id: string;
}

export function InventoryScanner({
  operationLabel,
  onIdentified,
}: {
  operationLabel: string;
  onIdentified: (entity: ScannedInventoryEntity) => void;
}) {
  const { colors, spacing } = useAppTheme();
  const strings = useInventoryStrings();
  const isOnline = useNetInfo().isConnected !== false;
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [torch, setTorch] = useState(false);
  const [continuous, setContinuous] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [state, setState] = useState<InventoryScannerState>(isOnline ? "READY" : "NETWORK_UNAVAILABLE");
  const [message, setMessage] = useState("");
  const seenRef = useRef<Set<string>>(new Set());
  const busyRef = useRef(false);

  useEffect(() => {
    setState(isOnline ? "READY" : "NETWORK_UNAVAILABLE");
  }, [isOnline]);

  async function identifyCode(raw: string) {
    const code = raw.trim();
    if (!code || busyRef.current) return;
    if (seenRef.current.has(code) && continuous) {
      setState("ALREADY_SCANNED");
      setMessage(`${code} already scanned in this session.`);
      return;
    }
    const bare = code.replace(/^(INV|ASSET|LOC):/i, "");
    const barcodeCheck = validateInventoryBarcode(bare);
    if (!barcodeCheck.valid) {
      setState("INVALID_BARCODE");
      setMessage(barcodeCheck.reason ?? "Invalid barcode");
      return;
    }
    if (!isOnline) {
      setState("NETWORK_UNAVAILABLE");
      setMessage(strings.tr("Network unavailable. Use manual item search or offline count draft.", "नेटवर्क उपलब्ध नहीं है।"));
      return;
    }
    busyRef.current = true;
    setState("SCANNING");
    try {
      const res = await mobileApi.post<{
        kind: string;
        verified: boolean;
        record?: {
          itemId?: string;
          id?: string;
          sku?: string;
          assetCode?: string;
          code?: string;
          name?: string;
          unitCode?: string;
        } | null;
      }>(MOBILE_ENDPOINTS.verifyQr, {
        rawContent: code.includes(":") ? code : `INV:${code}`,
        expectedKind: "AUTO",
      });
      if (!res.verified || !res.record) {
        setState("UNKNOWN_ITEM");
        setMessage(strings.tr("No matching item, asset, or location found.", "कोई सामान या संपत्ति नहीं मिली।"));
        return;
      }
      seenRef.current.add(code);
      const id = res.record.itemId ?? res.record.id ?? "";
      const name = res.record.name ?? res.record.sku ?? res.record.assetCode ?? code;
      setState(res.kind === "ASSET" ? "ASSET_FOUND" : res.kind === "STORAGE_LOCATION" ? "LOCATION_FOUND" : "ITEM_FOUND");
      setMessage(`${name} (${operationLabel} — confirm explicitly before posting)`);
      onIdentified({ kind: res.kind, code, name, unitCode: res.record.unitCode, id });
    } catch (e) {
      setState("UNKNOWN_ITEM");
      setMessage(toConciseErrorMessage(e));
    } finally {
      busyRef.current = false;
    }
  }

  const tone =
    state === "ITEM_FOUND" || state === "ASSET_FOUND" || state === "LOCATION_FOUND"
      ? "success"
      : state === "INVALID_BARCODE" || state === "PERMISSION_DENIED"
        ? "error"
        : "warning";

  return (
    <SurfaceGroup style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <QrCode size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
          <AppText variant="rowTitle">{strings.tr("Barcode & QR Scanner", "बारकोड व QR स्कैनर")}</AppText>
        </View>
        <StatusIndicator label={state.replace(/_/g, " ")} tone={tone} />
      </View>

      {cameraOpen && permission?.granted ? (
        <View style={{ height: 185, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: colors.border }}>
          <CameraView
            style={{ flex: 1 }}
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ["qr", "ean13", "code128"] }}
            onBarcodeScanned={(event) => {
              void identifyCode(event.data);
              if (!continuous) setCameraOpen(false);
            }}
          />
        </View>
      ) : null}

      <TextInputField
        label={strings.tr("Barcode / SKU / Asset / Rack Code", "बारकोड / SKU / संपत्ति कोड")}
        value={manualCode}
        onChangeText={setManualCode}
        placeholder="INV:CHALK-01 or ASSET:AST-104"
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <AppButton label={strings.tr("Identify Item", "पहचान करें")} onPress={() => void identifyCode(manualCode)} />
        <AppButton
          label={cameraOpen ? strings.tr("Close Camera", "कैमरा बंद करें") : strings.tr("Open Scanner", "कैमरा खोलें")}
          variant="secondary"
          onPress={async () => {
            if (!permission?.granted) {
              const p = await requestPermission();
              if (!p.granted) {
                setState("PERMISSION_DENIED");
                setMessage(strings.tr("Camera permission denied; use manual SKU entry.", "कैमरा अनुमति अस्वीकृत।"));
                return;
              }
            }
            setCameraOpen((v) => !v);
          }}
        />
        <AppButton
          label={continuous ? strings.tr("Continuous: On", "निरंतर: चालू") : strings.tr("Continuous: Off", "निरंतर: बंद")}
          compact
          variant="secondary"
          onPress={() => setContinuous((c) => !c)}
        />
        <AppButton
          label={torch ? strings.tr("Torch On", "फ्लैश चालू") : strings.tr("Torch", "फ्लैश")}
          compact
          variant="secondary"
          icon={<Flashlight size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          onPress={() => setTorch((t) => !t)}
        />
      </View>
      {message ? <AppText variant="micro" color={tone === "error" ? "error" : "secondary"}>{message}</AppText> : null}
    </SurfaceGroup>
  );
}
