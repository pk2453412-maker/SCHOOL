import { useEffect, useState } from "react";
import { Modal, Platform, Text, View } from "react-native";
import * as Linking from "expo-linking";
import Constants from "expo-constants";
import { mobileApi } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";
import { AppButton, AppCard, AppScreen } from "@/components/ui/primitives";

type AvailableUpdate = {
  latestVersion: string;
  latestVersionCode: number;
  releaseNotes: string[];
  sizeBytes: number;
  updateRequired: boolean;
  downloadUrl: string;
};

export function AndroidSchoolAppUpdate({ online }: { online: boolean }) {
  const [update, setUpdate] = useState<AvailableUpdate | null>(null);
  const [message, setMessage] = useState("");
  const authenticated = useAuthStore(state => Boolean(state.bootstrap && state.accessToken));
  useEffect(() => {
    const androidPackage = Constants.expoConfig?.android?.package;
    const versionCode = Constants.expoConfig?.android?.versionCode;
    if (Platform.OS === "android" && online && authenticated && process.env.EXPO_PUBLIC_SCHOOL_DISTRIBUTION_ORIGIN && androidPackage && versionCode) {
      void mobileApi.post("/api/v1/mobile/app-activation", { androidPackage, versionCode }).catch(() => undefined);
    }
  }, [authenticated, online]);
  useEffect(() => {
    const origin = process.env.EXPO_PUBLIC_SCHOOL_DISTRIBUTION_ORIGIN;
    const packageName = Constants.expoConfig?.android?.package;
    const versionCode = Constants.expoConfig?.android?.versionCode;
    if (Platform.OS !== "android" || !online || !origin?.startsWith("https://") || !packageName || !versionCode) return;
    const controller = new AbortController();
    const endpoint = new URL("/api/v1/mobile/app-update", origin);
    endpoint.searchParams.set("androidPackage", packageName);
    endpoint.searchParams.set("currentVersionCode", String(versionCode));
    void fetch(endpoint.toString(), { signal: controller.signal, credentials: "omit" }).then(async (response) => {
      if (!response.ok) return;
      const { data } = await response.json();
      if (!data?.updateAvailable || data.updateBlocked || !Number.isInteger(data.latestVersionCode) ||
          data.latestVersionCode <= versionCode || data.downloadUrl !== new URL("/download-app", origin).toString()) return;
      setUpdate(data as AvailableUpdate);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [online]);

  if (!update) return null;
  return <Modal visible animationType="fade" onRequestClose={() => { if (!update.updateRequired) setUpdate(null); }}>
    <AppScreen>
      <View style={{ marginTop: 40 }}>
        <AppCard title={update.updateRequired ? "School app update required" : "School app update available"}
          subtitle={`Current: ${Constants.expoConfig?.version ?? "Unknown"} · Latest: ${update.latestVersion}`}>
          <Text>{(update.sizeBytes / 1048576).toFixed(1)} MB</Text>
          {update.releaseNotes.map((note, index) => <Text key={index}>{note}</Text>)}
          <Text>Open the school download page and follow Android’s installation prompts. Contact your school if you need help.</Text>
          {message && <Text accessibilityRole="alert">{message}</Text>}
          <AppButton label="Update now" onPress={() => void Linking.openURL(update.downloadUrl).catch(() => setMessage("Could not open the download page."))} />
          {!update.updateRequired && <AppButton label="Later" variant="ghost" onPress={() => setUpdate(null)} />}
        </AppCard>
      </View>
    </AppScreen>
  </Modal>;
}
