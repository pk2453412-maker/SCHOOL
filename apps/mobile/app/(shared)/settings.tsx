import React, { useEffect, useState } from "react";
import { Linking, Switch, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  Building2,
  Fingerprint,
  HelpCircle,
  Layers,
  LogOut,
  Shield,
  Smartphone,
  Trash2,
  Wifi,
} from "lucide-react-native";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  AppHeader,
  AppScreen,
  AppText,
  Avatar,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  SegmentedControl,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import {
  checkBiometricAvailability,
  promptBiometricUnlock,
  type BiometricAvailability,
} from "@/security/biometric-lock";
import { clearTemporaryPrivateDocuments } from "@/storage/file-manager";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore, type ThemePreference } from "@/stores/preferences.store";

export default function MobileSettingsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);

  const themeMode = usePreferencesStore((s) => s.themeMode);
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const language = usePreferencesStore((s) => s.language);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const lowBandwidth = usePreferencesStore((s) => s.lowBandwidthMode);
  const setLowBandwidth = usePreferencesStore((s) => s.setLowBandwidthMode);
  const biometricEnabled = usePreferencesStore((s) => s.biometricLockEnabled);
  const setBiometricEnabled = usePreferencesStore((s) => s.setBiometricLockEnabled);

  const [bioInfo, setBioInfo] = useState<BiometricAvailability>({
    supported: false,
    enrolled: false,
    types: [],
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const env = getMobilePublicEnvironment();
  const isDevMode = __DEV__ || env.appEnv === "development" || env.appEnv === "test";

  useEffect(() => {
    void checkBiometricAvailability().then(setBioInfo);
  }, []);

  const handleToggleBiometric = async () => {
    if (biometricEnabled) {
      setBiometricEnabled(false);
      setStatusMessage("Biometric lock disabled.");
      return;
    }
    if (!bootstrap?.capabilities.mobilePolicy.biometricLockAllowed) {
      setStatusMessage("Disabled by school policy.");
      return;
    }
    const res = await promptBiometricUnlock("Enable biometric app lock");
    if (res.success) {
      setBiometricEnabled(true);
      setStatusMessage("Biometric lock enabled.");
    } else {
      setStatusMessage(res.error ?? "Device biometric enrollment required.");
    }
  };

  return (
    <AppScreen header={<AppHeader title={t("Settings")} showBack />}>
      {statusMessage ? (
        <Toast message={statusMessage} tone="info" onDismiss={() => setStatusMessage(null)} />
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Account")} />
        <SurfaceGroup>
          <ListRow
            title={bootstrap?.user.fullName ?? t("Account")}
            subtitle={bootstrap?.school.name ?? env.appName}
            leading={<Avatar name={bootstrap?.user.fullName ?? "AR"} size={36} />}
          />
          <ListRow
            title={t("Security")}
            leading={<Shield size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/security")}
          />
          <ListRow
            title={t("Workspaces & Context")}
            leading={<Building2 size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(workspace)/select")}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.md }}>
        <SectionHeader title={t("Preferences")} />
        <View style={{ gap: spacing.xs }}>
          <AppText variant="micro" tone="secondary">
            {t("Language")}
          </AppText>
          <SegmentedControl<"auto" | "en" | "hi">
            value={language ?? "auto"}
            onChange={(next) => setLanguage(next === "auto" ? null : next)}
            options={[
              { value: "auto", label: t("Default") },
              { value: "en", label: "English" },
              { value: "hi", label: "हिंदी" },
            ]}
          />
        </View>

        <View style={{ gap: spacing.xs }}>
          <AppText variant="micro" tone="secondary">
            {t("Appearance")}
          </AppText>
          <SegmentedControl<ThemePreference>
            value={themeMode}
            onChange={setThemeMode}
            options={[
              { value: "system", label: t("System") },
              { value: "light", label: t("Light") },
              { value: "dark", label: t("Dark") },
            ]}
          />
        </View>

        <SurfaceGroup>
          <ListRow
            title={t("Notifications")}
            leading={<Bell size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/notification-preferences")}
          />
          <ListRow
            title={t("Low bandwidth mode")}
            leading={<Wifi size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            trailing={
              <Switch
                accessibilityLabel={t("Low bandwidth mode")}
                value={lowBandwidth}
                onValueChange={setLowBandwidth}
              />
            }
          />
          <ListRow
            title={t("Biometric lock")}
            subtitle={bioInfo.supported && bioInfo.enrolled ? bioInfo.types.join(", ") : undefined}
            leading={<Fingerprint size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            trailing={
              <Switch
                accessibilityLabel={t("Biometric lock")}
                value={biometricEnabled}
                onValueChange={() => void handleToggleBiometric()}
              />
            }
          />
          <ListRow
            title={t("Offline queue")}
            leading={<Layers size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(shared)/offline-queue")}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Support")} />
        <SurfaceGroup>
          <ListRow
            title={t("Clear Downloaded Cache")}
            leading={<Trash2 size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            onPress={async () => {
              await clearTemporaryPrivateDocuments();
              setStatusMessage("Temporary downloaded files cleared.");
            }}
          />
          <ListRow
            title="Privacy & Help"
            leading={<HelpCircle size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => void Linking.openURL(`${env.portalBaseUrl}/privacy-policy`)}
          />
          <ListRow
            title="Version"
            showDivider={isDevMode}
            trailing={<AppText variant="micro" tone="secondary" tabular>v{env.appVersion}</AppText>}
          />
          {isDevMode ? (
            <ListRow
              title={t("Developer Diagnostics")}
              leading={<Smartphone size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(shared)/dev-diagnostics")}
            />
          ) : null}
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Session")} />
        <SurfaceGroup>
          <ListRow
            title={t("Sign out")}
            destructive
            leading={<LogOut size={17} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
            showDivider={false}
            onPress={async () => {
              await performSecureLogout();
              router.replace(getFallbackRouteForUnauthenticated());
            }}
          />
        </SurfaceGroup>
      </View>
    </AppScreen>
  );
}
