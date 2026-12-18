import React, { useState } from "react";
import { Platform, View } from "react-native";
import { Redirect } from "expo-router";
import { Activity, Server } from "lucide-react-native";
import { getLatestSafeApiDiagnostic, getRecentSafeApiDiagnostics } from "@/api/http-core";
import {
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

export default function DevDiagnosticsScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const env = getMobilePublicEnvironment();
  const authState = useAuthStore((s) => s.authState);
  const selectedSchool = useAuthStore((s) => s.selectedSchool);
  const activeRole = useAuthStore((s) => s.activeRole);
  const workspaceEpoch = useAuthStore((s) => s.workspaceEpoch);

  const [healthResult, setHealthResult] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  // Strictly disabled in preview/staging/production builds (Requirement 26).
  const isDevMode = __DEV__ || env.appEnv === "development" || env.appEnv === "test";
  if (!isDevMode) {
    return <Redirect href="/(shared)/settings" />;
  }

  const latest = getLatestSafeApiDiagnostic();
  const recent = getRecentSafeApiDiagnostics().slice(0, 8);

  const runHealthCheck = async () => {
    if (!env.apiBaseUrl) {
      setHealthResult("API base URL is unconfigured.");
      return;
    }
    setChecking(true);
    const started = Date.now();
    try {
      const res = await fetch(`${env.apiBaseUrl}/api/health`, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(8000),
      });
      setHealthResult(`HTTP ${res.status} · ${Date.now() - started} ms`);
    } catch (err) {
      setHealthResult(err instanceof Error ? err.message : "Health probe failed.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <AppScreen header={<ScreenHeader title={t("Developer Diagnostics")} showBack />}>
      <Toast message={healthResult} tone="info" onDismiss={() => setHealthResult(null)} />

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Environment" />
        <SurfaceGroup>
          <ListRow title="API Host" subtitle={env.apiBaseUrl || "Unconfigured"} />
          <ListRow title="Environment" subtitle={`${env.appEnv} · ${env.channel}`} />
          <ListRow
            title="Runtime"
            subtitle={`v${env.appVersion} · ${Platform.OS} ${String(Platform.Version ?? "")}`}
            showDivider={false}
          />
        </SurfaceGroup>
        <SecondaryButton
          label={checking ? "Checking..." : "Ping /api/health"}
          loading={checking}
          onPress={() => void runHealthCheck()}
          icon={<Server size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
        />
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Session State" />
        <SurfaceGroup>
          <ListRow title="Auth state" subtitle={authState} />
          <ListRow title="School code" subtitle={selectedSchool?.schoolCode ?? "None"} />
          <ListRow title="Active role" subtitle={`${activeRole ?? "None"} · Epoch #${workspaceEpoch}`} />
          <ListRow
            title="Last request"
            subtitle={
              latest
                ? `${latest.method} ${latest.path} → ${latest.status} (${latest.durationMs}ms)`
                : "None recorded"
            }
            showDivider={false}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Sanitized Requests" />
        {recent.length === 0 ? (
          <EmptyState title="No requests recorded" />
        ) : (
          <SurfaceGroup>
            {recent.map((item, idx) => (
              <ListRow
                key={item.correlationId}
                title={`${item.method} ${item.path}`}
                subtitle={`${item.category} · ${item.durationMs} ms`}
                leading={
                  <Activity
                    size={15}
                    color={item.status >= 400 || item.status === 0 ? colors.error : colors.accent}
                    strokeWidth={ICON_STROKE_WIDTH}
                  />
                }
                trailing={
                  <StatusIndicator
                    label={String(item.status || "ERR")}
                    tone={item.status >= 400 || item.status === 0 ? "error" : "success"}
                    showIcon={false}
                  />
                }
                showDivider={idx < recent.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
      </View>
    </AppScreen>
  );
}
