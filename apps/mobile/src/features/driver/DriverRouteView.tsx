import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import {
  computeStopSmartEtaMinutes,
  detectRouteDeviation,
  evaluateStopGeofenceProximity,
} from "@arclivo/operations/transport";
import { EmptyState, ErrorState, ListSkeleton, SearchInput, useAppTheme } from "@/design-system";
import { AppText, Badge, Button, Card } from "./DriverUiAdapters";
import { useAppLocale } from "@/localization/i18n";
import { TransportInteractiveMap } from "@/features/transport-manager/TransportInteractiveMap";
import { DriverShell } from "./DriverShell";
import {
  dispatchDriverActionWithOfflineFallback,
  selectDriverTripAllocations,
  useDriverWorkspaceQuery,
} from "./driver-api";
import { useDriverStrings } from "./driver-locale";
import { isDriverTripLocationActive } from "./driver-location-state";
import {
  buildVoiceGuidanceCue,
  openExternalStopNavigation,
  speakGuidanceIfSupported,
} from "./driver-navigation";

export function DriverRouteView() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch, isRefetching } = useDriverWorkspaceQuery();
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [stopSearch, setStopSearch] = useState("");
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [parkedConfirmed, setParkedConfirmed] = useState(false);
  const [busyStopId, setBusyStopId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const trip = useMemo(
    () =>
      data?.trips.find((t) => t.id === selectedTripId) ??
      data?.trips.find((t) => isDriverTripLocationActive(t.status, t.actualDepartAt)) ??
      data?.trips[0] ??
      null,
    [data, selectedTripId],
  );
  const route = trip ? (data?.routes.find((r) => r.id === trip.routeId) ?? null) : null;
  const vehicle = trip ? (data?.vehicles.find((v) => v.id === trip.vehicleId) ?? null) : null;
  const meta = trip ? (data?.tripMetadata?.find((m) => m.id === trip.id) ?? null) : null;
  const routeStops = useMemo(() => {
    if (!data || !trip) return [];
    const sorted = [...data.stops.filter((s) => s.routeId === trip.routeId)].sort(
      (a, b) => a.stopOrder - b.stopOrder,
    );
    if (!stopSearch.trim()) return sorted;
    const q = stopSearch.trim().toLowerCase();
    return sorted.filter((s) => s.name.toLowerCase().includes(q));
  }, [data, trip, stopSearch]);

  if (isLoading) {
    return (
      <DriverShell activeTab="route" data={data}>
        <ListSkeleton rows={4} />
      </DriverShell>
    );
  }
  if (error || !data) {
    return (
      <DriverShell activeTab="route" data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Failed to load driver route."}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );
  }

  const telemetryCoords = data.lastTripTelemetry
    ? { latitude: data.lastTripTelemetry.latitude, longitude: data.lastTripTelemetry.longitude }
    : null;
  const tripAllocations = selectDriverTripAllocations(data.allocations, trip);
  const geofence = evaluateStopGeofenceProximity(telemetryCoords, routeStops);
  const deviation = detectRouteDeviation(telemetryCoords, routeStops);

  const handleStopAction = async (stopId: string, kind: "STOP_ARRIVED" | "STOP_COMPLETED") => {
    if (!trip || !parkedConfirmed) {
      setFeedback(strings.common.confirmParkedPrompt);
      return;
    }
    setBusyStopId(stopId);
    setFeedback(null);
    try {
      const res = await dispatchDriverActionWithOfflineFallback(trip.id, {
        kind,
        stopId,
        stopped: true,
      });
      setFeedback(
        res.queuedOffline
          ? "Saved offline — stop update queued for sync."
          : kind === "STOP_ARRIVED"
            ? "Arrived at stop recorded."
            : "Stop completed.",
      );
      await refetch();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not update stop.");
    } finally {
      setBusyStopId(null);
    }
  };

  return (
    <DriverShell
      activeTab="route"
      title={route ? `${route.name} (${route.code})` : strings.tabs.route}
      subtitle={vehicle?.vehicleNo}
      data={data}
      parkedConfirmed={parkedConfirmed}
      onToggleParked={setParkedConfirmed}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
    >
      {!trip || !route ? (
        <EmptyState
          title={strings.common.noAssignedTrips}
          description="Your assigned route and bus stops will appear once dispatch schedules a trip."
        />
      ) : (
        <>
          <SearchInput
            value={stopSearch}
            onChangeText={setStopSearch}
            placeholder="Search stops on route..."
            onClear={() => setStopSearch("")}
          />
          {data.trips.length > 1 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {data.trips.map((t) => {
                const rt = data.routes.find((r) => r.id === t.routeId);
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => setSelectedTripId(t.id)}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 6,
                      borderRadius: 16,
                      backgroundColor: trip.id === t.id ? colors.accent : colors.surfaceMuted,
                    }}
                  >
                    <AppText
                      variant="labelSmall"
                      color={trip.id === t.id ? "#FFFFFF" : colors.textPrimary}
                    >
                      {rt?.code ?? t.direction} ({t.direction})
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {deviation.offRoute ? (
            <Card variant="subtle">
              <AppText variant="bodySmall" color={colors.error} weight="700">
                {strings.home.routeDeviation} (
                {Math.round((deviation.nearestStopDistanceMeters ?? 0) / 100) / 10} km from nearest
                stop)
              </AppText>
            </Card>
          ) : geofence.isWithinGeofence && geofence.nearestStop ? (
            <Card variant="subtle">
              <AppText variant="bodySmall" color={colors.accent} weight="700">
                {strings.home.geofenceNearby} ({geofence.nearestStop.name} •{" "}
                {geofence.distanceMeters}m)
              </AppText>
            </Card>
          ) : null}
          {meta?.instructions ? (
            <Card variant="subtle">
              <AppText variant="labelMedium" weight="700">
                Route Instructions
              </AppText>
              <AppText variant="bodySmall" color={colors.textSecondary} style={{ marginTop: 4 }}>
                {meta.instructions}
              </AppText>
            </Card>
          ) : null}

          <TransportInteractiveMap
            vehicles={
              vehicle
                ? [
                    {
                      vehicleId: vehicle.id,
                      vehicleNo: vehicle.vehicleNo,
                      name: route.name,
                      status: vehicle.status,
                      routeId: route.id,
                      routeName: route.name,
                      tripId: trip.id,
                      tripStatus: trip.status,
                      latitude: data.lastTripTelemetry?.latitude ?? null,
                      longitude: data.lastTripTelemetry?.longitude ?? null,
                      recordedAt: data.lastTripTelemetry?.recordedAt ?? null,
                      freshnessState: data.lastTripTelemetry ? "LIVE" : "GPS_OFFLINE",
                      providerStatus: data.lastTripTelemetry ? "LIVE" : "OFFLINE",
                    },
                  ]
                : []
            }
            stops={routeStops.map((s) => ({
              id: s.id,
              name: `${s.stopOrder}. ${s.name}`,
              stopOrder: s.stopOrder,
              routeId: route.id,
              latitude: s.latitude,
              longitude: s.longitude,
              scheduledTime: trip.direction === "PICKUP" ? s.pickupTime : s.dropTime,
            }))}
          />

          {feedback ? (
            <Card variant="subtle">
              <AppText variant="bodySmall" color={colors.accent}>
                {feedback}
              </AppText>
            </Card>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <AppText variant="titleMedium" weight="700">
              Ordered Bus Stops ({routeStops.length})
            </AppText>
            {routeStops.map((stop) => {
              const progress = data.stopProgress?.find(
                (sp) => sp.tripId === trip.id && sp.routeStopId === stop.id,
              );
              const stopStudentCount = tripAllocations.filter((a) =>
                trip.direction === "PICKUP"
                  ? a.pickupRouteStopId === stop.id
                  : a.dropRouteStopId === stop.id,
              ).length;
              const isSelected = selectedStopId === stop.id;
              const stopEta = computeStopSmartEtaMinutes(telemetryCoords, stop);
              return (
                <Card key={stop.id} variant={isSelected ? "elevated" : "outlined"}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <View style={{ flex: 1, paddingRight: spacing.sm }}>
                      <AppText variant="titleSmall" weight="700">
                        {stop.stopOrder}. {stop.name}
                      </AppText>
                      <AppText variant="bodySmall" color={colors.textSecondary}>
                        Scheduled:{" "}
                        {(trip.direction === "PICKUP" ? stop.pickupTime : stop.dropTime) ?? "—"} •{" "}
                        {stopStudentCount} student(s)
                        {stopEta.etaMinutes !== null
                          ? ` • ~${stopEta.etaMinutes}m (${stopEta.distanceKm} km)`
                          : ""}
                      </AppText>
                    </View>
                    <Badge
                      label={progress?.status ?? "UPCOMING"}
                      tone={
                        progress?.status === "COMPLETED"
                          ? "success"
                          : progress?.status === "ARRIVED"
                            ? "accent"
                            : "neutral"
                      }
                    />
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      flexWrap: "wrap",
                      gap: spacing.xs,
                      marginTop: spacing.sm,
                    }}
                  >
                    <Button
                      label="Navigate"
                      size="sm"
                      variant="outline"
                      onPress={() => {
                        setSelectedStopId(stop.id);
                        const cue = buildVoiceGuidanceCue({
                          language: language === "hi" ? "hi" : "en",
                          stopOrder: stop.stopOrder,
                          stopName: stop.name,
                          direction: trip.direction,
                          studentCount: stopStudentCount,
                        });
                        speakGuidanceIfSupported(cue, language === "hi" ? "hi" : "en");
                        void openExternalStopNavigation({
                          stopName: stop.name,
                          latitude: stop.latitude,
                          longitude: stop.longitude,
                        });
                      }}
                    />
                    {progress?.status !== "ARRIVED" && progress?.status !== "COMPLETED" ? (
                      <Button
                        label={strings.trip.arrivedAtStop}
                        size="sm"
                        variant="secondary"
                        loading={busyStopId === stop.id}
                        disabled={
                          !parkedConfirmed ||
                          !isDriverTripLocationActive(trip.status, trip.actualDepartAt)
                        }
                        onPress={() => void handleStopAction(stop.id, "STOP_ARRIVED")}
                      />
                    ) : null}
                    {progress?.status === "ARRIVED" ? (
                      <Button
                        label={strings.trip.completeStop}
                        size="sm"
                        variant="primary"
                        loading={busyStopId === stop.id}
                        disabled={!parkedConfirmed}
                        onPress={() => void handleStopAction(stop.id, "STOP_COMPLETED")}
                      />
                    ) : null}
                    <Button
                      label={strings.tabs.students}
                      size="sm"
                      variant="ghost"
                      onPress={() => router.push("/(roles)/driver-students" as never)}
                    />
                  </View>
                </Card>
              );
            })}
          </View>
        </>
      )}
    </DriverShell>
  );
}
