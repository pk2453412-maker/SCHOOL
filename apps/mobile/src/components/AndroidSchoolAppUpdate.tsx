import { useEffect, useState } from "react";
import { Modal, Platform, View } from "react-native";
import * as Linking from "expo-linking";
import Constants from "expo-constants";
import { DownloadCloud } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import {
  AppScreen,
  AppText,
  ICON_STROKE_WIDTH,
  ModalHeader,
  PrimaryButton,
  SecondaryButton,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";

type AvailableUpdate = {
  latestVersion: string;
  latestVersionCode: number;
  releaseNotes: string[];
  sizeBytes: number;
  checksum?: string;
  updateRequired: boolean;
  downloadUrl: string;
};

export function AndroidSchoolAppUpdate({ online }: { online: boolean }) {
  const { colors, spacing } = useAppTheme();
  const [update, setUpdate] = useState<AvailableUpdate | null>(null);
  const [message, setMessage] = useState("");
  const { language } = useAppLocale();
  const isHindi = language === "hi";
  const authenticated = useAuthStore((state) => Boolean(state.bootstrap && state.accessToken));

  useEffect(() => {
    const androidPackage = Constants.expoConfig?.android?.package;
    const versionCode = Constants.expoConfig?.android?.versionCode;
    if (
      Platform.OS === "android" &&
      online &&
      authenticated &&
      process.env.EXPO_PUBLIC_SCHOOL_DISTRIBUTION_ORIGIN &&
      androidPackage &&
      versionCode
    ) {
      void mobileApi.post("/api/v1/mobile/app-activation", { androidPackage, versionCode }).catch(() => undefined);
    }
  }, [authenticated, online]);

  useEffect(() => {
    const origin = process.env.EXPO_PUBLIC_SCHOOL_DISTRIBUTION_ORIGIN;
    const packageName = Constants.expoConfig?.android?.package;
    const versionCode = Constants.expoConfig?.android?.versionCode;
    if (Platform.OS !== "android" || !online || !origin?.startsWith("https://") || !packageName || !versionCode) {
      return;
    }
    const controller = new AbortController();
    const endpoint = new URL("/api/v1/mobile/app-update", origin);
    endpoint.searchParams.set("androidPackage", packageName);
    endpoint.searchParams.set("currentVersionCode", String(versionCode));
    void fetch(endpoint.toString(), { signal: controller.signal, credentials: "omit" })
      .then(async (response) => {
        if (!response.ok) return;
        const { data } = await response.json();
        if (
          !data?.updateAvailable ||
          data.updateBlocked ||
          !Number.isInteger(data.latestVersionCode) ||
          data.latestVersionCode <= versionCode ||
          data.downloadUrl !== new URL("/download-app", origin).toString()
        ) {
          return;
        }
        setUpdate(data as AvailableUpdate);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [online]);

  if (!update) return null;

  const title = update.updateRequired
    ? isHindi
      ? "स्कूल ऐप अपडेट आवश्यक है"
      : "Update required"
    : isHindi
      ? "नया स्कूल ऐप अपडेट उपलब्ध है"
      : "App update available";

  return (
    <Modal
      visible
      animationType="fade"
      onRequestClose={() => {
        if (!update.updateRequired) setUpdate(null);
      }}
    >
      <AppScreen
        header={
          <ModalHeader
            title={title}
            subtitle={`${isHindi ? "वर्तमान" : "Current"} v${Constants.expoConfig?.version ?? "?"} · ${isHindi ? "नवीनतम" : "Latest"} v${update.latestVersion} · ${(update.sizeBytes / 1048576).toFixed(1)} MB`}
            onClose={update.updateRequired ? undefined : () => setUpdate(null)}
          />
        }
      >
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <DownloadCloud size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
            <AppText variant="rowTitle">
              {isHindi ? "रिलीज़ विवरण" : "Release notes"}
            </AppText>
          </View>
          {update.releaseNotes.map((note, index) => (
            <AppText key={index} variant="body" tone="secondary">
              • {note}
            </AppText>
          ))}
          {message ? (
            <AppText variant="meta" color={colors.error} accessibilityRole="alert">
              {message}
            </AppText>
          ) : null}
          <PrimaryButton
            label={isHindi ? "अभी अपडेट करें" : "Update now"}
            onPress={() =>
              void Linking.openURL(update.downloadUrl).catch(() =>
                setMessage(isHindi ? "डाउनलोड पृष्ठ नहीं खुल सका।" : "Could not open download page."),
              )
            }
          />
          {!update.updateRequired ? (
            <SecondaryButton label={isHindi ? "बाद में" : "Later"} onPress={() => setUpdate(null)} />
          ) : null}
        </SurfaceGroup>
      </AppScreen>
    </Modal>
  );
}
