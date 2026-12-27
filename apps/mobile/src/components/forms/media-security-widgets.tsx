import React, { useRef, useState } from "react";
import { View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { useVideoPlayer, VideoView } from "expo-video";
import { Camera, FileUp, FolderOpen, Image as ImageIcon, QrCode, Share2, ShieldCheck, XCircle } from "lucide-react-native";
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
import {
  AppButton,
  AppText,
  ConfirmationDialog,
  ICON_STROKE_WIDTH,
  ListRow,
  PrimaryButton,
  ProgressIndicator,
  SecondaryButton,
  SectionHeader,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";

export function AssignmentUpload({
  uploadPath,
  onPendingChange,
  onUploaded,
}: {
  uploadPath: string;
  onPendingChange?: (pending: boolean) => void;
  onUploaded: (result: {
    fileAssetId: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  }) => void;
}) {
  const { colors, spacing } = useAppTheme();
  const [selected, setSelected] = useState<SelectedUploadAsset | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeTaskRef = useRef<UploadTaskHandle | null>(null);

  React.useEffect(() => {
    onPendingChange?.(Boolean(selected) || uploading);
  }, [selected, uploading, onPendingChange]);

  const pickCameraPhoto = async () => {
    setError(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError("Camera permission required.");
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
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      activeTaskRef.current = null;
      setUploading(false);
    }
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title="Attachment (Max 20 MB)" />
      <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          <SecondaryButton
            label="Camera"
            compact
            onPress={() => void pickCameraPhoto()}
            disabled={uploading}
            icon={<Camera size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          />
          <SecondaryButton
            label="Gallery"
            compact
            onPress={() => void pickGalleryImage()}
            disabled={uploading}
            icon={<ImageIcon size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          />
          <SecondaryButton
            label="PDF / File"
            compact
            onPress={() => void pickPdfOrDocument()}
            disabled={uploading}
            icon={<FolderOpen size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>

        {selected ? (
          <View style={{ gap: spacing.sm }}>
            <AppText variant="bodyMedium" numberOfLines={1}>
              {selected.name}{" "}
              {selected.sizeBytes ? `(${Math.max(1, Math.round(selected.sizeBytes / 1024))} KB)` : ""}
            </AppText>
            {uploading ? (
              <View style={{ gap: spacing.sm }}>
                <ProgressIndicator label="Uploading" value={progress} />
                <AppButton
                  label="Cancel upload"
                  variant="danger"
                  onPress={() => activeTaskRef.current?.cancel()}
                  icon={<XCircle size={15} color="#FFF" strokeWidth={ICON_STROKE_WIDTH} />}
                />
              </View>
            ) : (
              <View style={{gap:spacing.sm}}>
              <PrimaryButton
                label="Upload attachment"
                onPress={() => void handleUpload()}
                icon={<FileUp size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
              />
              <SecondaryButton label="Remove selection" compact onPress={()=>{setSelected(null);setError(null);}}/>
              </View>
            )}
          </View>
        ) : null}

        {error ? (
          <AppText variant="micro" color={colors.error} accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
      </SurfaceGroup>
    </View>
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
  const { colors, spacing } = useAppTheme();
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [downloadedFile, setDownloadedFile] = useState<{ file: File; localUri: string } | null>(null);
  const [confirmExportOpen, setConfirmExportOpen] = useState(false);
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
      setError(err instanceof Error ? err.message : "Could not load document.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
      <View style={{ gap: 2 }}>
        <AppText variant="rowTitle">{title}</AppText>
        <AppText variant="micro" tone="secondary">
          {mimeType}
        </AppText>
      </View>

      {isVideo ? <AuthorizedPrivateVideoPlayer path={path} /> : null}
      {downloading ? <ProgressIndicator label="Downloading" value={progress} /> : null}

      <PrimaryButton
        label={
          downloading
            ? `Downloading (${progress}%)`
            : downloadedFile
              ? "Open file"
              : isVideo
                ? "Download offline copy"
                : "Download & open"
        }
        onPress={() => void handleDownloadAndOpen()}
        loading={downloading}
      />

      {downloadedFile ? (
        <SecondaryButton
          label="Export copy"
          onPress={() => {
            if (!sensitive) {
              void shareDownloadedPrivateFile(downloadedFile.localUri, mimeType, title);
            } else {
              setConfirmExportOpen(true);
            }
          }}
          icon={<Share2 size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
        />
      ) : null}

      {error ? (
        <AppText variant="micro" color={colors.error}>
          {error}
        </AppText>
      ) : null}

      <ConfirmationDialog
        visible={confirmExportOpen}
        title="Export confidential document?"
        message="Exporting saves a copy outside encrypted app storage."
        confirmLabel="Export"
        destructive
        onCancel={() => setConfirmExportOpen(false)}
        onConfirm={() => {
          setConfirmExportOpen(false);
          if (downloadedFile) {
            void shareDownloadedPrivateFile(downloadedFile.localUri, mimeType, title);
          }
        }}
      />
    </SurfaceGroup>
  );
}

export function BarcodeScanner({
  onCodeScanned,
  busy = false,
}: {
  onCodeScanned: (code: string) => void;
  busy?: boolean;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const lockScanRef = useRef(false);

  const handleCandidate = (raw: string) => {
    const clean = sanitizeScannedCodeInput(raw);
    if (!clean.valid) {
      setValidationError(clean.reason ?? "Invalid code.");
      return;
    }
    setValidationError(null);
    onCodeScanned(clean.value);
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
        <AppText variant="rowTitle">Camera scanner</AppText>
        {cameraOpen && permission?.granted ? (
          <View style={{ gap: spacing.sm }}>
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
            <SecondaryButton label="Close camera" onPress={() => setCameraOpen(false)} />
          </View>
        ) : (
          <SecondaryButton
            label="Scan with camera"
            onPress={async () => {
              const res = permission?.granted ? permission : await requestPermission();
              if (!res?.granted) {
                setValidationError("Camera permission denied. Enter code below.");
                return;
              }
              lockScanRef.current = false;
              setCameraOpen(true);
            }}
            icon={<QrCode size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        )}
      </SurfaceGroup>

      <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
        <TextInputField
          label="Manual code"
          value={manualInput}
          onChangeText={setManualInput}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="LIB-10042"
          error={validationError ?? undefined}
        />
        <PrimaryButton
          label={busy ? "Verifying..." : "Verify"}
          loading={busy}
          onPress={() => handleCandidate(manualInput)}
        />
      </SurfaceGroup>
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
    <SurfaceGroup>
      <ListRow
        title="Active device sessions"
        subtitle="Token rotation & session revocation"
        leading={<ShieldCheck size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
        showChevron
        showDivider={false}
        onPress={onOpenSecurity}
      />
    </SurfaceGroup>
  );
}
