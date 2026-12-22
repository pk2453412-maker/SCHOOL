import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Compass, Plus, Users } from "lucide-react-native";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  detectDriverDutyOverlap,
  hasTransportPermission,
  invalidateTransportManager,
  isVehicleSchedulable,
  type TransportManagerDashboardPayload,
  type TransportTripRow,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

const TRIP_FILTERS = ["ALL", "IN_PROGRESS", "READY", "SCHEDULED", "DELAYED", "COMPLETED", "CANCELLED"] as const;

export default function TransportTripsScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const queryClient = useQueryClient();

  const canManageTrips = hasTransportPermission(bootstrap, "transport.manage_trips");
  const canAttendance = hasTransportPermission(bootstrap, "transport.record_attendance");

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
  const vehicles = useMemo(() => data?.vehicles ?? [], [data]);
  const trips = useMemo(() => data?.trips ?? [], [data]);
  const allocations = useMemo(() => (data?.allocations ?? []).filter((a) => a.status === "ACTIVE"), [data]);
  const crew = useMemo(() => data?.crew ?? [], [data]);

  const [statusFilter, setStatusFilter] = useState<(typeof TRIP_FILTERS)[number]>("ALL");
  const [selectedTrip, setSelectedTrip] = useState<TransportTripRow | null>(null);
  const [showCreateSheet, setShowCreateSheet] = useState(false);
  const [pendingTransition, setPendingTransition] = useState<{
    trip: TransportTripRow;
    nextStatus: "READY" | "IN_PROGRESS" | "COMPLETED" | "DELAYED" | "CANCELLED";
  } | null>(null);
  const [transitionReason, setTransitionReason] = useState("");
  const [exceptionTarget, setExceptionTarget] = useState<{ studentId: string; stopId: string } | null>(null);
  const [exceptionReason, setExceptionReason] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  // Schedule Trip form
  const [routeId, setRouteId] = useState("");
  const [tripDate, setTripDate] = useState(data?.todayIso ?? new Date().toISOString().slice(0, 10));
  const [direction, setDirection] = useState<"PICKUP" | "DROP">("PICKUP");
  const [departTime, setDepartTime] = useState("07:30");
  const [driverId, setDriverId] = useState("");

  const routeMap = useMemo(() => new Map((data?.routes ?? []).map((r) => [r.id, r])), [data]);
  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);
  const driverMap = useMemo(() => new Map(crew.map((c) => [c.id, c])), [crew]);

  const filteredTrips = useMemo(
    () => trips.filter((tr) => statusFilter === "ALL" || tr.status === statusFilter),
    [trips, statusFilter],
  );

  const selectedDriverObj = crew.find((c) => c.id === driverId);
  const driverConflict = detectDriverDutyOverlap(
    trips,
    driverId || null,
    tripDate,
    `${tripDate}T${departTime}:00.000Z`,
  );

  const createTripM = useMutation({
    mutationFn: () => {
      if (selectedDriverObj?.onApprovedLeave) {
        throw new Error(`${selectedDriverObj.displayName} is on approved leave on ${tripDate}.`);
      }
      if (driverConflict) {
        throw new Error(`Driver already scheduled for an overlapping trip on ${tripDate}.`);
      }
      return mobileApi.post(MOBILE_ENDPOINTS.transportTrips, {
        routeId,
        tripDate,
        direction,
        scheduledDepartAt: `${tripDate}T${departTime}:00.000Z`,
        driverEmployeeId: driverId || undefined,
        idempotencyKey: createIdempotencyKey("tm-trip"),
      });
    },
    onSuccess: () => {
      setShowCreateSheet(false);
      setToast({ text: "Trip scheduled.", tone: "success" });
      invalidateTransportManager(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const transitionM = useMutation({
    mutationFn: (input: {
      tripId: string;
      status: "READY" | "IN_PROGRESS" | "COMPLETED" | "DELAYED" | "CANCELLED";
      reason?: string;
    }) =>
      mobileApi.patch(MOBILE_ENDPOINTS.transportTripStatus(input.tripId), {
        status: input.status,
        ...(input.reason ? { reason: input.reason } : {}),
      }),
    onSuccess: () => {
      setPendingTransition(null);
      setTransitionReason("");
      setToast({ text: "Trip status updated.", tone: "success" });
      invalidateTransportManager(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const passengerM = useMutation({
    mutationFn: (input: {
      tripId: string;
      studentId: string;
      stopId: string;
      eventType: "BOARDED" | "PICKUP_ABSENT" | "DROPPED" | "EXCEPTION";
      reason?: string;
    }) =>
      mobileApi.post(MOBILE_ENDPOINTS.transportTripPassengers(input.tripId), {
        studentId: input.studentId,
        stopId: input.stopId,
        eventType: input.eventType,
        ...(input.reason ? { reason: input.reason } : {}),
        idempotencyKey: createIdempotencyKey("tm-pax"),
      }),
    onSuccess: () => {
      setExceptionTarget(null);
      setExceptionReason("");
      setToast({ text: "Passenger attendance event recorded.", tone: "success" });
      invalidateTransportManager(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const liveSelectedTrip = selectedTrip
    ? trips.find((x) => x.id === selectedTrip.id) ?? selectedTrip
    : null;
  const manifestStudents = useMemo(() => {
    if (!liveSelectedTrip) return [];
    const route = routeMap.get(liveSelectedTrip.routeId);
    const routeAllocs = allocations.filter((a) => a.routeId === liveSelectedTrip.routeId);
    return routeAllocs.map((a) => {
      const stopId =
        liveSelectedTrip.direction === "DROP"
          ? a.dropRouteStopId ?? route?.stops[0]?.id ?? ""
          : a.pickupRouteStopId ?? route?.stops[0]?.id ?? "";
      const events = liveSelectedTrip.passengerEvents.filter((e) => e.studentId === a.studentId);
      const boarded = events.some((e) => e.eventType === "BOARDED");
      const absent = events.some((e) => e.eventType === "PICKUP_ABSENT");
      const dropped = events.some((e) => e.eventType === "DROPPED");
      const exception = events.some((e) => e.eventType === "EXCEPTION");
      return {
        allocation: a,
        stopId,
        boarded,
        absent,
        dropped,
        exception,
        earlyDeparted: Boolean(a.earlyDepartureReleasedAt),
      };
    });
  }, [liveSelectedTrip, allocations, routeMap]);

  const schedulableRoutes = routes.filter((r) => {
    const v = vehicleMap.get(r.vehicleId);
    return v ? isVehicleSchedulable(v.status) : true;
  });

  return (
    <AppScreen
      refreshing={dashboardQ.isRefetching}
      onRefresh={() => void dashboardQ.refetch()}
      header={
        <ScreenHeader
          title={t("Trips")}
          subtitle={`${filteredTrips.length} trips`}
          rightAction={
            canManageTrips ? (
              <AppButton
                label={t("Schedule Trip")}
                compact
                icon={<Plus size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => setShowCreateSheet(true)}
              />
            ) : undefined
          }
        />
      }
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {TRIP_FILTERS.map((st) => (
          <FilterChip
            key={st}
            label={st.replace("_", " ")}
            selected={statusFilter === st}
            onPress={() => setStatusFilter(st)}
          />
        ))}
      </ScrollView>

      {dashboardQ.isLoading && !data ? (
        <ListSkeleton rows={4} />
      ) : dashboardQ.isError ? (
        <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
      ) : filteredTrips.length === 0 ? (
        <EmptyState title="No trips match status filter" />
      ) : (
        <SurfaceGroup>
          {filteredTrips.map((tr, idx) => {
            const route = routeMap.get(tr.routeId);
            const drv = tr.driverEmployeeId ? driverMap.get(tr.driverEmployeeId) : null;
            return (
              <ListRow
                key={tr.id}
                title={`${route?.code ?? "Route"} • ${tr.direction}`}
                subtitle={`${tr.tripDate} • ${new Date(tr.scheduledDepartAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} • Driver: ${drv?.displayName ?? "Unassigned"} • Events: ${tr.passengerEvents.length}`}
                leading={<Compass size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  <StatusIndicator
                    label={tr.status.replace("_", " ")}
                    tone={
                      tr.status === "IN_PROGRESS" || tr.status === "COMPLETED"
                        ? "success"
                        : tr.status === "DELAYED" || tr.status === "CANCELLED"
                          ? "error"
                          : "info"
                    }
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < filteredTrips.length - 1}
                onPress={() => setSelectedTrip(tr)}
              />
            );
          })}
        </SurfaceGroup>
      )}

      {/* Trip Timeline & Passenger Manifest Sheet */}
      <BottomSheet
        visible={Boolean(liveSelectedTrip) && !pendingTransition && !exceptionTarget}
        title={liveSelectedTrip ? `${routeMap.get(liveSelectedTrip.routeId)?.code ?? "Trip"} • ${liveSelectedTrip.direction}` : ""}
        onClose={() => setSelectedTrip(null)}
      >
        {liveSelectedTrip ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="bodyMedium">
              Status: {liveSelectedTrip.status} • Date: {liveSelectedTrip.tripDate}
            </AppText>
            <AppText variant="micro" tone="secondary">
              Scheduled: {liveSelectedTrip.scheduledDepartAt}
              {liveSelectedTrip.actualDepartAt ? ` • Departed: ${liveSelectedTrip.actualDepartAt}` : ""}
              {liveSelectedTrip.actualArriveAt ? ` • Arrived: ${liveSelectedTrip.actualArriveAt}` : ""}
            </AppText>

            {canManageTrips ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {liveSelectedTrip.status === "SCHEDULED" ? (
                  <AppButton
                    label={t("Ready")}
                    compact
                    onPress={() => transitionM.mutate({ tripId: liveSelectedTrip.id, status: "READY" })}
                  />
                ) : null}
                {(liveSelectedTrip.status === "READY" || liveSelectedTrip.status === "DELAYED") ? (
                  <AppButton
                    label={t("Start Trip")}
                    compact
                    onPress={() => transitionM.mutate({ tripId: liveSelectedTrip.id, status: "IN_PROGRESS" })}
                  />
                ) : null}
                {liveSelectedTrip.status === "IN_PROGRESS" ? (
                  <AppButton
                    label={t("Complete Trip")}
                    compact
                    onPress={() => transitionM.mutate({ tripId: liveSelectedTrip.id, status: "COMPLETED" })}
                  />
                ) : null}
                {["READY", "IN_PROGRESS"].includes(liveSelectedTrip.status) ? (
                  <AppButton
                    label={t("Mark Delayed")}
                    compact
                    variant="outline"
                    onPress={() => setPendingTransition({ trip: liveSelectedTrip, nextStatus: "DELAYED" })}
                  />
                ) : null}
                {["SCHEDULED", "READY", "DELAYED"].includes(liveSelectedTrip.status) ? (
                  <AppButton
                    label={t("Cancel Trip")}
                    compact
                    variant="outline"
                    onPress={() => setPendingTransition({ trip: liveSelectedTrip, nextStatus: "CANCELLED" })}
                  />
                ) : null}
              </View>
            ) : null}

            <SectionHeader title={`${t("Passenger Manifest")} (${manifestStudents.length})`} />
            {manifestStudents.length === 0 ? (
              <EmptyState title="No students allocated on this route" />
            ) : (
              manifestStudents.map((row) => (
                <View key={row.allocation.id} style={{ gap: spacing.xs, paddingBottom: spacing.sm }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.xs }}>
                    <AppText variant="bodyMedium" style={{ flex: 1 }}>
                      {row.allocation.studentName ?? row.allocation.studentId.slice(0, 8)}
                      {row.allocation.admissionNumber ? ` (${row.allocation.admissionNumber})` : ""}
                    </AppText>
                    <Users size={14} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
                  </View>

                  {row.earlyDeparted ? (
                    <StatusIndicator label={t("Early Departure Released")} tone="warning" />
                  ) : null}

                  <AppText variant="micro" tone="secondary">
                    {row.dropped
                      ? t("Dropped")
                      : row.boarded
                        ? t("Boarded")
                        : row.absent
                          ? t("Pickup Absent")
                          : row.exception
                            ? t("Exception")
                            : "Pending Boarding (not marked absent)"}
                  </AppText>

                  {canAttendance && liveSelectedTrip.status === "IN_PROGRESS" && row.stopId && !row.earlyDeparted ? (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                      {!row.boarded && !row.absent ? (
                        <>
                          <AppButton
                            label={t("Boarded")}
                            compact
                            onPress={() =>
                              passengerM.mutate({
                                tripId: liveSelectedTrip.id,
                                studentId: row.allocation.studentId,
                                stopId: row.stopId,
                                eventType: "BOARDED",
                              })
                            }
                          />
                          <AppButton
                            label={t("Pickup Absent")}
                            compact
                            variant="outline"
                            onPress={() =>
                              passengerM.mutate({
                                tripId: liveSelectedTrip.id,
                                studentId: row.allocation.studentId,
                                stopId: row.stopId,
                                eventType: "PICKUP_ABSENT",
                              })
                            }
                          />
                        </>
                      ) : null}
                      {row.boarded && !row.dropped ? (
                        <AppButton
                          label={t("Dropped")}
                          compact
                          onPress={() =>
                            passengerM.mutate({
                              tripId: liveSelectedTrip.id,
                              studentId: row.allocation.studentId,
                              stopId: row.stopId,
                              eventType: "DROPPED",
                            })
                          }
                        />
                      ) : null}
                      <AppButton
                        label={t("Exception")}
                        compact
                        variant="outline"
                        icon={<AlertCircle size={13} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
                        onPress={() => setExceptionTarget({ studentId: row.allocation.studentId, stopId: row.stopId })}
                      />
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </View>
        ) : null}
      </BottomSheet>

      {/* Schedule Trip Sheet */}
      <BottomSheet
        visible={showCreateSheet}
        title={t("Schedule Trip")}
        onClose={() => setShowCreateSheet(false)}
      >
        <View style={{ gap: spacing.sm }}>
          <SelectInput
            label="Active Route"
            value={routeId}
            options={schedulableRoutes.map((r) => ({ label: `${r.code} • ${r.name}`, value: r.id }))}
            onSelect={setRouteId}
          />
          <TextInputField label="Trip Date (YYYY-MM-DD)" value={tripDate} onChangeText={setTripDate} />
          <SelectInput
            label="Direction"
            value={direction}
            options={[
              { label: "Pickup", value: "PICKUP" },
              { label: "Drop", value: "DROP" },
            ]}
            onSelect={(v) => setDirection(v as typeof direction)}
          />
          <TextInputField label="Scheduled Departure (HH:MM)" value={departTime} onChangeText={setDepartTime} />
          <SelectInput
            label="Assigned Driver"
            value={driverId}
            options={crew.map((c) => ({
              label: `${c.displayName}${c.onApprovedLeave ? " (ON LEAVE)" : ""}`,
              value: c.id,
            }))}
            onSelect={setDriverId}
          />
          {selectedDriverObj?.onApprovedLeave ? (
            <AppText variant="micro" color={colors.error}>
              Selected driver is on approved leave today. Choose a substitute driver.
            </AppText>
          ) : null}
          {driverConflict ? (
            <AppText variant="micro" color={colors.error}>
              Driver conflict: already assigned to an overlapping active trip at {driverConflict.scheduledDepartAt}.
            </AppText>
          ) : null}
          <PrimaryButton
            label={t("Schedule Trip")}
            loading={createTripM.isPending}
            disabled={!routeId || Boolean(selectedDriverObj?.onApprovedLeave) || Boolean(driverConflict)}
            onPress={() => createTripM.mutate()}
          />
        </View>
      </BottomSheet>

      {/* Delay/Cancel Reason Dialog */}
      <BottomSheet
        visible={Boolean(pendingTransition)}
        title={pendingTransition ? `${pendingTransition.nextStatus} Reason` : ""}
        onClose={() => setPendingTransition(null)}
      >
        <View style={{ gap: spacing.sm }}>
          <TextInputField
            label="Operational Reason"
            value={transitionReason}
            onChangeText={setTransitionReason}
            placeholder="Traffic delay / breakdown / school notice"
          />
          <PrimaryButton
            label="Confirm Update"
            loading={transitionM.isPending}
            disabled={transitionReason.trim().length < 3}
            onPress={() => {
              if (pendingTransition) {
                transitionM.mutate({
                  tripId: pendingTransition.trip.id,
                  status: pendingTransition.nextStatus,
                  reason: transitionReason.trim(),
                });
              }
            }}
          />
        </View>
      </BottomSheet>

      {/* Exception Reason Dialog */}
      <BottomSheet
        visible={Boolean(exceptionTarget) && Boolean(liveSelectedTrip)}
        title="Record Passenger Exception"
        onClose={() => setExceptionTarget(null)}
      >
        <View style={{ gap: spacing.sm }}>
          <TextInputField
            label="Exception Reason"
            value={exceptionReason}
            onChangeText={setExceptionReason}
            placeholder="Guardian not at stop / alternate handover requested"
          />
          <PrimaryButton
            label="Submit Exception"
            loading={passengerM.isPending}
            disabled={exceptionReason.trim().length < 3}
            onPress={() => {
              if (liveSelectedTrip && exceptionTarget) {
                passengerM.mutate({
                  tripId: liveSelectedTrip.id,
                  studentId: exceptionTarget.studentId,
                  stopId: exceptionTarget.stopId,
                  eventType: "EXCEPTION",
                  reason: exceptionReason.trim(),
                });
              }
            }}
          />
        </View>
      </BottomSheet>

      <ConfirmationDialog visible={false} title="" message="" onCancel={() => undefined} onConfirm={() => undefined} />
    </AppScreen>
  );
}
