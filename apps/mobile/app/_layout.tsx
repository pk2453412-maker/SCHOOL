import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Stack, useRouter } from "expo-router";
import * as Linking from "expo-linking";
import * as SplashScreen from "expo-splash-screen";
import NetInfo from "@react-native-community/netinfo";
import { QueryClientProvider } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import { Lock } from "lucide-react-native";
import { mobileQueryClient } from "@/api/query-client";
import { mobileApi } from "@/api/session-client";
import { NetworkStatusBanner } from "@/components/feedback/states";
import { AndroidSchoolAppUpdate } from "@/components/AndroidSchoolAppUpdate";
import { AppButton, AppCard, AppScreen } from "@/components/ui/primitives";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { AppLocalizationProvider } from "@/localization/i18n";
import { runOfflineSynchronization } from "@/offline/sync-engine";
import { promptBiometricUnlock } from "@/security/biometric-lock";
import { parseAndValidateDeepLink } from "@/security/deep-link";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { AppThemeProvider, useAppTheme } from "@/theme/ThemeProvider";

try {
  void SplashScreen.preventAutoHideAsync();
} catch {
  // Ignore when running outside native splash runtime
}

function RootShell() {
  const router = useRouter();
  const { scheme, colors } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const biometricUnlocked = useAuthStore((s) => s.biometricUnlocked);
  const setBiometricUnlocked = useAuthStore((s) => s.setBiometricUnlocked);
  const biometricEnabled = usePreferencesStore((s) => s.biometricLockEnabled);
  const [isConnected, setIsConnected] = useState(true);
  const [biometricError, setBiometricError] = useState<string | null>(null);

  useEffect(() => {
    try {
      void SplashScreen.hideAsync();
    } catch {
      // Ignore outside native shell
    }
  }, []);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsConnected(online);
      if (online && useAuthStore.getState().accessToken) {
        const offlineAllowed =
          useAuthStore.getState().bootstrap?.capabilities.mobilePolicy.offlineDraftsEnabled ?? true;
        if (offlineAllowed) {
          void runOfflineSynchronization((path, body) => mobileApi.post(path, body));
        }
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const { portalBaseUrl } = getMobilePublicEnvironment();
    const handleIncomingUrl = (url: string | null) => {
      if (!url) return;
      const validated = parseAndValidateDeepLink(url, portalBaseUrl);
      if (validated.accepted && validated.targetPath) {
        if (validated.targetPath.startsWith("/(auth)/activate")) {
          router.push(validated.targetPath as never);
          return;
        }
        if (useAuthStore.getState().accessToken) {
          router.push(validated.targetPath as never);
        }
      }
    };

    void Linking.getInitialURL().then(handleIncomingUrl).catch(() => null);
    const subscription = Linking.addEventListener("url", (event) => handleIncomingUrl(event.url));
    return () => subscription.remove();
  }, [router]);

  const mustPromptBiometric =
    Boolean(bootstrap) &&
    biometricEnabled &&
    bootstrap?.capabilities.mobilePolicy.biometricLockAllowed !== false &&
    !biometricUnlocked;

  if (mustPromptBiometric) {
    return (
      <AppScreen>
        <View style={{ marginTop: 48 }}>
          <AppCard
            title="App Lock Active"
            subtitle="Biometric unlock protects local screen access on this device."
          >
            <View style={{ alignItems: "center", paddingVertical: 14 }}>
              <Lock size={34} color={colors.accent} />
            </View>
            <AppButton
              label="Unlock Workspace"
              onPress={async () => {
                const res = await promptBiometricUnlock("Unlock Arclivo School Cloud");
                if (res.success) {
                  setBiometricError(null);
                  setBiometricUnlocked(true);
                } else {
                  setBiometricError(res.error ?? "Unlock failed.");
                }
              }}
            />
            {biometricError ? (
              <AppButton
                label="Continue After Verification Retry"
                variant="ghost"
                onPress={async () => {
                  const res = await promptBiometricUnlock("Verify device passcode");
                  if (res.success) setBiometricUnlocked(true);
                }}
              />
            ) : null}
          </AppCard>
        </View>
      </AppScreen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <NetworkStatusBanner isConnected={isConnected} />
      <AndroidSchoolAppUpdate online={isConnected} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(workspace)" />
        <Stack.Screen name="(student)" />
        <Stack.Screen name="(parent)" />
        <Stack.Screen name="(teacher)" />
        <Stack.Screen name="(employee)" />
        <Stack.Screen name="(admin)" />
        <Stack.Screen name="(shared)" />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const userLanguage = usePreferencesStore((s) => s.language);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const publicEnv = getMobilePublicEnvironment();

  return (
    <QueryClientProvider client={mobileQueryClient}>
      <AppThemeProvider
        preference={themeMode}
        schoolAccentHex={bootstrap?.school.accentColorHex ?? publicEnv.primaryColor}
        schoolDarkAccentHex={bootstrap?.school.darkAccentColorHex ?? publicEnv.secondaryColor}
      >
        <AppLocalizationProvider
          userLanguage={userLanguage}
          schoolDefaultLanguage={bootstrap?.school.defaultLanguage}
        >
          <RootShell />
        </AppLocalizationProvider>
      </AppThemeProvider>
    </QueryClientProvider>
  );
}
