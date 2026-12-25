import React, { useMemo, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import Svg, { Circle, G, Line, Polyline, Rect } from "react-native-svg";
import {
  Crosshair,
  MapPin,
  Minus,
  Navigation,
  Phone,
  Plus,
  RefreshCw,
  Satellite,
  ShieldAlert,
  Truck,
} from "lucide-react-native";
import {
  AppButton,
  AppText,
  BottomSheet,
  FilterChip,
  MetricTile,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTransportLocale } from "./transport-locale";
import { TransportStatusBadge } from "./TransportStatusBadges";

export interface LiveVehicleMapItem {
  vehicleId: string;
  vehicleNo: string;
  name: string;
  status: string;
  routeId?: string | null;
  routeName?: string | null;
  tripId?: string | null;
  tripStatus?: string | null;
  driverName?: string | null;
  driverPhone?: string | null;
  conductorName?: string | null;
  conductorPhone?: string | null;
  latitude: number | null;
  longitude: number | null;
  speedKph?: number | null;
  headingDeg?: number | null;
  recordedAt?: string | null;
  freshnessState:
    | "LIVE"
    | "RECENTLY_UPDATED"
    | "DELAYED_UPDATE"
    | "GPS_OFFLINE"
    | "TRIP_COMPLETED"
    | "LOCATION_UNAVAILABLE";
  freshnessNote?: string;
  providerStatus: "LIVE" | "STALE" | "OFFLINE" | "UNAVAILABLE" | "NOT_CONFIGURED";
  distanceCoveredKm?: number | null;
  distanceRemainingKm?: number | null;
  currentStopName?: string | null;
  nextStopName?: string | null;
  estimatedNextArrival?: string | null;
  studentsOnboard?: number;
  studentsPickedUp?: number;
  studentsDropped?: number;
  pendingStopsCount?: number;
  stopsTimeline?: Array<{
    stopId: string;
    stopName: string;
    stopOrder: number;
    latitude?: number | null;
    longitude?: number | null;
    scheduledTime?: string | null;
    actualTime?: string | null;
    estimatedTime?: string | null;
    delayMinutes?: number;
    status: string;
  }>;
}

export interface LiveMapStopPin {
  id: string;
  name: string;
  stopOrder: number;
  routeId: string;
  latitude: number | null;
  longitude: number | null;
  scheduledTime?: string | null;
}

export function resolveTransportVehicleMarkerColor(v: LiveVehicleMapItem): string {
  if (v.status === "BREAKDOWN" || v.tripStatus === "ASSISTANCE_REQUIRED") return "#DC2626";
  if (
    v.freshnessState === "DELAYED_UPDATE" ||
    v.tripStatus === "DELAYED" ||
    v.status === "UNDER_MAINTENANCE"
  ) {
    return "#EA580C";
  }
  if (v.freshnessState === "LIVE") return "#16A34A";
  if (v.freshnessState === "RECENTLY_UPDATED" || v.tripStatus === "SCHEDULED" || v.status === "ASSIGNED") {
    return "#2563EB";
  }
  return "#64748B";
}

export function TransportInteractiveMap({
  vehicles,
  stops = [],
  providerMessage,
  selectedRouteId,
  onSelectRouteId,
  onRefreshGps,
  onSendDelayAlert,
  onReportProblem,
  onOpenTripAttendance,
  refreshing = false,
}: {
  vehicles: LiveVehicleMapItem[];
  stops?: LiveMapStopPin[];
  providerMessage?: string | null;
  selectedRouteId?: string | null;
  onSelectRouteId?: (routeId: string | null) => void;
  onRefreshGps?: () => void;
  onSendDelayAlert?: (vehicle: LiveVehicleMapItem) => void;
  onReportProblem?: (vehicle: LiveVehicleMapItem) => void;
  onOpenTripAttendance?: (vehicle: LiveVehicleMapItem) => void;
  refreshing?: boolean;
}) {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [selectedVehicle, setSelectedVehicle] = useState<LiveVehicleMapItem | null>(null);

  const routes = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of vehicles) {
      if (v.routeId && v.routeName) map.set(v.routeId, v.routeName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [vehicles]);

  const filteredVehicles = useMemo(
    () => (selectedRouteId ? vehicles.filter((v) => v.routeId === selectedRouteId) : vehicles),
    [selectedRouteId, vehicles],
  );

  const geoPoints = useMemo(() => {
    const pts: Array<{ lat: number; lng: number }> = [];
    for (const s of stops) {
      if ((!selectedRouteId || s.routeId === selectedRouteId) && s.latitude != null && s.longitude != null) {
        pts.push({ lat: s.latitude, lng: s.longitude });
      }
    }
    for (const v of filteredVehicles) {
      if (v.latitude != null && v.longitude != null) {
        pts.push({ lat: v.latitude, lng: v.longitude });
      }
    }
    return pts;
  }, [filteredVehicles, selectedRouteId, stops]);

  const bounds = useMemo(() => {
    if (geoPoints.length === 0) return null;
    const lats = geoPoints.map((p) => p.lat);
    const lngs = geoPoints.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const padLat = Math.max(0.01, (maxLat - minLat) * 0.2);
    const padLng = Math.max(0.01, (maxLng - minLng) * 0.2);
    return {
      minLat: minLat - padLat,
      maxLat: maxLat + padLat,
      minLng: minLng - padLng,
      maxLng: maxLng + padLng,
    };
  }, [geoPoints]);

  const width = 340;
  const height = 220;

  const projectPoint = (lat: number, lng: number) => {
    if (!bounds) return { x: width / 2, y: height / 2 };
    const nx = (lng - bounds.minLng) / Math.max(0.0001, bounds.maxLng - bounds.minLng);
    const ny = 1 - (lat - bounds.minLat) / Math.max(0.0001, bounds.maxLat - bounds.minLat);
    const cx = width / 2;
    const cy = height / 2;
    return {
      x: cx + (nx * width - cx) * zoom + panX,
      y: cy + (ny * height - cy) * zoom + panY,
    };
  };

  const orderedRouteStops = useMemo(
    () =>
      stops
        .filter((s) => (!selectedRouteId || s.routeId === selectedRouteId) && s.latitude != null && s.longitude != null)
        .sort((a, b) => a.stopOrder - b.stopOrder),
    [selectedRouteId, stops],
  );

  const polylineStr = useMemo(() => {
    if (!bounds || orderedRouteStops.length < 2) return "";
    return orderedRouteStops
      .map((s) => {
        const pt = projectPoint(s.latitude!, s.longitude!);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(" ");
  }, [bounds, orderedRouteStops, zoom, panX, panY]);

  const liveCount = filteredVehicles.filter((v) => v.freshnessState === "LIVE").length;
  const recentOrDelayedCount = filteredVehicles.filter(
    (v) => v.freshnessState === "RECENTLY_UPDATED" || v.freshnessState === "DELAYED_UPDATE",
  ).length;
  const offlineCount = filteredVehicles.filter(
    (v) => v.freshnessState === "GPS_OFFLINE" || v.freshnessState === "LOCATION_UNAVAILABLE",
  ).length;

  return (
    <View style={{ gap: spacing.md }}>
      {/* GPS Availability Summary Strip */}
      <SurfaceGroup style={{ padding: spacing.md, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1, minWidth: 180 }}>
            <Satellite size={16} color={colors.accent} />
            <AppText variant="bodyMedium" color={colors.textPrimary}>
              {t("GPS Telemetry Notice")}
            </AppText>
          </View>
          {onRefreshGps ? (
            <AppButton
              compact
              variant="outline"
              label={refreshing ? t("Saving") : t("Refresh GPS")}
              icon={<RefreshCw size={14} color={colors.accent} />}
              onPress={onRefreshGps}
            />
          ) : null}
        </View>

        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <TransportStatusBadge label={`${t("LIVE")}: ${liveCount}`} tone="green" isDark={isDark} />
          <TransportStatusBadge label={`${t("DELAYED_UPDATE")}: ${recentOrDelayedCount}`} tone="orange" isDark={isDark} />
          <TransportStatusBadge label={`${t("GPS_OFFLINE")}: ${offlineCount}`} tone={offlineCount > 0 ? "red" : "grey"} isDark={isDark} />
        </View>

        {providerMessage ? (
          <AppText variant="micro" tone="secondary">
            {providerMessage}
          </AppText>
        ) : null}
      </SurfaceGroup>

      {/* Route Filter Chips */}
      {routes.length > 0 && onSelectRouteId ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <FilterChip label={t("All")} selected={!selectedRouteId} onPress={() => onSelectRouteId(null)} />
          {routes.map((route) => (
            <FilterChip
              key={route.id}
              label={route.name}
              selected={selectedRouteId === route.id}
              onPress={() => onSelectRouteId(route.id)}
            />
          ))}
        </View>
      ) : null}

      {/* Interactive SVG Map Canvas */}
      <SurfaceGroup style={{ overflow: "hidden", padding: spacing.md, gap: spacing.sm }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <AppText variant="micro" tone="secondary">
            {bounds
              ? `${geoPoints.length} georeferenced points (Zoom ${zoom.toFixed(1)}x)`
              : t("No live GPS hardware ping or stop coordinates configured yet")}
          </AppText>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Zoom in"
              onPress={() => setZoom((z) => Math.min(3, Number((z + 0.3).toFixed(1))))}
              style={{ padding: 6, borderRadius: 8, backgroundColor: colors.surfaceMuted }}
            >
              <Plus size={14} color={colors.textPrimary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Zoom out"
              onPress={() => setZoom((z) => Math.max(0.7, Number((z - 0.3).toFixed(1))))}
              style={{ padding: 6, borderRadius: 8, backgroundColor: colors.surfaceMuted }}
            >
              <Minus size={14} color={colors.textPrimary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Recenter")}
              onPress={() => {
                setZoom(1);
                setPanX(0);
                setPanY(0);
              }}
              style={{ padding: 6, borderRadius: 8, backgroundColor: colors.surfaceMuted }}
            >
              <Crosshair size={14} color={colors.accent} />
            </Pressable>
          </View>
        </View>

        <View
          style={{
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: isDark ? "#0F172A" : "#F8FAFC",
            alignItems: "center",
            justifyContent: "center",
            minHeight: height,
          }}
        >
          {bounds ? (
            <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
              <Rect x={0} y={0} width={width} height={height} fill={isDark ? "#0F172A" : "#F8FAFC"} />
              {/* Coordinate Grid */}
              {[0.25, 0.5, 0.75].map((ratio) => (
                <G key={ratio}>
                  <Line
                    x1={0}
                    y1={height * ratio}
                    x2={width}
                    y2={height * ratio}
                    stroke={isDark ? "#1E293B" : "#E2E8F0"}
                    strokeDasharray="4 4"
                    strokeWidth={1}
                  />
                  <Line
                    x1={width * ratio}
                    y1={0}
                    x2={width * ratio}
                    y2={height}
                    stroke={isDark ? "#1E293B" : "#E2E8F0"}
                    strokeDasharray="4 4"
                    strokeWidth={1}
                  />
                </G>
              ))}
              {polylineStr ? (
                <Polyline
                  points={polylineStr}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ) : null}
              {orderedRouteStops.map((s) => {
                const pt = projectPoint(s.latitude!, s.longitude!);
                return (
                  <Circle
                    key={s.id}
                    cx={pt.x}
                    cy={pt.y}
                    r={5}
                    fill="#FFFFFF"
                    stroke="#2563EB"
                    strokeWidth={2}
                  />
                );
              })}
              {filteredVehicles
                .filter((v) => v.latitude != null && v.longitude != null)
                .map((v) => {
                  const pt = projectPoint(v.latitude!, v.longitude!);
                  return (
                    <Circle
                      key={v.vehicleId}
                      cx={pt.x}
                      cy={pt.y}
                      r={9}
                      fill={resolveTransportVehicleMarkerColor(v)}
                      stroke="#FFFFFF"
                      strokeWidth={2.5}
                    />
                  );
                })}
            </Svg>
          ) : (
            <View style={{ padding: 20, alignItems: "center", gap: 8 }}>
              <MapPin size={24} color={colors.textSecondary} />
              <AppText variant="bodyMedium" color={colors.textPrimary} style={{ textAlign: "center" }}>
                {t("LOCATION_UNAVAILABLE")}
              </AppText>
              <AppText variant="micro" tone="secondary" style={{ textAlign: "center" }}>
                {t("Real vehicle markers appear once an authorized GPS tracker or driver telemetry ping is received.")}
              </AppText>
            </View>
          )}
        </View>

        {/* Vehicle Selection Chips for Accessibility & Direct Sheet Open */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {filteredVehicles.map((v) => (
            <Pressable
              key={v.vehicleId}
              accessibilityRole="button"
              onPress={() => setSelectedVehicle(v)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 10,
                paddingVertical: 8,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surfaceMuted,
                minHeight: 40,
              }}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: resolveTransportVehicleMarkerColor(v) }} />
              <AppText variant="micro" color={colors.textPrimary} style={{ fontWeight: "700" }}>
                {v.vehicleNo}
              </AppText>
              <AppText variant="micro" tone="secondary">
                {t(v.freshnessState)}
              </AppText>
            </Pressable>
          ))}
        </View>
      </SurfaceGroup>

      {/* Individual Vehicle Live Tracking Bottom Sheet */}
      <BottomSheet
        visible={Boolean(selectedVehicle)}
        title={selectedVehicle ? `${selectedVehicle.vehicleNo} • ${selectedVehicle.routeName ?? selectedVehicle.name}` : ""}
        onClose={() => setSelectedVehicle(null)}
      >
        {selectedVehicle ? (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <TransportStatusBadge label={t(selectedVehicle.status)} status={selectedVehicle.status} isDark={isDark} />
              <TransportStatusBadge
                label={t(selectedVehicle.freshnessState)}
                status={selectedVehicle.freshnessState}
                isDark={isDark}
              />
              {selectedVehicle.tripStatus ? (
                <TransportStatusBadge
                  label={t(selectedVehicle.tripStatus)}
                  status={selectedVehicle.tripStatus}
                  isDark={isDark}
                />
              ) : null}
            </View>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <MetricTile label={t("Students Onboard")} value={selectedVehicle.studentsOnboard ?? 0} tone="accent" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <MetricTile
                  label={t("Speed / GPS")}
                  value={selectedVehicle.speedKph != null ? `${selectedVehicle.speedKph} km/h` : t("Unavailable")}
                  tone="primary"
                />
              </View>
            </View>

            <SurfaceGroup style={{ padding: 12, gap: 6 }}>
              <AppText variant="micro" tone="secondary">
                {`Driver: ${selectedVehicle.driverName ?? "Unassigned"} • Conductor: ${selectedVehicle.conductorName ?? "Unassigned"}`}
              </AppText>
              <AppText variant="micro" tone="secondary">
                {selectedVehicle.latitude != null && selectedVehicle.longitude != null
                  ? `Coordinates: ${selectedVehicle.latitude.toFixed(5)}, ${selectedVehicle.longitude.toFixed(5)}`
                  : `Location: ${t("LOCATION_UNAVAILABLE")}`}
              </AppText>
              <AppText variant="micro" tone="secondary">
                {selectedVehicle.recordedAt
                  ? `Last GPS ping: ${new Date(selectedVehicle.recordedAt).toLocaleTimeString()}`
                  : "No active GPS ping timestamp"}
              </AppText>
              <AppText variant="micro" color={colors.warningText}>
                {selectedVehicle.estimatedNextArrival
                  ? `${t("Estimated (Not Guaranteed)")}: Next ${selectedVehicle.nextStopName ?? "Stop"} ~ ${selectedVehicle.estimatedNextArrival}`
                  : `${t("Next Stop")}: ${selectedVehicle.nextStopName ?? "—"}`}
              </AppText>
              <AppText variant="micro" tone="secondary">
                {t("Do not infer student drop from GPS alone")}
              </AppText>
            </SurfaceGroup>

            {/* Route Timeline */}
            {selectedVehicle.stopsTimeline && selectedVehicle.stopsTimeline.length > 0 ? (
              <SurfaceGroup style={{ padding: 12, gap: 8 }}>
                <AppText variant="bodyMedium" color={colors.textPrimary}>
                  Route Timeline ({selectedVehicle.stopsTimeline.length})
                </AppText>
                {selectedVehicle.stopsTimeline.map((st) => (
                  <View
                    key={st.stopId}
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                      paddingBottom: 6,
                    }}
                  >
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <AppText variant="micro" color={colors.textPrimary}>
                        {st.stopOrder}. {st.stopName}
                      </AppText>
                      <AppText variant="micro" tone="secondary">
                        Sched {st.scheduledTime ?? "—"}
                        {st.actualTime ? ` • Actual ${st.actualTime}` : st.estimatedTime ? ` • Est ${st.estimatedTime}` : ""}
                      </AppText>
                    </View>
                    <TransportStatusBadge label={st.status} status={st.status} isDark={isDark} />
                  </View>
                ))}
              </SurfaceGroup>
            ) : null}

            {/* Action Buttons */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {selectedVehicle.driverPhone ? (
                <AppButton
                  compact
                  variant="outline"
                  label={`${t("Call")} Driver`}
                  icon={<Phone size={14} color={colors.accent} />}
                  onPress={() => void Linking.openURL(`tel:${selectedVehicle.driverPhone}`)}
                />
              ) : null}
              {selectedVehicle.conductorPhone ? (
                <AppButton
                  compact
                  variant="outline"
                  label={`${t("Call")} Conductor`}
                  icon={<Phone size={14} color={colors.accent} />}
                  onPress={() => void Linking.openURL(`tel:${selectedVehicle.conductorPhone}`)}
                />
              ) : null}
              {selectedVehicle.latitude != null && selectedVehicle.longitude != null ? (
                <AppButton
                  compact
                  variant="outline"
                  label="Maps App"
                  icon={<Navigation size={14} color={colors.accent} />}
                  onPress={() =>
                    void Linking.openURL(
                      `https://maps.google.com/?q=${selectedVehicle.latitude},${selectedVehicle.longitude}`,
                    )
                  }
                />
              ) : null}
              {onOpenTripAttendance && selectedVehicle.tripId ? (
                <AppButton
                  compact
                  variant="secondary"
                  label="Attendance"
                  icon={<Truck size={14} color={colors.textPrimary} />}
                  onPress={() => {
                    onOpenTripAttendance(selectedVehicle);
                    setSelectedVehicle(null);
                  }}
                />
              ) : null}
              {onSendDelayAlert ? (
                <AppButton
                  compact
                  variant="secondary"
                  label={t("Notify Parents")}
                  onPress={() => {
                    onSendDelayAlert(selectedVehicle);
                    setSelectedVehicle(null);
                  }}
                />
              ) : null}
              {onReportProblem ? (
                <AppButton
                  compact
                  variant="danger"
                  label={t("Report Incident")}
                  icon={<ShieldAlert size={14} color="#FFFFFF" />}
                  onPress={() => {
                    onReportProblem(selectedVehicle);
                    setSelectedVehicle(null);
                  }}
                />
              ) : null}
            </View>
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}
