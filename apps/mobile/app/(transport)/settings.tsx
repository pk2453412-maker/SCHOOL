import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Globe, LogOut, MapPin, Moon, ShieldCheck, Smartphone, Sun } from "lucide-react-native";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import {
  AppButton,
  AppScreen,
  AppText,
  Avatar,
  ConfirmationDialog,
  FilterChip,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { ActionListRow } from "@/features/transport-manager/TransportDesignAdapters";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { mobileApi } from "@/api/session-client";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { useOfflineQueueStore } from "@/stores/offline.store";

export default function TransportSettingsScreen() {
  const router = useRouter();
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t, language } = useTransportLocale();
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);

  const bootstrap = useAuthStore((s) => s.bootstrap);
  const resetAll = useAuthStore((s) => s.resetAll);
  const purgeOffline = useOfflineQueueStore((s) => s.purgeAllOperations);

  const [mapShowStops, setMapShowStops] = useState(true);
  const [pushDelayOnly, setPushDelayOnly] = useState(true);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const performLogout = async () => {
    setLogoutOpen(false);
    await mobileApi.post(MOBILE_ENDPOINTS.logout, {}).catch(() => undefined);
    purgeOffline();
    await clearPrivateMobileQueryCache();
    resetAll({ preserveSelectedSchool: true });
    router.replace("/login" as never);
  };

  return (
    <AppScreen>
      <ScreenHeader title={t("Settings")} subtitle={bootstrap?.school.name ?? "Arclivo ERP"} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 }}>
        <SurfaceGroup style={{ padding: spacing.md, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Avatar name={bootstrap?.user.fullName ?? "TM"} uri={bootstrap?.school.logoUrl ?? null} size={46} />
            <View style={{ flex: 1 }}>
              <AppText variant="bodyMedium" color={colors.textPrimary}>{bootstrap?.user.fullName}</AppText>
              <AppText variant="micro" tone="secondary">
                {[bootstrap?.school.name, bootstrap?.branch?.currentBranch?.name, bootstrap?.academicSession?.currentSession?.name].filter(Boolean).join(" • ")}
              </AppText>
            </View>
          </View>
        </SurfaceGroup>

        <SectionHeader title="Language & Appearance" />
        <SurfaceGroup style={{ padding: spacing.md, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Globe size={16} color={colors.accent} />
            <AppText variant="bodyMedium" color={colors.textPrimary}>Language</AppText>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <FilterChip label="English" selected={language === "en"} onPress={() => void setLanguage("en")} />
            <FilterChip label="हिन्दी (Hindi)" selected={language === "hi"} onPress={() => void setLanguage("hi")} />
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 }}>
            {isDark ? <Moon size={16} color={colors.accent} /> : <Sun size={16} color={colors.accent} />}
            <AppText variant="bodyMedium" color={colors.textPrimary}>Theme Preference</AppText>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <FilterChip label="Light Theme" selected={themeMode === "light"} onPress={() => void setThemeMode("light")} />
            <FilterChip label="Dark Theme" selected={themeMode === "dark"} onPress={() => void setThemeMode("dark")} />
            <FilterChip label="System" selected={themeMode === "system"} onPress={() => void setThemeMode("system")} />
          </View>
        </SurfaceGroup>

        <SectionHeader title="Map & Notification Preferences" />
        <SurfaceGroup style={{ padding: spacing.md, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <MapPin size={16} color={colors.accent} />
            <AppText variant="bodyMedium" color={colors.textPrimary}>Map Display</AppText>
          </View>
          <AppButton
            compact
            variant={mapShowStops ? "primary" : "outline"}
            label={mapShowStops ? "Show All Route Stop Markers: ON" : "Show All Route Stop Markers: OFF"}
            onPress={() => setMapShowStops((p) => !p)}
          />
          <AppButton
            compact
            variant={pushDelayOnly ? "primary" : "outline"}
            label={pushDelayOnly ? "Privacy-Redacted Lock-Screen Alerts: ON" : "Lock-Screen Alerts: Standard"}
            onPress={() => setPushDelayOnly((p) => !p)}
          />
        </SurfaceGroup>

        <SectionHeader title="Security & Session" />
        <SurfaceGroup>
          <ActionListRow
            title="Active Devices & Session Security"
            subtitle="Inspect signed-in devices or change password"
            leftIcon={<Smartphone size={18} color={colors.accent} />}
            onPress={() => router.push("/(staff-common)/security" as never)}
          />
          <ActionListRow
            title="Data Privacy & Compliance Policy"
            subtitle="Multi-tenant isolation, location expiry & RBAC boundary"
            leftIcon={<ShieldCheck size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/notifications")}
          />
        </SurfaceGroup>

        <AppText variant="micro" tone="secondary" style={{ textAlign: "center" }}>
          Arclivo Transport Manager Workspace • v10.15
        </AppText>

        <AppButton
          variant="danger"
          label={t("Sign Out")}
          icon={<LogOut size={16} color="#FFFFFF" />}
          onPress={() => setLogoutOpen(true)}
        />
      </ScrollView>

      <ConfirmationDialog
        visible={logoutOpen}
        title={t("Sign Out")}
        message="Signing out clears cached fleet telemetry and queued drafts safely from this device."
        confirmLabel={t("Sign Out")}
        destructive
        onConfirm={() => void performLogout()}
        onCancel={() => setLogoutOpen(false)}
      />
    </AppScreen>
  );
}
