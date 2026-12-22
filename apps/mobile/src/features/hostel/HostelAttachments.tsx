import React, { useState } from "react";
import { Image, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { AppButton, AppText } from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

type FileSummary = { id: string; originalFilename: string; mimeType: string };
const endpoint = "/api/v1/school/hostel/workspace/files";

export function HostelAttachments({ recordId }: { recordId: string }) {
  const { language } = useAppLocale();
  const translate = (en: string, hi: string) => (language === "hi" ? hi : en);
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("");
  const files = useQuery({
    queryKey: ["hostel-attachments", epoch, recordId],
    queryFn: ({ signal }) =>
      mobileApi.get<{ files: FileSummary[] }>(buildQueryPath(endpoint, { recordId }), { signal }),
  });
  async function upload(camera: boolean) {
    setBusy(true);
    setError("");
    try {
      let chosen:
        | {
            uri: string;
            mimeType?: string;
            name?: string;
            fileName?: string | null;
            size?: number;
            fileSize?: number;
          }
        | undefined;
      if (camera) {
        const picker = await import("expo-image-picker");
        if (!(await picker.requestCameraPermissionsAsync()).granted)
          throw new Error(translate("Camera permission denied.", "कैमरा अनुमति नहीं मिली।"));
        const result = await picker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.65 });
        chosen = result.assets?.[0];
      } else {
        const picker = await import("expo-document-picker");
        const result = await picker.getDocumentAsync({
          type: ["image/jpeg", "image/png", "application/pdf"],
          copyToCacheDirectory: true,
        });
        chosen = result.assets?.[0];
      }
      if (!chosen) return;
      const { File } = await import("expo-file-system");
      const file = new File(chosen.uri);
      if ((chosen.size ?? chosen.fileSize ?? file.size) > 3 * 1024 * 1024)
        throw new Error(translate("Maximum file size is 3 MB.", "फ़ाइल का अधिकतम आकार 3 MB है।"));
      await mobileApi.post(endpoint, {
        recordId,
        fileName: chosen.name ?? chosen.fileName ?? "hostel-photo.jpg",
        mimeType: chosen.mimeType ?? "image/jpeg",
        base64Data: await file.base64(),
      });
      await files.refetch();
    } catch (cause) {
      setError(toConciseErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  async function open(file: FileSummary) {
    setError("");
    setBusy(true);
    try {
      const result = await mobileApi.get<{ base64Data: string }>(
        buildQueryPath(endpoint, { recordId, fileId: file.id }),
      );
      if (file.mimeType.startsWith("image/")) {
        setPreview("data:" + file.mimeType + ";base64," + result.base64Data);
      } else {
        const { File, Paths } = await import("expo-file-system");
        const sharing = await import("expo-sharing");
        if (!(await sharing.isAvailableAsync()))
          throw new Error(translate("PDF viewer unavailable.", "PDF देखने की सुविधा उपलब्ध नहीं है।"));
        const temp = new File(Paths.cache, "hostel-" + file.id + ".pdf");
        try {
          temp.write(result.base64Data, { encoding: "base64" });
          await sharing.shareAsync(temp.uri, { mimeType: "application/pdf" });
        } finally {
          if (temp.exists) temp.delete();
        }
      }
    } catch (cause) {
      setError(toConciseErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <AppText variant="bodyMedium">{translate("Private attachments", "निजी संलग्नक")}</AppText>
      {(error || files.isError) && (
        <AppText accessibilityRole="alert">{error || toConciseErrorMessage(files.error)}</AppText>
      )}
      <AppButton
        disabled={busy}
        label={translate("Choose file", "फ़ाइल चुनें")}
        onPress={() => void upload(false)}
      />
      <AppButton
        disabled={busy}
        label={translate("Take photo", "फ़ोटो लें")}
        onPress={() => void upload(true)}
      />
      {files.data?.files.map((file) => (
        <AppButton
          key={file.id}
          disabled={busy}
          label={file.originalFilename}
          onPress={() => void open(file)}
        />
      ))}
      {!!preview && (
        <>
          <Image
            source={{ uri: preview }}
            resizeMode="contain"
            style={{ width: "100%", height: 220 }}
          />
          <AppButton
            label={translate("Close preview", "पूर्वावलोकन बंद करें")}
            onPress={() => setPreview("")}
          />
        </>
      )}
    </View>
  );
}
