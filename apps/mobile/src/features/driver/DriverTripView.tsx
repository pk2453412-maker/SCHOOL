import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { driverDelayPresetMinutes, driverDelayReasons } from "@arclivo/operations/transport";
import { EmptyState, ErrorState, ListSkeleton, TextInputField, useAppTheme } from "@/design-system";
import { AppText, Badge, Button, Card } from "./DriverUiAdapters";
import {
  TransportUploadAndPreview,
  type TransportUploadedAsset,
} from "@/features/transport-manager/TransportUploadAndPreview";
import { mobileApi } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { DriverLocationControls, stopDriverLocation } from "./DriverLocationSharing";
import { DriverShell } from "./DriverShell";
import {
  dispatchDriverActionWithOfflineFallback,
  selectDriverTripAllocations,
  useDriverTripDelayMutation,
  useDriverWorkspaceQuery,
} from "./driver-api";
import { useDriverStrings } from "./driver-locale";
import { isDriverTripLocationActive } from "./driver-location-state";

export function DriverTripView() {
  const { colors, radius, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch, isRefetching } = useDriverWorkspaceQuery();
  const delayMutation = useDriverTripDelayMutation();

  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [parkedConfirmed, setParkedConfirmed] = useState(false);
  const [odometerInput, setOdometerInput] = useState("");
  const [vehicleCheck, setVehicleCheck] = useState<"PASS" | "ISSUE" | "PENDING">("PENDING");
  const [docsCheck, setDocsCheck] = useState<"PASS" | "ISSUE" | "PENDING">("PENDING");
  const [equipCheck, setEquipCheck] = useState<"PASS" | "ISSUE" | "PENDING">("PENDING");
  const [fuelCheck, setFuelCheck] = useState<"PASS" | "ISSUE" | "PENDING">("PENDING");
  const [checkNote, setCheckNote] = useState("");
  const [precheckPhotoId, setPrecheckPhotoId] = useState<string | null>(null);
  const [precheckPhotoName, setPrecheckPhotoName] = useState<string | null>(null);
  const [delayMinutes, setDelayMinutes] = useState(10);
  const [customDelay, setCustomDelay] = useState("");
  const [delayReason, setDelayReason] = useState<string>(driverDelayReasons[0]);
  const [delayNote, setDelayNote] = useState("");
  const [finalOdometer, setFinalOdometer] = useState("");
  const [emptyChecked, setEmptyChecked] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setVehicleCheck("PENDING");
    setDocsCheck("PENDING");
    setEquipCheck("PENDING");
    setFuelCheck("PENDING");
    setOdometerInput("");
    setCheckNote("");
    setPrecheckPhotoId(null);
    setPrecheckPhotoName(null);
    setFinalOdometer("");
    setEmptyChecked(false);
  }, [selectedTripId]);

  if (isLoading) {
    return (
      <DriverShell activeTab="trip" data={data}>
        <ListSkeleton rows={5} />
      </DriverShell>
    );
  }
  if (error || !data) {
    return (
      <DriverShell activeTab="trip" data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Failed to load trip operations."}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );
  }

  const trip =
    data.trips.find((t) => t.id === selectedTripId) ??
    data.trips.find((t) => isDriverTripLocationActive(t.status, t.actualDepartAt)) ??
    data.trips[0] ??
    null;
  const route = trip ? (data.routes.find((r) => r.id === trip.routeId) ?? null) : null;
  const vehicle = trip ? (data.vehicles.find((v) => v.id === trip.vehicleId) ?? null) : null;
  const checklist = trip
    ? (data.preTripChecklists?.find((c) => c.tripId === trip.id) ?? null)
    : null;
  const routeStops = trip ? data.stops.filter((s) => s.routeId === trip.routeId) : [];
  const tripAllocs = selectDriverTripAllocations(data.allocations, trip);
  const tripEvents = trip ? data.events.filter((e) => e.tripId === trip.id) : [];

  const doneStops = trip
    ? (data.stopProgress?.filter((sp) => sp.tripId === trip.id && sp.status === "COMPLETED")
        .length ?? 0)
    : 0;
  const resolvedStudents = new Set(
    tripEvents
      .filter((e) =>
        [
          "ARRIVED_AT_SCHOOL",
          "DROPPED",
          "HANDED_OVER",
          "PICKUP_ABSENT",
          "NOT_TRAVELLING",
          "CAMPUS_ABSENT",
        ].includes(e.eventType),
      )
      .map((e) => e.studentId),
  ).size;
  const unresolvedCount = Math.max(0, tripAllocs.length - resolvedStudents);

  const runOperation = async (label: string, action: Record<string, unknown>) => {
    if (!trip || !parkedConfirmed) {
      setFeedback(strings.common.confirmParkedPrompt);
      return;
    }
    setBusyAction(label);
    setFeedback(null);
    try {
      const res = await dispatchDriverActionWithOfflineFallback(trip.id, action);
      setFeedback(res.queuedOffline ? `${label}: Saved to offline queue.` : `${label}: Recorded.`);
      await refetch();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : `Failed: ${label}`);
    } finally {
      setBusyAction(null);
    }
  };

  const updateTripStatus = async (status: "IN_PROGRESS" | "COMPLETED") => {
    if (!trip) return;
    if (status === "COMPLETED" && !parkedConfirmed) {
      setFeedback(strings.common.confirmParkedPrompt);
      return;
    }
    setBusyAction(status);
    setFeedback(null);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.driverTripStatus(trip.id), {
        status,
        reason:
          status === "IN_PROGRESS"
            ? "Driver started authorized trip"
            : "Driver completed reconciled trip",
      });
      if (status === "COMPLETED") stopDriverLocation();
      setFeedback(status === "IN_PROGRESS" ? "Trip started." : strings.trip.shiftCompleted);
      await refetch();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not change trip status.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleReportDelay = async () => {
    if (!trip) return;
    const mins = customDelay.trim() ? Number.parseInt(customDelay, 10) : delayMinutes;
    if (!Number.isFinite(mins) || mins < 1 || mins > 240) {
      setFeedback("Enter a valid delay between 1 and 240 minutes.");
      return;
    }
    setFeedback(null);
    try {
      await delayMutation.mutateAsync({
        tripId: trip.id,
        delayMinutes: mins,
        reason: delayReason,
        note: delayNote.trim() || undefined,
      });
      setFeedback(`Delay (+${mins}m) reported and dispatch notified.`);
      setCustomDelay("");
      setDelayNote("");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not report delay.");
    }
  };

  return (
    <DriverShell
      activeTab="trip"
      title={strings.tabs.trip}
      subtitle={trip ? `${vehicle?.vehicleNo ?? ""} • ${route?.name ?? ""}` : undefined}
      data={data}
      parkedConfirmed={parkedConfirmed}
      onToggleParked={setParkedConfirmed}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
    >
      {!trip ? (
        <EmptyState
          title={strings.common.noAssignedTrips}
          description="Scheduled morning pickup and afternoon drop trips will appear here."
        />
      ) : (
        <>
          {data.trips.length > 1 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {data.trips.map((t) => (
                <Pressable
                  key={t.id}
                  onPress={() => setSelectedTripId(t.id)}
                  style={{
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 6,
                    borderRadius: radius.pill,
                    backgroundColor: trip.id === t.id ? colors.accent : colors.surfaceMuted,
                  }}
                >
                  <AppText
                    variant="labelSmall"
                    color={trip.id === t.id ? "#FFFFFF" : colors.textPrimary}
                  >
                    {t.direction} ({t.status})
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : null}

          <DriverLocationControls
            tripId={trip.id}
            enabled={data.locationSharingEnabled}
            active={isDriverTripLocationActive(trip.status, trip.actualDepartAt)}
          />

          {feedback ? (
            <Card variant="subtle">
              <AppText variant="bodySmall" color={colors.accent}>
                {feedback}
              </AppText>
            </Card>
          ) : null}

          {/* Step 1: Pre-Trip Safety Checklist & Start Trip */}
          <Card variant="outlined">
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: spacing.xs,
              }}
            >
              <AppText variant="titleMedium" weight="700">
                {strings.trip.preTripChecklist}
              </AppText>
              <Badge
                label={checklist?.clearedAt ? "CLEARED" : (checklist?.status ?? "PENDING")}
                tone={checklist?.clearedAt ? "success" : "warning"}
              />
            </View>

            <View style={{ gap: spacing.xs }}>
              {(
                [
                  [
                    "Vehicle Roadworthiness (Brakes, Tyres, Lights, Horn)",
                    vehicleCheck,
                    setVehicleCheck,
                  ],
                  ["Vehicle & Driver Documents (RC, Insurance, DL)", docsCheck, setDocsCheck],
                  ["Safety Kit, Fire Extinguisher, CCTV & GPS", equipCheck, setEquipCheck],
                  ["Fuel Level & Cleanliness Ready", fuelCheck, setFuelCheck],
                ] as const
              ).map(([label, val, setter]) => (
                <View
                  key={label}
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: spacing.xs,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <AppText variant="bodySmall">{label}</AppText>
                    <AppText
                      variant="labelSmall"
                      color={val === "ISSUE" ? colors.error : colors.textSecondary}
                    >
                      {val}
                    </AppText>
                  </View>
                  <View style={{ flexDirection: "row", gap: spacing.xs }}>
                    <Button
                      label="PASS"
                      size="sm"
                      variant={val === "PASS" ? "primary" : "outline"}
                      onPress={() => setter("PASS")}
                    />
                    <Button
                      label="ISSUE"
                      size="sm"
                      variant={val === "ISSUE" ? "danger" : "outline"}
                      onPress={() => setter("ISSUE")}
                    />
                  </View>
                </View>
              ))}

              <TextInputField
                label="Starting Odometer (km)"
                keyboardType="numeric"
                value={odometerInput || String(vehicle?.odometerKm ?? 0)}
                onChangeText={setOdometerInput}
              />
              <TextInputField
                label="Inspection Notes"
                value={checkNote}
                onChangeText={setCheckNote}
                placeholder="Optional inspection notes..."
              />
              <TransportUploadAndPreview
                bucket="checklists"
                label="Pre-Trip Vehicle Photo (optional)"
                currentFileAssetId={precheckPhotoId}
                currentFilename={precheckPhotoName}
                uploadFileHandler={async (file) => {
                  const res = await mobileApi.post<{
                    asset?: TransportUploadedAsset;
                    fileAssetId?: string;
                    originalFilename?: string;
                    mimeType?: string;
                  }>(MOBILE_ENDPOINTS.driverFiles, file);
                  return (
                    res.asset ?? {
                      fileAssetId: res.fileAssetId ?? "",
                      originalFilename: res.originalFilename ?? file.fileName,
                      mimeType: res.mimeType ?? file.mimeType,
                      bucket: file.bucket,
                    }
                  );
                }}
                onUploaded={(asset) => {
                  setPrecheckPhotoId(asset.fileAssetId);
                  setPrecheckPhotoName(asset.originalFilename);
                }}
              />

              <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
                <Button
                  label="Submit Pre-Trip Inspection"
                  size="lg"
                  variant="secondary"
                  loading={busyAction === "PRECHECK"}
                  disabled={!parkedConfirmed}
                  onPress={() =>
                    void runOperation("PRECHECK", {
                      kind: "PRECHECK",
                      stopped: true,
                      odometer:
                        Number.parseInt(odometerInput || String(vehicle?.odometerKm ?? 0), 10) || 0,
                      vehicleId: trip.vehicleId,
                      vehicle: vehicleCheck,
                      documents: docsCheck,
                      equipment: equipCheck,
                      fuel: fuelCheck,
                      note:
                        [checkNote.trim(), precheckPhotoId ? `photo:${precheckPhotoId}` : ""]
                          .filter(Boolean)
                          .join(" | ") || undefined,
                      operationId: createIdempotencyKey("chk").slice(0, 48),
                    })
                  }
                />
                {!isDriverTripLocationActive(trip.status, trip.actualDepartAt) &&
                trip.status !== "COMPLETED" ? (
                  <Button
                    label={strings.trip.startTrip}
                    size="lg"
                    variant="primary"
                    loading={busyAction === "IN_PROGRESS"}
                    disabled={!checklist?.clearedAt}
                    onPress={() => void updateTripStatus("IN_PROGRESS")}
                  />
                ) : null}
              </View>
            </View>
          </Card>

          {/* Active Trip Quick Actions & Delay Reporting */}
          {isDriverTripLocationActive(trip.status, trip.actualDepartAt) ? (
            <Card variant="outlined">
              <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
                {strings.trip.reportDelay}
              </AppText>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: spacing.xs,
                  marginBottom: spacing.xs,
                }}
              >
                {driverDelayPresetMinutes.map((mins) => (
                  <Pressable
                    key={mins}
                    onPress={() => {
                      setDelayMinutes(mins);
                      setCustomDelay("");
                    }}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 6,
                      borderRadius: radius.pill,
                      backgroundColor:
                        !customDelay && delayMinutes === mins
                          ? colors.warningText
                          : colors.surfaceMuted,
                    }}
                  >
                    <AppText
                      variant="labelSmall"
                      weight="700"
                      color={!customDelay && delayMinutes === mins ? "#FFFFFF" : colors.textPrimary}
                    >
                      +{mins}m
                    </AppText>
                  </Pressable>
                ))}
              </View>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: spacing.xs,
                  marginBottom: spacing.xs,
                }}
              >
                {driverDelayReasons.map((r) => (
                  <Pressable
                    key={r}
                    onPress={() => setDelayReason(r)}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 4,
                      borderRadius: radius.md,
                      backgroundColor: delayReason === r ? colors.accent : colors.surfaceMuted,
                    }}
                  >
                    <AppText
                      variant="labelSmall"
                      color={delayReason === r ? "#FFFFFF" : colors.textPrimary}
                    >
                      {r.replaceAll("_", " ")}
                    </AppText>
                  </Pressable>
                ))}
              </View>
              <TextInputField
                label="Custom Minutes (optional)"
                keyboardType="numeric"
                value={customDelay}
                onChangeText={setCustomDelay}
                placeholder="e.g. 25"
              />
              <TextInputField
                label="Delay Note"
                value={delayNote}
                onChangeText={setDelayNote}
                placeholder="Optional note for dispatch & parents"
              />
              <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs }}>
                <View style={{ flex: 1 }}>
                  <Button
                    label={strings.trip.reportDelay}
                    size="lg"
                    variant="secondary"
                    loading={delayMutation.isPending}
                    onPress={() => void handleReportDelay()}
                  />
                </View>
                {trip.direction === "PICKUP" ? (
                  <View style={{ flex: 1 }}>
                    <Button
                      label={strings.trip.arrivedAtSchool}
                      size="lg"
                      variant="primary"
                      disabled={!parkedConfirmed}
                      loading={busyAction === "SCHOOL_ARRIVAL"}
                      onPress={() =>
                        void runOperation("SCHOOL_ARRIVAL", {
                          kind: "SCHOOL_ARRIVAL",
                          stopped: true,
                        })
                      }
                    />
                  </View>
                ) : null}
              </View>
            </Card>
          ) : null}

          {/* Reconciliation & End Trip */}
          <Card variant="elevated">
            <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
              {strings.trip.reconciliation}
            </AppText>
            <AppText
              variant="bodySmall"
              color={colors.textSecondary}
              style={{ marginBottom: spacing.xs }}
            >
              Stops completed: {doneStops} / {routeStops.length} • Students pending reconciliation:{" "}
              {unresolvedCount}
            </AppText>
            {unresolvedCount > 0 || doneStops < routeStops.length ? (
              <View style={{ gap: spacing.xs, marginBottom: spacing.sm }}>
                <AppText variant="bodySmall" color={colors.warningText}>
                  {strings.trip.unresolvedBlock}
                </AppText>
                <Button
                  label={strings.tabs.students}
                  size="sm"
                  variant="outline"
                  onPress={() => router.push("/(roles)/driver-students" as never)}
                />
              </View>
            ) : null}

            <TextInputField
              label="Ending Odometer (km)"
              keyboardType="numeric"
              value={finalOdometer || String(vehicle?.odometerKm ?? 0)}
              onChangeText={setFinalOdometer}
            />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: emptyChecked }}
              onPress={() => setEmptyChecked(!emptyChecked)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.xs,
                paddingVertical: spacing.sm,
              }}
            >
              <Badge
                label={emptyChecked ? "CHECKED" : "UNCHECKED"}
                tone={emptyChecked ? "success" : "warning"}
              />
              <AppText variant="bodySmall" style={{ flex: 1 }}>
                {strings.trip.emptyVehicleAck}
              </AppText>
            </Pressable>

            <View style={{ gap: spacing.sm }}>
              <Button
                label="Submit Final Empty Inspection"
                size="lg"
                variant="secondary"
                disabled={!parkedConfirmed || !emptyChecked}
                loading={busyAction === "FINAL_CHECK"}
                onPress={() =>
                  void runOperation("FINAL_CHECK", {
                    kind: "FINAL_CHECK",
                    stopped: true,
                    odometer:
                      Number.parseInt(finalOdometer || String(vehicle?.odometerKm ?? 0), 10) || 0,
                    emptyVehicleChecked: true,
                  })
                }
              />
              {trip.status !== "COMPLETED" ? (
                <Button
                  label={strings.trip.endTrip}
                  size="lg"
                  variant="primary"
                  disabled={
                    !parkedConfirmed ||
                    !emptyChecked ||
                    unresolvedCount > 0 ||
                    doneStops < routeStops.length
                  }
                  loading={busyAction === "COMPLETED"}
                  onPress={() => void updateTripStatus("COMPLETED")}
                />
              ) : null}
              <Button
                label={strings.more.logLostFoundItem}
                size="sm"
                variant="outline"
                onPress={() => router.push("/(roles)/driver-lost-found" as never)}
              />
            </View>
          </Card>
        </>
      )}
    </DriverShell>
  );
}
