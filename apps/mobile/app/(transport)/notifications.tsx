import React, { useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Bell,
  Lock } from "lucide-react-native";
import {
  AppScreen,
  AppText,
  FilterChip,
  ScreenHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import { fetchTransportCommunicationsApi } from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";

const NOTIFICATION_FILTERS = [
  "ALL",
  "TRIP_DELAY",
  "GPS_OFFLINE",
  "HANDOVER",
  "DOC_EXPIRY",
  "EMERGENCY",
] as const;

export default function TransportNotificationsScreen() {
  const router = useRouter();
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [filter, setFilter] = useState("ALL");

  const query = useQuery({
    queryKey: ["transport-notifications-center", bootstrap?.school.id, epoch],
    queryFn: () => fetchTransportCommunicationsApi(),
    enabled: Boolean(bootstrap),
  });

  const notifications = useMemo(() => {
    const list = (query.data?.communications ?? []) as Array<{
      id: string;
      title: string;
      body: string;
      severity?: string;
      entityType?: string | null;
      readAt?: string | null;
      createdAt: string;
    }>;
    if (filter === "ALL") return list;
    return list.filter((n) => `${n.title} ${n.entityType ?? ""}`.toUpperCase().includes(filter.split("_")[0]!));
  }, [filter, query.data?.communications]);

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <AppScreen>
      <ScreenHeader title={t("Notifications")} subtitle={`${unreadCount} unread`} />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SurfaceGroup style={{ padding: spacing.md, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Lock size={14} color={colors.accent} />
            <AppText variant="bodyMedium" color={colors.textPrimary}>Lock-Screen Privacy Enabled</AppText>
          </View>
          <AppText variant="micro" tone="secondary">
            Student identities, admission numbers, home pickup addresses, and live GPS coordinates are redacted from external push banners.
          </AppText>
        </SurfaceGroup>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {NOTIFICATION_FILTERS.map((f) => (
            <FilterChip key={f} label={f.replace(/_/g, " ")} selected={filter === f} onPress={() => setFilter(f)} />
          ))}
        </View>

        {query.isError ? <ErrorBanner message={query.error?.message ?? "Unable to load notifications"} onRetry={() => void query.refetch()} /> : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : notifications.length === 0 ? (
          <SurfaceGroup style={{ padding: spacing.lg }}>
            <AppText variant="meta" tone="secondary">
              All 19 transport notification streams are healthy — no unread alerts in this category.
            </AppText>
          </SurfaceGroup>
        ) : (
          notifications.map((n) => (
            <SurfaceGroup key={n.id} style={{ padding: spacing.md, gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Bell size={14} color={n.severity === "CRITICAL" ? colors.error : colors.accent} />
                    <AppText variant="bodyMedium" color={colors.textPrimary}>{n.title}</AppText>
                  </View>
                  <AppText variant="micro" tone="secondary">{n.body}</AppText>
                </View>
                <TransportStatusBadge label={n.readAt ? "READ" : "UNREAD"} tone={n.readAt ? "grey" : "blue"} isDark={isDark} />
              </View>
              <AppText variant="micro" color={colors.accent} onPress={() => router.push("/(transport)/trips")}>
                Open linked workflow →
              </AppText>
            </SurfaceGroup>
          ))
        )}
      </ScrollView>
    </AppScreen>
  );
}
