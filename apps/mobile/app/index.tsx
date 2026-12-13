import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  buildQueryPath,
  compareSemverVersions,
  MOBILE_ENDPOINTS,
  type MobileBootstrapPayload,
  type MobilePublicConfig,
} from "@arclivo/api-client";
import { mobileApi, MobileApiError, refreshMobileSessionSingleFlight } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { readRefreshTokenSecurely } from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function BootstrapScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [statusLabel, setStatusLabel] = useState("Connecting to Arclivo School Cloud...");

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const env = getMobilePublicEnvironment();
      const platform = Platform.OS === "ios" ? "IOS" : "ANDROID";

      try {
        const config = await mobileApi.get<MobilePublicConfig>(
          buildQueryPath(MOBILE_ENDPOINTS.config, {
            platform,
            channel: env.channel,
          }),
          { skipAuth: true, timeoutMs: 10_000 },
        );

        if (!active) return;

        if (config.maintenance.enabled) {
          router.replace({
            pathname: "/(workspace)/maintenance",
            params: { message: config.maintenance.message ?? undefined },
          });
          return;
        }

        if (compareSemverVersions(env.appVersion, config.minSupportedVersion) < 0) {
          router.replace({
            pathname: "/(workspace)/force-update",
            params: {
              minVersion: config.minSupportedVersion,
              recommendedVersion: config.recommendedVersion,
              portalUrl: config.approvedUrls.supportUrl,
            },
          });
          return;
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof MobileApiError && err.status === 503) {
          router.replace("/(workspace)/maintenance");
          return;
        }
        // Offline or unreachable config check should still allow local restore attempt below
      }

      const storedRefresh = await readRefreshTokenSecurely().catch(() => null);
      if (!active) return;
      if (env.brandedApp && env.schoolCode && env.schoolName) {
        useAuthStore.getState().setSelectedSchool({
          schoolCode: env.schoolCode,
          schoolName: env.schoolName,
          logoUrl: null,
          supportedLoginMethods: ["school-code", "email"],
        });
      }
      const authRoute = env.brandedApp ? "/(auth)/login" : "/(auth)/school-select";

      if (!storedRefresh) {
        router.replace(authRoute);
        return;
      }

      setStatusLabel("Verifying device session...");
      const refreshedToken = await refreshMobileSessionSingleFlight().catch(() => null);
      if (!active) return;

      if (!refreshedToken) {
        router.replace(env.brandedApp ? "/(auth)/login" : "/(auth)/school-select");
        return;
      }

      try {
        const profile = await mobileApi.get<MobileBootstrapPayload>(MOBILE_ENDPOINTS.me);
        if (!active) return;

        const authStore = useAuthStore.getState();
        authStore.setBootstrap(profile);
        authStore.setBiometricUnlocked(!usePreferencesStore.getState().biometricLockEnabled);
        usePreferencesStore.getState().applySchoolPolicyDefaults(profile.capabilities.mobilePolicy);

        if (profile.workspaces.availableRoles.length > 1) {
          router.replace("/(workspace)/select");
        } else {
          router.replace(homeRouteForRole(useAuthStore.getState().activeRole) as never);
        }
      } catch {
        if (!active) return;
        router.replace(env.brandedApp ? "/(auth)/login" : "/(auth)/school-select");
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background,
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        gap: 14,
      }}
    >
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>
        Arclivo School Cloud
      </Text>
      <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: "center" }}>
        {statusLabel}
      </Text>
    </View>
  );
}
