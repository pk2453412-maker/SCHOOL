import React, { useState } from "react";
import { Image, Linking, Modal, Platform, Pressable, View } from "react-native";
import { Camera, Download, Eye, FileText, Upload, X } from "lucide-react-native";
import { AppButton, AppText, SurfaceGroup, useAppTheme } from "@/design-system";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";

export interface TransportUploadedAsset {
  fileAssetId: string;
  originalFilename: string;
  mimeType: string;
  bucket: string;
}

export function TransportUploadAndPreview({
  bucket,
  label,
  currentFileAssetId,
  currentFilename,
  onUploaded,
  buildDownloadUrl,
  uploadFileHandler,
}: {
  bucket:
    | "vehicles"
    | "vehicle-documents"
    | "driver-documents"
    | "checklists"
    | "fuel-receipts"
    | "maintenance-invoices"
    | "incidents"
    | "handover";
  label: string;
  currentFileAssetId?: string | null;
  currentFilename?: string | null;
  onUploaded: (asset: TransportUploadedAsset) => void;
  buildDownloadUrl?: (fileAssetId: string) => string;
  uploadFileHandler?: (input: {
    bucket: string;
    fileName: string;
    mimeType: string;
    base64Data: string;
  }) => Promise<TransportUploadedAsset>;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const pickAndUpload = async (source: "CAMERA" | "LIBRARY" | "DOCUMENT") => {
    setBusy(true);
    setError(null);
    try {
      if (Platform.OS === "web" && typeof document !== "undefined") {
        await new Promise<void>((resolve, reject) => {
          const input = document.createElement("input");
          input.type = "file";
          input.accept = source === "CAMERA" ? "image/*" : "image/*,application/pdf";
          if (source === "CAMERA") {
            input.setAttribute("capture", "environment");
          }
          input.onchange = async () => {
            const file = input.files?.[0];
            if (!file) {
              resolve();
              return;
            }
            const buffer = await file.arrayBuffer();
            const bytes = new Uint8Array(buffer);
            let bin = "";
            for (let i = 0; i < bytes.length; i += 1) {
              bin += String.fromCharCode(bytes[i]!);
            }
            const base64Data = btoa(bin);
            if (!uploadFileHandler) {
              reject(new Error("Upload handler unavailable"));
              return;
            }
            const uploaded = await uploadFileHandler({
              bucket,
              fileName: file.name,
              mimeType: file.type || "application/octet-stream",
              base64Data,
            });
            onUploaded(uploaded);
            resolve();
          };
          input.click();
        });
      } else if (source === "CAMERA" || source === "LIBRARY") {
        const picker = await import("expo-image-picker");
        if (source === "CAMERA") {
          const perm = await picker.requestCameraPermissionsAsync();
          if (!perm.granted) throw new Error("Camera permission is required to capture photo.");
        }
        const res =
          source === "CAMERA"
            ? await picker.launchCameraAsync({ base64: true, quality: 0.8 })
            : await picker.launchImageLibraryAsync({ base64: true, quality: 0.8 });
        const asset = !res.canceled ? res.assets?.[0] : null;
        if (asset && asset.base64 && uploadFileHandler) {
          const uploaded = await uploadFileHandler({
            bucket,
            fileName: asset.fileName ?? `${bucket}-${Date.now()}.jpg`,
            mimeType: asset.mimeType ?? "image/jpeg",
            base64Data: asset.base64,
          });
          onUploaded(uploaded);
        }
      } else {
        const docPicker = await import("expo-document-picker");
        const docRes = await docPicker.getDocumentAsync({
          type: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
          copyToCacheDirectory: true,
        });
        const asset = !docRes.canceled ? docRes.assets?.[0] : null;
        if (asset && uploadFileHandler) {
          const FileSystem = await import("expo-file-system");
          const base64Data = await FileSystem.readAsStringAsync(asset.uri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          const uploaded = await uploadFileHandler({
            bucket,
            fileName: asset.name,
            mimeType: asset.mimeType ?? "application/pdf",
            base64Data,
          });
          onUploaded(uploaded);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const previewUrl = currentFileAssetId
    ? buildDownloadUrl?.(currentFileAssetId) ?? MOBILE_ENDPOINTS.transportFileById(currentFileAssetId)
    : null;

  return (
    <SurfaceGroup style={{ padding: spacing.md, gap: 8 }}>
      <AppText variant="micro" color={colors.textPrimary} style={{ fontWeight: "600" }}>
        {label}
      </AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <AppButton
          compact
          variant="outline"
          loading={busy}
          label="Camera"
          icon={<Camera size={14} color={colors.accent} />}
          onPress={() => void pickAndUpload("CAMERA")}
        />
        <AppButton
          compact
          variant="outline"
          loading={busy}
          label="Upload PDF/File"
          icon={<Upload size={14} color={colors.accent} />}
          onPress={() => void pickAndUpload("DOCUMENT")}
        />
        {currentFileAssetId ? (
          <>
            <AppButton
              compact
              variant="secondary"
              label="Preview"
              icon={<Eye size={14} color={colors.textPrimary} />}
              onPress={() => setPreviewOpen(true)}
            />
            {previewUrl ? (
              <AppButton
                compact
                variant="secondary"
                label="Download"
                icon={<Download size={14} color={colors.textPrimary} />}
                onPress={() => void Linking.openURL(previewUrl)}
              />
            ) : null}
          </>
        ) : null}
      </View>
      {currentFileAssetId ? (
        <AppText variant="micro" tone="secondary">
          Attached: {currentFilename ?? currentFileAssetId.slice(0, 8)}
        </AppText>
      ) : null}
      {error ? (
        <AppText variant="micro" color={colors.error}>
          {error}
        </AppText>
      ) : null}

      <Modal visible={previewOpen} transparent animationType="fade" onRequestClose={() => setPreviewOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.scrim, justifyContent: "center", padding: 20 }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, gap: 12 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <AppText variant="bodyMedium" color={colors.textPrimary}>
                {currentFilename ?? "Document Preview"}
              </AppText>
              <Pressable accessibilityRole="button" accessibilityLabel="Close preview" onPress={() => setPreviewOpen(false)}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            {previewUrl && !currentFilename?.toLowerCase().endsWith(".pdf") ? (
              <Image source={{ uri: previewUrl }} style={{ width: "100%", height: 240, borderRadius: 10 }} resizeMode="contain" />
            ) : (
              <View style={{ alignItems: "center", padding: 24, gap: 8 }}>
                <FileText size={32} color={colors.accent} />
                <AppText variant="meta" tone="secondary">
                  Authorized PDF/document ready to view or download.
                </AppText>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </SurfaceGroup>
  );
}
