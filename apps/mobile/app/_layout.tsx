import React, { useEffect, useState } from "react";
import { requireOptionalNativeModule } from "expo-modules-core";

const hasDriverNativeLocation = (() => {
  try {
    return Boolean(
      requireOptionalNativeModule("ExpoLocation") &&
        requireOptionalNativeModule("ExpoTaskManager"),
    );
  } catch {
    return false;
  }
})();

const LazyDriverLocationController = hasDriverNativeLocation
  ? React.lazy(() =>
      import("@/features/driver/DriverLocationSharing").then((m) => ({
        default: m.DriverLocationController,
      })),
    )
  : null;
import { AppState, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import * as Linking from "expo-linking";
import * as SplashScreen from "expo-splash-screen";
import NetInfo from "@react-native-community/netinfo";
import { QueryClientProvider } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import { Lock } from "lucide-react-native";
import {refreshSchoolAccess} from "@/features/workspace/access-sync";
import { refreshParentChildQueries } from "@/features/workspace/parent-child-query-cache";
import { mobileQueryClient } from "@/api/query-client";
import {
  mobileApi,
  refreshMobileSessionSingleFlight,
  subscribeSessionInvalidated,
} from "@/api/session-client";
import { NetworkStatusBanner } from "@/components/feedback/states";
import { AndroidSchoolAppUpdate } from "@/components/AndroidSchoolAppUpdate";
import {
  AppScreen,
  AppText,
  AppThemeProvider,
  PrimaryButton,
  SurfaceGroup,
  TextButton,
  useAppTheme,
} from "@/design-system";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { AppLocalizationProvider } from "@/localization/i18n";
import {
  getFallbackRouteForUnauthenticated,
  isRouteAuthorizedForSession,
} from "@/navigation/guards";
import { runOfflineSynchronization } from "@/offline/sync-engine";
import { promptBiometricUnlock } from "@/security/biometric-lock";
import { parseAndValidateDeepLink } from "@/security/deep-link";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";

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
    const timer = setTimeout(() => {
      try {
        void SplashScreen.hideAsync();
      } catch {
        // Ignore outside native shell
      }
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let wasOffline = false;
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected === null) return;
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsConnected(online);
      const reconnected=online&&wasOffline;
      wasOffline=!online;
      if (!online || !useAuthStore.getState().accessToken) return;
      void refreshSchoolAccess(path=>router.replace(path as never)).then(valid=>{
        if(!valid)return;
        const session=useAuthStore.getState();
        if(reconnected&&session.activeRole==="PARENT"&&session.selectedChildId){
          void refreshParentChildQueries(mobileQueryClient,session.selectedChildId);
        }
        if(session.bootstrap?.capabilities.mobilePolicy.offlineDraftsEnabled){
          void runOfflineSynchronization((path,body)=>mobileApi.post(path,body));
        }
      });
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    const unsubscribe = subscribeSessionInvalidated(() => {
      router.replace(getFallbackRouteForUnauthenticated());
    });
    return unsubscribe;
  }, [router]);

  useEffect(() => {
    if (typeof AppState?.addEventListener !== "function") return;
    let lastState = AppState.currentState;
    const sub = AppState.addEventListener("change", (nextState) => {
      const resumedFromBackground =
        (lastState === "background" || lastState === "inactive") && nextState === "active";
      lastState = nextState;
      if (!resumedFromBackground) return;

      const state = useAuthStore.getState();
      if (!state.accessToken || !state.bootstrap) return;

      const expiresAtMs = state.expiresAt ? Date.parse(state.expiresAt) : NaN;
      const expiringSoon = Number.isFinite(expiresAtMs) && expiresAtMs - Date.now() < 45_000;
      if (expiringSoon) {
        void refreshMobileSessionSingleFlight().then(()=>refreshSchoolAccess(path=>router.replace(path as never))).catch(() => undefined);
      } else {
        void refreshSchoolAccess(path=>router.replace(path as never));
      }
    });
    const timer=setInterval(()=>{
      if(AppState.currentState==="active"&&isConnected)void refreshSchoolAccess(path=>router.replace(path as never));
    },60000);
    return () => {sub.remove();clearInterval(timer)};
  }, [router,isConnected]);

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
        const auth = useAuthStore.getState();
        if (
          auth.accessToken &&
          isRouteAuthorizedForSession(validated.targetPath, auth.bootstrap, auth.activeRole)
        ) {
          router.push(validated.targetPath as never);
        }
      }
    };

    void Linking.getInitialURL()
      .then(handleIncomingUrl)
      .catch(() => null);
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
          <SurfaceGroup style={{ padding: 24, gap: 16 }}>
            <View style={{ alignItems: "center", gap: 10 }}>
              <Lock size={34} color={colors.accent} />
              <AppText variant="sectionTitle" align="center">
                App lock active
              </AppText>
              <AppText variant="meta" tone="secondary" align="center">
                Verify your device biometrics to open your workspace.
              </AppText>
            </View>
            <PrimaryButton
              label="Unlock workspace"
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
              <TextButton
                label="Verify device passcode"
                onPress={async () => {
                  const res = await promptBiometricUnlock("Verify device passcode");
                  if (res.success) setBiometricUnlocked(true);
                }}
              />
            ) : null}
          </SurfaceGroup>
        </View>
      </AppScreen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <NetworkStatusBanner isConnected={isConnected} />
      <AndroidSchoolAppUpdate online={isConnected} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(workspace)" />
        <Stack.Screen name="(student)" />
        <Stack.Screen name="(parent)" />
        <Stack.Screen name="(teacher)" />
        <Stack.Screen name="(employee)" />
        <Stack.Screen name="(librarian)" />
        <Stack.Screen name="(accountant)" />
        <Stack.Screen name="(hr)" />
        <Stack.Screen name="(owner)" />
        <Stack.Screen name="(branch)" />
        <Stack.Screen name="(vice-principal)" />
        <Stack.Screen name="(academic-coordinator)" />
        <Stack.Screen name="(receptionist)" />
        <Stack.Screen name="(transport)" />
        <Stack.Screen name="(roles)" />
        <Stack.Screen name="(admin)" />
        <Stack.Screen name="(principal)" />
        <Stack.Screen name="(leadership)" />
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
          {LazyDriverLocationController ? (
            <React.Suspense fallback={null}>
              <LazyDriverLocationController />
            </React.Suspense>
          ) : null}
          <RootShell />
        </AppLocalizationProvider>
      </AppThemeProvider>
    </QueryClientProvider>
  );
}
