import React, { useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { useVideoPlayer, VideoView } from "expo-video";
import { Camera, FileUp, FolderOpen, QrCode, Share2, ShieldCheck, XCircle } from "lucide-react-native";
import { MOBILE_API_VERSION } from "@arclivo/api-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { sanitizeScannedCodeInput } from "@/security/qr-validator";
import {
  downloadAuthorizedPrivateDocument,
  openPrivateDocumentPreview,
  shareDownloadedPrivateFile,
} from "@/storage/file-manager";
import {
  startTrackedMultipartUpload,
  type SelectedUploadAsset,
  type UploadTaskHandle,
} from "@/storage/upload-queue";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";
import { AppButton, AppCard, AppInput } from "@/components/ui/primitives";

export function AssignmentUpload({
  uploadPath,
  onUploaded,
}: {
  uploadPath: string;
  onUploaded: (result: {
    fileAssetId: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  }) => void;
}) {
  const { colors } = useAppTheme();
  const [selected, setSelected] = useState<SelectedUploadAsset | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeTaskRef = useRef<UploadTaskHandle | null>(null);

  const pickCameraPhoto = async () => {
    setError(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError("Camera permission is needed to photograph homework pages.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setSelected({
        uri: a.uri,
        name: a.fileName ?? `homework-${Date.now()}.jpg`,
        mimeType: a.mimeType ?? "image/jpeg",
        sizeBytes: a.fileSize,
      });
    }
  };

  const pickGalleryImage = async () => {
    setError(null);
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.75,
      allowsMultipleSelection: false,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setSelected({
        uri: a.uri,
        name: a.fileName ?? `gallery-${Date.now()}.jpg`,
        mimeType: a.mimeType ?? "image/jpeg",
        sizeBytes: a.fileSize,
      });
    }
  };

  const pickPdfOrDocument = async () => {
    setError(null);
    const res = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setSelected({
        uri: a.uri,
        name: a.name,
        mimeType: a.mimeType ?? "application/pdf",
        sizeBytes: a.size,
      });
    }
  };

  const handleUpload = async () => {
    if (!selected) return;
    setError(null);
    setProgress(0);
    setUploading(true);
    const task = startTrackedMultipartUpload({
      path: uploadPath,
      asset: selected,
      onProgress: setProgress,
    });
    activeTaskRef.current = task;
    try {
      const uploaded = await task.promise;
      setSelected(null);
      setProgress(100);
      onUploaded(uploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload could not be completed.");
    } finally {
      activeTaskRef.current = null;
      setUploading(false);
    }
  };

  return (
    <AppCard
      title="Attach Photo or Document"
      subtitle="JPEG, PNG, WebP, or PDF up to 20 MB"
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <AppButton
          label="Camera"
          variant="secondary"
          onPress={pickCameraPhoto}
          disabled={uploading}
          icon={<Camera size={15} color={colors.text} />}
        />
        <AppButton
          label="Gallery"
          variant="secondary"
          onPress={pickGalleryImage}
          disabled={uploading}
        />
        <AppButton
          label="PDF / File"
          variant="secondary"
          onPress={pickPdfOrDocument}
          disabled={uploading}
          icon={<FolderOpen size={15} color={colors.text} />}
        />
      </View>

      {selected ? (
        <View style={{ gap: 8, marginTop: 4 }}>
          <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
            Ready: {selected.name}{" "}
            {selected.sizeBytes ? `(${Math.max(1, Math.round(selected.sizeBytes / 1024))} KB)` : ""}
          </Text>
          {uploading ? (
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, color: colors.accent, fontWeight: "600" }}>
                Uploading: {progress}%
              </Text>
              <AppButton
                label="Cancel Upload"
                variant="danger"
                onPress={() => activeTaskRef.current?.cancel()}
                icon={<XCircle size={15} color="#FFF" />}
              />
            </View>
          ) : (
            <AppButton
              label="Upload Attachment"
              onPress={handleUpload}
              icon={<FileUp size={15} color={colors.accentForeground} />}
            />
          )}
        </View>
      ) : null}

      {error ? <Text style={{ fontSize: 12, color: colors.danger }}>{error}</Text> : null}
    </AppCard>
  );
}

function AuthorizedPrivateVideoPlayer({ path }: { path: string }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const { apiBaseUrl } = getMobilePublicEnvironment();
  const player = useVideoPlayer(
    {
      uri: `${apiBaseUrl}${path}`,
      headers: {
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        "X-Api-Version": MOBILE_API_VERSION,
      },
    },
    (p) => {
      p.loop = false;
    },
  );

  return (
    <VideoView
      style={{ width: "100%", height: 220, borderRadius: 12, backgroundColor: "#000" }}
      player={player}
      fullscreenOptions={{ enable: true }}
      allowsPictureInPicture
    />
  );
}

export function DocumentViewer({
  title,
  path,
  mimeType = "application/pdf",
  sensitive = true,
}: {
  title: string;
  path: string;
  mimeType?: string;
  sensitive?: boolean;
}) {
  const { colors } = useAppTheme();
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [downloadedFile, setDownloadedFile] = useState<{ file: File; localUri: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isVideo = mimeType.startsWith("video/");

  const handleDownloadAndOpen = async () => {
    setError(null);
    setProgress(0);
    setDownloading(true);
    try {
      const result = await downloadAuthorizedPrivateDocument({
        path,
        title,
        mimeType,
        onProgress: setProgress,
      });
      setDownloadedFile(result);
      await openPrivateDocumentPreview(result.file, title, mimeType);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not fetch private document.");
    } finally {
      setDownloading(false);
    }
  };

  const handleExportConfirm = () => {
    if (!downloadedFile) return;
    if (!sensitive) {
      void shareDownloadedPrivateFile(downloadedFile.localUri, mimeType, title);
      return;
    }
    Alert.alert(
      "Sensitive Document Export Warning",
      "This file contains confidential academic, financial, or payroll records. Exporting places a copy outside protected app storage. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Export Copy",
          style: "destructive",
          onPress: () => void shareDownloadedPrivateFile(downloadedFile.localUri, mimeType, title),
        },
      ],
    );
  };

  return (
    <AppCard
      title={title}
      subtitle={`Authorized private file (${mimeType}) • App-private cache`}
    >
      {isVideo ? <AuthorizedPrivateVideoPlayer path={path} /> : null}

      <AppButton
        label={
          downloading
            ? `Downloading (${progress}%)...`
            : downloadedFile
              ? "Open Native Viewer"
              : isVideo
                ? "Download Offline Temp Copy"
                : "Download & View Securely"
        }
        onPress={handleDownloadAndOpen}
        loading={downloading}
      />

      {downloadedFile ? (
        <AppButton
          label={sensitive ? "Export Copy (Confirmation Required)" : "Share / Save Copy"}
          variant="outline"
          onPress={handleExportConfirm}
          icon={<Share2 size={15} color={colors.accent} />}
        />
      ) : null}

      {error ? <Text style={{ fontSize: 12, color: colors.danger }}>{error}</Text> : null}
    </AppCard>
  );
}

export function BarcodeScanner({
  onCodeScanned,
  busy = false,
}: {
  onCodeScanned: (code: string) => void;
  busy?: boolean;
}) {
  const { colors, radius } = useAppTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const lockScanRef = useRef(false);

  const handleCandidate = (raw: string) => {
    const clean = sanitizeScannedCodeInput(raw);
    if (!clean.valid) {
      setValidationError(clean.reason ?? "Rejected invalid QR or barcode payload.");
      return;
    }
    setValidationError(null);
    onCodeScanned(clean.value);
  };

  return (
    <View style={{ gap: 14 }}>
      <AppCard
        title="Camera QR / Barcode Scanner"
        subtitle="Treats all scanned codes as untrusted input verified by your school server."
      >
        {cameraOpen && permission?.granted ? (
          <View style={{ gap: 10 }}>
            <CameraView
              style={{ width: "100%", height: 240, borderRadius: radius.md, overflow: "hidden" }}
              barcodeScannerSettings={{
                barcodeTypes: ["qr", "ean13", "code128", "code39"],
              }}
              onBarcodeScanned={(event) => {
                if (lockScanRef.current || busy) return;
                lockScanRef.current = true;
                setCameraOpen(false);
                handleCandidate(event.data);
                setTimeout(() => {
                  lockScanRef.current = false;
                }, 1200);
              }}
            />
            <AppButton
              label="Close Camera"
              variant="secondary"
              onPress={() => setCameraOpen(false)}
            />
          </View>
        ) : (
          <AppButton
            label="Activate Camera Scanner"
            variant="secondary"
            onPress={async () => {
              const res = permission?.granted ? permission : await requestPermission();
              if (!res?.granted) {
                setValidationError("Camera permission denied. Use manual ID entry below.");
                return;
              }
              lockScanRef.current = false;
              setCameraOpen(true);
            }}
            icon={<QrCode size={16} color={colors.accent} />}
          />
        )}
      </AppCard>

      <AppCard title="Manual Identifier Entry" subtitle="Works anytime without camera access">
        <AppInput
          label="Code / Barcode / Pass ID"
          value={manualInput}
          onChangeText={setManualInput}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="e.g., LIB-10042 or VISITOR-PASS-12"
          error={validationError ?? undefined}
        />
        <AppButton
          label={busy ? "Verifying with Server..." : "Verify Identifier"}
          loading={busy}
          onPress={() => handleCandidate(manualInput)}
        />
      </AppCard>
    </View>
  );
}

export function SecureAccountSettings({
  onOpenSecurity,
}: {
  onOpenSecurity: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <AppCard title="Session & Token Protection">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <ShieldCheck size={18} color={colors.success} />
        <Text style={{ flex: 1, fontSize: 12, color: colors.textSecondary }}>
          Short-lived memory access tokens, OS SecureStore refresh rotation, and full cross-tenant cache isolation are active.
        </Text>
      </View>
      <AppButton label="Manage Active Device Sessions" variant="secondary" onPress={onOpenSecurity} />
    </AppCard>
  );
}
