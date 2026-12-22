import React from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays,
  Plus } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
  ScreenHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import type { TransportManagerDashboardPayload } from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportEventsScreen() {
  const router = useRouter();
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const events = (query.data?.extendedCollections?.schoolEvents ?? []) as Array<{
    id: string;
    title: string;
    category: string;
    startAt: string;
    venue?: string | null;
    status: string;
  }>;

  return (
    <AppScreen>
      <ScreenHeader title={t("Events & Special Trips")} subtitle={`${events.length} upcoming event(s)`} />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SurfaceGroup style={{ padding: spacing.md, gap: 4 }}>
          <AppText variant="bodyMedium" color={colors.textPrimary}>Parental Consent Gate</AppText>
          <AppText variant="micro" tone="secondary">
            Educational tours, sports meets & function shuttles require verified parent consent before boarding confirmation.
          </AppText>
        </SurfaceGroup>

        {query.isError ? <ErrorBanner message={query.error?.message ?? "Unable to load events"} onRetry={() => void query.refetch()} /> : null}
        {query.isLoading ? (
          <SkeletonList count={3} />
        ) : events.length === 0 ? (
          <SurfaceGroup style={{ padding: spacing.lg, gap: 10 }}>
            <AppText variant="meta" tone="secondary">No upcoming published school events currently linked to transport.</AppText>
            <AppButton compact variant="primary" label={t("Schedule Trip")} icon={<Plus size={14} color="#FFFFFF" />} onPress={() => router.push("/(transport)/trips")} />
          </SurfaceGroup>
        ) : (
          events.map((ev) => (
            <SurfaceGroup key={ev.id} style={{ padding: spacing.md, gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <CalendarDays size={15} color={colors.accent} />
                    <AppText variant="bodyMedium" color={colors.textPrimary}>{ev.title}</AppText>
                  </View>
                  <AppText variant="micro" tone="secondary">
                    {ev.category} • {new Date(ev.startAt).toLocaleString()} • {ev.venue ?? "Off-campus"}
                  </AppText>
                </View>
                <TransportStatusBadge label={ev.status} status={ev.status === "PUBLISHED" ? "AVAILABLE" : "PENDING"} isDark={isDark} />
              </View>
              <AppButton compact variant="outline" label="Schedule Event Bus" onPress={() => router.push("/(transport)/trips")} />
            </SurfaceGroup>
          ))
        )}
      </ScrollView>
    </AppScreen>
  );
}
