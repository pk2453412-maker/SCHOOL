import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  buildQueryPath,
  compareSemverVersions,
  MOBILE_ENDPOINTS,
  type MobileBootstrapPayload,
  type MobilePublicConfig,
} from "@arclivo/api-client";
import { ShieldCheck } from "lucide-react-native";
import {
  isSessionAuthError,
  mobileApi,
  MobileApiError,
  refreshMobileSessionSingleFlight,
  toConciseErrorMessage,
} from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
  useAppTheme,
} from "@/design-system";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { useAppLocale } from "@/localization/i18n";
import {
  readRefreshTokenSecurely,
  readSelectedSchoolCode,
  readSelectedSchoolSummary,
  saveSelectedSchoolSummary,
} from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { usePreferencesStore } from "@/stores/preferences.store";

export default function BootstrapScreen() {
  const router = useRouter();
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [bootError, setBootError] = useState<{ message: string; fatalConfig?: boolean } | null>(null);
  const [attemptKey, setAttemptKey] = useState(0);

  const retryBootstrap = useCallback(() => {
    setBootError(null);
    setAttemptKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const env = getMobilePublicEnvironment();
      if (!env.isConfigured) {
        setBootError({
          message:
            env.configError ??
            "Missing EXPO_PUBLIC_API_BASE_URL. Configure apps/mobile/.env and restart Expo.",
          fatalConfig: true,
        });
        return;
      }

      const authStore = useAuthStore.getState();
      authStore.setAuthState("initializing");
      const platform = Platform.OS === "ios" ? "IOS" : "ANDROID";

      try {
        const config = await mobileApi.get<MobilePublicConfig>(
          buildQueryPath(MOBILE_ENDPOINTS.config, { platform, channel: env.channel }),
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
        if (
          err instanceof MobileApiError &&
          (err.category === "unreachable" || err.category === "timeout" || err.category === "offline")
        ) {
          authStore.setAuthState("temporarily_unavailable");
          setBootError({ message: t(toConciseErrorMessage(err)) });
          return;
        }
      }

      const [savedSummary, savedCode, refreshToken] = await Promise.all([
        readSelectedSchoolSummary(),
        readSelectedSchoolCode(),
        readRefreshTokenSecurely(),
      ]);

      if (savedSummary && !authStore.selectedSchool) {
        authStore.setSelectedSchool(savedSummary);
      } else if (savedCode && !authStore.selectedSchool) {
        authStore.setSelectedSchool({
          schoolCode: savedCode,
          schoolName: env.schoolName ?? savedCode,
          logoUrl: null,
          supportedLoginMethods: ["school-code", "email"],
        });
      }

      if (!refreshToken) {
        if (env.brandedApp && env.schoolCode && env.schoolName) {
          authStore.setSelectedSchool({
            schoolCode: env.schoolCode,
            schoolName: env.schoolName,
            logoUrl: null,
            supportedLoginMethods: ["school-code", "email"],
          });
          authStore.setAuthState("unauthenticated");
          router.replace("/(auth)/login");
          return;
        }
        if (savedSummary || savedCode) {
          authStore.setAuthState("unauthenticated");
          router.replace("/(auth)/login");
          return;
        }
        authStore.setAuthState("school_selection_required");
        router.replace("/(auth)/school-select");
        return;
      }

      try {
        await refreshMobileSessionSingleFlight();
        const me = await mobileApi.get<MobileBootstrapPayload>(MOBILE_ENDPOINTS.me);
        if (!active) return;

        authStore.setBootstrap(me);
        const restoredSchool = {
          schoolCode: me.school.code,
          schoolName: me.school.name,
          logoUrl: me.school.logoUrl,
          supportedLoginMethods: savedSummary?.supportedLoginMethods ?? ["school-code", "email"],
        };
        authStore.setSelectedSchool(restoredSchool);
        await saveSelectedSchoolSummary(restoredSchool);

        if (usePreferencesStore.getState().biometricLockEnabled && me.capabilities.mobilePolicy.biometricLockAllowed) {
          authStore.setBiometricUnlocked(false);
        }

        if (me.unreadNotificationCount > 0) {
          void useOfflineQueueStore.getState().clearSyncedForUser(me.user.id, me.school.id);
        }

        if (me.workspaces.availableRoles.length > 1) {
          router.replace("/(workspace)/select");
        } else {
          router.replace(homeRouteForRole(useAuthStore.getState().activeRole, me) as never);
        }
      } catch (err) {
        if (!active) return;
        if (isSessionAuthError(err)) {
          useAuthStore
            .getState()
            .expireSession(
              err.category === "revoked" ? "revoked" : "expired",
              t("Session expired. Sign in again."),
            );
          router.replace(
            useAuthStore.getState().selectedSchool ? "/(auth)/login" : "/(auth)/school-select",
          );
          return;
        }
        useAuthStore.getState().setAuthState("temporarily_unavailable");
        setBootError({
          message: t(toConciseErrorMessage(err, "Couldn't connect. Try again.")),
        });
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [attemptKey, router, t]);

  return (
    <AppScreen scrollable={false} maxWidth={440}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: spacing.md,
          paddingHorizontal: spacing.xl,
        }}
      >
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: radius.lg,
            backgroundColor: colors.accent,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ShieldCheck size={24} color={colors.accentForeground} />
        </View>

        <AppText variant="sectionTitle" align="center">
          {getMobilePublicEnvironment().appName}
        </AppText>

        {bootError ? (
          <View style={{ width: "100%", maxWidth: 320, gap: spacing.md, marginTop: spacing.xs }}>
            <AppText variant="meta" tone="secondary" align="center">
              {bootError.message}
            </AppText>
            <AppButton
              label={t("Retry")}
              onPress={retryBootstrap}
              variant={bootError.fatalConfig ? "outline" : "primary"}
            />
            {!bootError.fatalConfig ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.replace(
                    useAuthStore.getState().selectedSchool ? "/(auth)/login" : "/(auth)/school-select",
                  )
                }
                style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}
              >
                <AppText variant="bodyMedium" color={colors.accent}>
                  {t("Sign in")}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <ActivityIndicator size="small" color={colors.accent} />
        )}
      </View>
    </AppScreen>
  );
}
