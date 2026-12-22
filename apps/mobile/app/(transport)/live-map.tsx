import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Bus, MapPin, Navigation, RefreshCw } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import type {
  TransportManagerDashboardPayload,
  TransportRouteRow,
  TransportTripRow,
  TransportVehicleRow,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

type MapFilter = "ALL" | "RUNNING" | "DELAYED" | "GPS_LIVE";

export default function TransportLiveMapScreen() {
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [viewMode, setViewMode] = useState<"MAP" | "LIST">("MAP");
  const [filter, setFilter] = useState<MapFilter>("ALL");
  const [selectedRouteId, setSelectedRouteId] = useState<string>("ALL");
  const [selectedVehicle, setSelectedVehicle] = useState<TransportVehicleRow | null>(null);

  const dashboardQ = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<TransportManagerDashboardPayload>(
        MOBILE_ENDPOINTS.dashboard("transport-manager"),
        { signal },
      ),
  });

  const data = dashboardQ.data;
  const routes = useMemo(() => (data?.routes ?? []).filter((r) => r.isActive), [data]);
  const trips = useMemo(() => data?.trips ?? [], [data]);
  const vehicles = useMemo(() => data?.vehicles ?? [], [data]);

  const activeTripByVehicle = useMemo(() => {
    const map = new Map<string, TransportTripRow>();
    for (const tr of trips) {
      if (["IN_PROGRESS", "DELAYED", "READY"].includes(tr.status) && !map.has(tr.vehicleId)) {
        map.set(tr.vehicleId, tr);
      }
    }
    return map;
  }, [trips]);

  const routeByVehicle = useMemo(() => {
    const map = new Map<string, TransportRouteRow>();
    for (const r of routes) {
      if (!map.has(r.vehicleId)) map.set(r.vehicleId, r);
    }
    return map;
  }, [routes]);

  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      const trip = activeTripByVehicle.get(v.id);
      const route = routeByVehicle.get(v.id);
      if (selectedRouteId !== "ALL" && route?.id !== selectedRouteId) return false;
      if (filter === "RUNNING") return trip?.status === "IN_PROGRESS";
      if (filter === "DELAYED") return trip?.status === "DELAYED";
      if (filter === "GPS_LIVE") return v.gpsStatus === "LIVE";
      return true;
    });
  }, [vehicles, activeTripByVehicle, routeByVehicle, selectedRouteId, filter]);

  const selectedRoute = selectedVehicle ? routeByVehicle.get(selectedVehicle.id) ?? null : null;
  const selectedTrip = selectedVehicle ? activeTripByVehicle.get(selectedVehicle.id) ?? null : null;

  const toneForGps = (status: TransportVehicleRow["gpsStatus"]) => {
    if (status === "LIVE") return "success";
    if (status === "STALE" || status === "LAST_KNOWN") return "warning";
    if (status === "OFFLINE") return "error";
    return "neutral";
  };

  return (
    <AppScreen
      refreshing={dashboardQ.isRefetching}
      onRefresh={() => void dashboardQ.refetch()}
      header={
        <ScreenHeader
          title={t("Live Map")}
          subtitle={`${data?.gps.liveVehicleCount ?? 0} live • ${vehicles.length} vehicles`}
          rightAction={
            <AppButton
              label={t("Refresh GPS")}
              compact
              variant="outline"
              icon={<RefreshCw size={14} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              onPress={() => void dashboardQ.refetch()}
            />
          }
        />
      }
    >
      <View style={{ flexDirection: "row", gap: spacing.xs }}>
        <FilterChip label={t("Map View")} selected={viewMode === "MAP"} onPress={() => setViewMode("MAP")} />
        <FilterChip label={t("List View")} selected={viewMode === "LIST"} onPress={() => setViewMode("LIST")} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {(["ALL", "RUNNING", "DELAYED", "GPS_LIVE"] as const).map((k) => (
          <FilterChip key={k} label={k.replace("_", " ")} selected={filter === k} onPress={() => setFilter(k)} />
        ))}
        <FilterChip label="All Routes" selected={selectedRouteId === "ALL"} onPress={() => setSelectedRouteId("ALL")} />
        {routes.map((r) => (
          <FilterChip
            key={r.id}
            label={r.code}
            selected={selectedRouteId === r.id}
            onPress={() => setSelectedRouteId(r.id)}
          />
        ))}
      </ScrollView>

      {data ? (
        <SurfaceGroup>
          <ListRow
            title={t("GPS Telemetry Notice")}
            subtitle={data.gps.providerNotice}
            leading={<Navigation size={16} color={data.gps.configured ? colors.success : colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
            trailing={
              <StatusIndicator
                label={data.gps.configured ? t("LIVE") : t("NOT_CONFIGURED")}
                tone={data.gps.configured ? "success" : "warning"}
                showIcon={false}
              />
            }
            showDivider={false}
          />
        </SurfaceGroup>
      ) : null}

      {dashboardQ.isLoading && !data ? (
        <ListSkeleton rows={4} />
      ) : dashboardQ.isError ? (
        <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
      ) : filteredVehicles.length === 0 ? (
        <EmptyState title="No vehicles match map filter" />
      ) : viewMode === "MAP" ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Route & GPS Telemetry Map Canvas" />
          {filteredVehicles.map((v) => {
            const route = routeByVehicle.get(v.id);
            const trip = activeTripByVehicle.get(v.id);
            const stops = route?.stops ?? [];
            return (
              <SurfaceGroup key={v.id}>
                <ListRow
                  title={`${v.vehicleNo} • ${route ? `${route.code} (${route.name})` : "Unassigned"}`}
                  subtitle={
                    v.lastLocation
                      ? `Coord ${v.lastLocation.latitude.toFixed(5)}, ${v.lastLocation.longitude.toFixed(5)} • Recorded ${new Date(v.lastLocation.recordedAt).toLocaleTimeString()}`
                      : `No verified GPS event recorded (${t(v.gpsStatus)})`
                  }
                  leading={<Bus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    <StatusIndicator label={t(v.gpsStatus)} tone={toneForGps(v.gpsStatus)} showIcon={false} />
                  }
                  onPress={() => setSelectedVehicle(v)}
                />
                {stops.length > 0 ? (
                  <View style={{ padding: spacing.md, gap: spacing.xs, backgroundColor: colors.surfaceMuted, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md }}>
                    <AppText variant="micro" tone="secondary">
                      {trip ? `Trip: ${trip.direction} (${trip.status})` : "Scheduled Stop Sequence"}
                    </AppText>
                    {stops.map((st) => (
                      <View key={st.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                        <MapPin size={13} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                        <AppText variant="micro" style={{ flex: 1 }}>
                          {st.stopOrder}. {st.stop?.name ?? st.stopId}
                          {st.stop?.latitude != null && st.stop?.longitude != null
                            ? ` (${st.stop.latitude.toFixed(4)}, ${st.stop.longitude.toFixed(4)})`
                            : ""}
                        </AppText>
                        <AppText variant="micro" tone="secondary">
                          {st.pickupTime ?? st.dropTime ?? "—"}
                        </AppText>
                      </View>
                    ))}
                  </View>
                ) : null}
              </SurfaceGroup>
            );
          })}
        </View>
      ) : (
        <SurfaceGroup>
          {filteredVehicles.map((v, idx) => {
            const route = routeByVehicle.get(v.id);
            const trip = activeTripByVehicle.get(v.id);
            return (
              <ListRow
                key={v.id}
                title={`${v.vehicleNo} • ${v.name}`}
                subtitle={`${route ? route.code : "No Route"} • ${trip ? `${trip.direction} (${trip.status})` : "No active trip"} • ${v.gpsFreshnessSeconds !== null ? `${v.gpsFreshnessSeconds}s ago` : "No signal"}`}
                leading={<Bus size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={<StatusIndicator label={t(v.gpsStatus)} tone={toneForGps(v.gpsStatus)} showIcon={false} />}
                showChevron
                showDivider={idx < filteredVehicles.length - 1}
                onPress={() => setSelectedVehicle(v)}
              />
            );
          })}
        </SurfaceGroup>
      )}

      <BottomSheet
        visible={Boolean(selectedVehicle)}
        title={selectedVehicle ? `${selectedVehicle.vehicleNo} • Telemetry & Route` : ""}
        onClose={() => setSelectedVehicle(null)}
      >
        {selectedVehicle ? (
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <AppText variant="bodyMedium">{selectedVehicle.registrationNo}</AppText>
              <StatusIndicator label={t(selectedVehicle.gpsStatus)} tone={toneForGps(selectedVehicle.gpsStatus)} />
            </View>
            <AppText variant="body">
              Route: {selectedRoute ? `${selectedRoute.code} · ${selectedRoute.name}` : "Unassigned"}
            </AppText>
            <AppText variant="body">
              Current Trip: {selectedTrip ? `${selectedTrip.direction} · ${selectedTrip.status} (${selectedTrip.tripDate})` : "No active trip"}
            </AppText>
            {selectedVehicle.lastLocation ? (
              <AppText variant="micro" tone="secondary">
                Last Reported Position: {selectedVehicle.lastLocation.latitude.toFixed(6)}, {selectedVehicle.lastLocation.longitude.toFixed(6)} at {selectedVehicle.lastLocation.recordedAt} (freshness: {selectedVehicle.gpsFreshnessSeconds ?? "—"}s)
              </AppText>
            ) : (
              <AppText variant="micro" tone="secondary">
                Position is unavailable. Locations are shown strictly from verified device telemetry events without simulation.
              </AppText>
            )}
            <SectionHeader title={t("Stop Coordinates")} />
            {(selectedRoute?.stops ?? []).map((st) => (
              <AppText key={st.id} variant="micro">
                {st.stopOrder}. {st.stop?.name ?? st.stopId} • Pickup {st.pickupTime ?? "—"} / Drop {st.dropTime ?? "—"}
                {st.stop?.latitude != null ? ` • GPS ${st.stop.latitude}, ${st.stop.longitude}` : " • Manual stop (no coords)"}
              </AppText>
            ))}
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
