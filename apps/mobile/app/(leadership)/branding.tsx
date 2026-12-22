import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Palette, Smartphone } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

interface MobileSettingsRes {
  schoolName?: string;
  schoolCode?: string;
  policy?: {
    accentColorHex?: string;
    darkAccentColorHex?: string;
    biometricLockAllowed?: boolean;
    offlineDraftsEnabled?: boolean;
    lowBandwidthDefault?: boolean;
    pushNotificationsEnabled?: boolean;
    defaultLanguage?: string;
  };
  activeDevices?: Array<{ platform: string; count: number }>;
  pushDeliveryStats?: Array<{ status: string; count: number }>;
}

export default function SchoolBrandingScreen() {
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const env = getMobilePublicEnvironment();
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const q = useQuery({
    queryKey: ["leadership-mobile-branding", schoolId, epoch],
    enabled: Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<MobileSettingsRes>("/api/v1/school/settings/mobile", { signal }),
  });

  const policy = q.data?.policy;
  const accent = policy?.accentColorHex ?? bootstrap?.school.accentColorHex ?? colors.accent;
  const darkAccent = policy?.darkAccentColorHex ?? bootstrap?.school.darkAccentColorHex ?? colors.accent;

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title="App Branding & Release" subtitle={bootstrap?.school.name} showBack />}
    >
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Active School App Identity" />
          <SurfaceGroup>
            <ListRow
              leading={<Smartphone size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              title={q.data?.schoolName ?? bootstrap?.school.name ?? "School App"}
              subtitle={`Code: ${q.data?.schoolCode ?? bootstrap?.school.code ?? "—"}`}
              trailing={<StatusIndicator label={env.brandedApp ? "BRANDED" : "SHARED"} tone="success" showIcon={false} />}
            />
            <ListRow
              leading={<Palette size={18} color={accent} strokeWidth={ICON_STROKE_WIDTH} />}
              title="Light / Dark Accent Colors"
              subtitle={`${accent} • ${darkAccent}`}
              trailing={
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: accent }} />
                  <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: darkAccent }} />
                </View>
              }
              showDivider={false}
            />
          </SurfaceGroup>
        </View>

        {q.isLoading ? (
          <DirectorySkeleton rows={3} />
        ) : q.isError ? (
          <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <>
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Runtime Mobile Policy" />
              <SurfaceGroup>
                <ListRow title="Biometric Lock Allowed" trailing={<StatusIndicator label={policy?.biometricLockAllowed ? "ON" : "OFF"} tone={policy?.biometricLockAllowed ? "success" : "neutral"} showIcon={false} />} />
                <ListRow title="Offline Drafts" trailing={<StatusIndicator label={policy?.offlineDraftsEnabled ? "ON" : "OFF"} tone={policy?.offlineDraftsEnabled ? "success" : "neutral"} showIcon={false} />} />
                <ListRow title="Push Notifications" trailing={<StatusIndicator label={policy?.pushNotificationsEnabled ? "ON" : "OFF"} tone={policy?.pushNotificationsEnabled ? "success" : "neutral"} showIcon={false} />} />
                <ListRow title="Default Language" showDivider={false} trailing={<AppText variant="bodyMedium">{(policy?.defaultLanguage ?? "en").toUpperCase()}</AppText>} />
              </SurfaceGroup>
            </View>

            {(q.data?.activeDevices ?? []).length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title="Registered Devices" />
                <SurfaceGroup>
                  {(q.data?.activeDevices ?? []).map((d, idx, arr) => (
                    <ListRow
                      key={d.platform}
                      title={d.platform}
                      trailing={<AppText variant="bodyMedium" tabular>{d.count}</AppText>}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              </View>
            ) : null}
          </>
        )}

        <AppText variant="micro" tone="secondary">
          Theme colors, logos, and mobile policies sync at runtime. Changing the Android launcher icon, package ID, or installed app display name requires a new signed Android APK release.
        </AppText>
      </View>
    </AppScreen>
  );
}
