import React, { useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { List,
  MapPin } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { classifyTelemetryFreshness } from "@arclivo/operations/transport";
import {
  AppScreen,
  AppText,
  ScreenHeader,
  SegmentedControl,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import type { TransportManagerDashboardPayload } from "@/features/transport-manager/transport-api";
import {
  TransportInteractiveMap,
  type LiveMapStopPin,
  type LiveVehicleMapItem,
} from "@/features/transport-manager/TransportInteractiveMap";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportOfflineBanner } from "@/features/transport-manager/TransportOfflineBanner";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";

export default function TransportLiveMapScreen() {
  const router = useRouter();
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const lastSyncedAt = useOfflineQueueStore((s) => s.lastSuccessfulSyncAt);

  const [viewMode, setViewMode] = useState("MAP");
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () =>
      mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
    refetchInterval: 45_000,
  });

  const data = query.data;

  const { mapVehicles, mapStops } = useMemo(() => {
    const routes = data?.routes ?? [];
    const trips = data?.trips ?? [];
    const crew = data?.crew ?? [];

    const stopPins: LiveMapStopPin[] = [];
    for (const r of routes) {
      for (const s of r.stops) {
        stopPins.push({
          id: s.id,
          name: s.stop?.name ?? s.stop?.code ?? `Stop ${s.stopOrder}`,
          stopOrder: s.stopOrder,
          routeId: r.id,
          latitude: s.stop?.latitude ?? null,
          longitude: s.stop?.longitude ?? null,
          scheduledTime: s.pickupTime ?? s.dropTime ?? null,
        });
      }
    }

    const vList: LiveVehicleMapItem[] = (data?.vehicles ?? []).map((v) => {
      const route = routes.find((r) => r.vehicleId === v.id && r.isActive) ?? null;
      const trip =
        trips.find((tr) => tr.vehicleId === v.id && ["IN_PROGRESS", "DELAYED", "READY", "SCHEDULED"].includes(tr.status)) ??
        trips.find((tr) => tr.vehicleId === v.id) ??
        null;
      const driver = crew.find((c) => c.id === trip?.driverEmployeeId) ?? null;
      const conductor = crew.find((c) => c.id === trip?.attendantEmployeeId) ?? null;

      const freshness = classifyTelemetryFreshness(
        v.lastLocation?.recordedAt,
        v.lastLocation?.expiresAt,
        trip?.status ?? null,
      );

      const timeline = (route?.stops ?? []).map((st) => ({
        stopId: st.id,
        stopName: st.stop?.name ?? st.stop?.code ?? `Stop ${st.stopOrder}`,
        stopOrder: st.stopOrder,
        latitude: st.stop?.latitude ?? null,
        longitude: st.stop?.longitude ?? null,
        scheduledTime: trip?.direction === "DROP" ? st.dropTime : st.pickupTime,
        actualTime: null,
        estimatedTime: trip?.status === "DELAYED" ? "Delayed ~est" : trip?.direction === "DROP" ? st.dropTime : st.pickupTime,
        delayMinutes: trip?.status === "DELAYED" ? 10 : 0,
        status: trip?.status === "COMPLETED" ? "COMPLETED" : "SCHEDULED",
      }));

      const picked = trip?.passengerEvents.filter((e) => e.eventType === "BOARDED").length ?? 0;
      const dropped = trip?.passengerEvents.filter((e) => e.eventType === "DROPPED").length ?? 0;

      return {
        vehicleId: v.id,
        vehicleNo: v.vehicleNo,
        name: v.name,
        status: v.status,
        routeId: route?.id ?? null,
        routeName: route ? `${route.code} • ${route.name}` : null,
        tripId: trip?.id ?? null,
        tripStatus: trip?.status ?? null,
        driverName: driver?.displayName ?? null,
        driverPhone: driver?.contactPhone ?? null,
        conductorName: conductor?.displayName ?? null,
        conductorPhone: conductor?.contactPhone ?? null,
        latitude: v.lastLocation?.latitude ?? null,
        longitude: v.lastLocation?.longitude ?? null,
        speedKph: null,
        headingDeg: null,
        recordedAt: v.lastLocation?.recordedAt ?? null,
        freshnessState: freshness.state,
        providerStatus: v.gpsStatus === "LAST_KNOWN" ? "LIVE" : v.gpsStatus,
        distanceCoveredKm: null,
        distanceRemainingKm: null,
        currentStopName: timeline[0]?.stopName ?? null,
        nextStopName: timeline[1]?.stopName ?? timeline[0]?.stopName ?? null,
        estimatedNextArrival: timeline[1]?.estimatedTime ?? null,
        studentsOnboard: Math.max(0, picked - dropped),
        studentsPickedUp: picked,
        studentsDropped: dropped,
        pendingStopsCount: timeline.filter((st) => st.status !== "COMPLETED").length,
        stopsTimeline: timeline,
      };
    });

    return { mapVehicles: vList, mapStops: stopPins };
  }, [data]);

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Live Map")}
        subtitle={data?.gps.configured ? "Real Telemetry Mode" : "GPS Hardware Unconfigured"}
      />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 }}
        refreshControl={
          <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />
        }
      >
        <SegmentedControl
          options={[
            { label: t("Map View"), value: "MAP" },
            { label: t("List View"), value: "LIST" },
          ]}
          value={viewMode}
          onChange={setViewMode}
        />

        <TransportOfflineBanner
          isOffline={query.isError}
          lastSyncedAt={lastSyncedAt}
          hasStaleGps={Boolean(data) && (!data?.gps.configured || mapVehicles.some((v) => v.freshnessState === "GPS_OFFLINE"))}
          onSyncNow={() => {
            void query.refetch();
            void queryClient.invalidateQueries({ queryKey: ["transport-manager-dashboard"] });
          }}
        />

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : query.isError ? (
          <ErrorBanner message={query.error?.message ?? "Unable to load vehicle telemetry."} onRetry={() => void query.refetch()} />
        ) : viewMode === "MAP" ? (
          <TransportInteractiveMap
            vehicles={mapVehicles}
            stops={mapStops}
            providerMessage={data?.gps.providerNotice}
            selectedRouteId={selectedRouteId}
            onSelectRouteId={setSelectedRouteId}
            refreshing={query.isRefetching}
            onRefreshGps={() => void query.refetch()}
            onOpenTripAttendance={() => router.push("/(transport)/trips")}
            onSendDelayAlert={() => router.push("/(transport)/trips")}
            onReportProblem={() => router.push("/(transport)/incidents")}
          />
        ) : (
          <View style={{ gap: spacing.sm }}>
            {mapVehicles.map((v) => (
              <SurfaceGroup key={v.vehicleId} style={{ padding: spacing.md, gap: 6 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                    <List size={15} color={colors.accent} />
                    <AppText variant="bodyMedium" color={colors.textPrimary}>
                      {v.vehicleNo} • {v.routeName ?? v.name}
                    </AppText>
                  </View>
                  <TransportStatusBadge label={t(v.freshnessState)} status={v.freshnessState} isDark={isDark} />
                </View>
                <AppText variant="micro" tone="secondary">
                  {v.latitude != null && v.longitude != null
                    ? `${v.latitude.toFixed(5)}, ${v.longitude.toFixed(5)} • ${v.recordedAt ? new Date(v.recordedAt).toLocaleTimeString() : ""}`
                    : `${t("LOCATION_UNAVAILABLE")} • ${v.providerStatus}`}
                </AppText>
                <AppText variant="micro" tone="secondary">
                  Driver: {v.driverName ?? "Unassigned"} • Onboard: {v.studentsOnboard ?? 0}
                </AppText>
              </SurfaceGroup>
            ))}
          </View>
        )}
      </ScrollView>
    </AppScreen>
  );
}
