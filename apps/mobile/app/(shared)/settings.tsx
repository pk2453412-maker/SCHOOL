import React, { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Bell, Check, Fingerprint, Globe, Layers, Moon, Shield, Smartphone, Trash2, Wifi } from "lucide-react-native";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { useAppLocale } from "@/localization/i18n";
import {
  checkBiometricAvailability,
  promptBiometricUnlock,
  type BiometricAvailability,
} from "@/security/biometric-lock";
import { clearTemporaryPrivateDocuments } from "@/storage/file-manager";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore, type ThemePreference } from "@/stores/preferences.store";
import { useAppTheme } from "@/theme/ThemeProvider";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";

export default function MobileSettingsScreen() {
  const router = useRouter();
  const { colors, radius } = useAppTheme();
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

  const [bioInfo, setBioInfo] = useState<BiometricAvailability>({ supported: false, enrolled: false, types: [] });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const env = getMobilePublicEnvironment();

  useEffect(() => {
    void checkBiometricAvailability().then(setBioInfo);
  }, []);

  const handleToggleBiometric = async () => {
    if (biometricEnabled) {
      setBiometricEnabled(false);
      setStatusMessage("Local biometric app lock disabled.");
      return;
    }
    if (!bootstrap?.capabilities.mobilePolicy.biometricLockAllowed) {
      setStatusMessage("Biometric app lock is disabled by school mobile policy.");
      return;
    }
    const res = await promptBiometricUnlock("Enable Arclivo biometric app lock");
    if (res.success) {
      setBiometricEnabled(true);
      setStatusMessage("Local biometric lock enabled. No biometric data leaves your device.");
    } else {
      setStatusMessage(res.error ?? "Biometric enrollment is required on this device.");
    }
  };

  return (
    <AppScreen header={<AppHeader title="App Preferences & Privacy" showBack />}>
      {statusMessage ? (
        <Text style={{ fontSize: 12, fontWeight: "600", color: colors.accent }}>{statusMessage}</Text>
      ) : null}

      <AppCard
        title={bootstrap?.user.fullName ?? "Account"}
        subtitle={`${bootstrap?.school.name ?? "Arclivo"} • App v${env.appVersion} (${env.appEnv})`}
      >
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          Session credentials use OS SecureStore only. Analytics/ad trackers remain disabled.
        </Text>
      </AppCard>

      <AppCard title={t("Language")} subtitle="English, Hindi, or school default">
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {[
            { label: "School Default", val: null as "en" | "hi" | null },
            { label: "English", val: "en" as const },
            { label: "हिंदी (Hindi)", val: "hi" as const },
          ].map((opt) => {
            const active = language === opt.val;
            return (
              <Pressable
                key={String(opt.val)}
                onPress={() => setLanguage(opt.val)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  borderWidth: 1,
                  borderColor: active ? colors.accent : colors.border,
                  backgroundColor: active ? colors.accentSoft : colors.card,
                  borderRadius: radius.pill,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                <Globe size={14} color={active ? colors.accent : colors.textSecondary} />
                <Text style={{ fontSize: 12, fontWeight: "700", color: colors.text }}>{opt.label}</Text>
                {active ? <Check size={14} color={colors.accent} /> : null}
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <AppCard title="Theme Mode">
        <View style={{ flexDirection: "row", gap: 8 }}>
          {(["system", "light", "dark"] as ThemePreference[]).map((mode) => {
            const active = themeMode === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => setThemeMode(mode)}
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  borderWidth: 1,
                  borderColor: active ? colors.accent : colors.border,
                  backgroundColor: active ? colors.accentSoft : colors.card,
                  borderRadius: radius.md,
                  paddingVertical: 10,
                }}
              >
                <Moon size={14} color={active ? colors.accent : colors.textSecondary} />
                <Text style={{ fontSize: 12, fontWeight: "700", color: colors.text, textTransform: "capitalize" }}>
                  {mode}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <AppCard
        title={t("Low bandwidth mode")}
        subtitle="Disables auto-video preload and optimizes transfers on slower networks."
      >
        <AppButton
          label={lowBandwidth ? "Low-Bandwidth Mode: ON" : "Low-Bandwidth Mode: OFF"}
          variant={lowBandwidth ? "primary" : "secondary"}
          onPress={() => setLowBandwidth(!lowBandwidth)}
          icon={<Wifi size={15} color={lowBandwidth ? colors.accentForeground : colors.text} />}
        />
      </AppCard>

      <AppCard
        title={t("Biometric lock")}
        subtitle={
          bioInfo.supported && bioInfo.enrolled
            ? `Available: ${bioInfo.types.join(", ") || "Device Biometric"}`
            : "Requires OS biometric/passcode setup on a physical device."
        }
      >
        <AppButton
          label={biometricEnabled ? "Biometric Lock: ENABLED" : "Enable Biometric App Lock"}
          variant={biometricEnabled ? "primary" : "secondary"}
          onPress={handleToggleBiometric}
          icon={<Fingerprint size={15} color={biometricEnabled ? colors.accentForeground : colors.text} />}
        />
      </AppCard>

      <AppCard title="Storage, Sync & Account Tools">
        <View style={{ gap: 8 }}>
          <AppButton
            label="Notification Preferences & Push"
            variant="secondary"
            onPress={() => router.push("/(shared)/notification-preferences")}
            icon={<Bell size={15} color={colors.text} />}
          />
          <AppButton
            label="Active Device Sessions & Security"
            variant="secondary"
            onPress={() => router.push("/(shared)/security")}
            icon={<Shield size={15} color={colors.text} />}
          />
          <AppButton
            label="Offline Draft Queue"
            variant="secondary"
            onPress={() => router.push("/(shared)/offline-queue")}
            icon={<Layers size={15} color={colors.text} />}
          />
          <AppButton
            label="Clear Temporary Downloaded Files"
            variant="outline"
            onPress={async () => {
              await clearTemporaryPrivateDocuments();
              setStatusMessage("Temporary downloaded documents removed from device cache.");
            }}
            icon={<Trash2 size={15} color={colors.accent} />}
          />
          <AppButton
            label="Privacy Policy & Support"
            variant="ghost"
            onPress={() => void Linking.openURL(`${env.portalBaseUrl}/privacy-policy`)}
            icon={<Smartphone size={15} color={colors.textSecondary} />}
          />
        </View>
      </AppCard>
    </AppScreen>
  );
}
