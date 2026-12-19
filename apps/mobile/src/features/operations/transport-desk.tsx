import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bus, MapPin, Users } from "lucide-react-native";
import { buildQueryPath, createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  SearchInput,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

interface VehicleRow { id: string; vehicleNo: string; registrationNo: string; name: string; vehicleType: string; passengerCapacity: number; status: string; }
interface RouteStopRow { id: string; stopOrder: number; pickupTime?: string | null; dropTime?: string | null; stop?: { name?: string; code?: string } | null; }
interface RouteRow { id: string; code: string; name: string; vehicleId: string; serviceDays: number[]; stops?: RouteStopRow[]; }
interface AllocationRow { id: string; studentId: string; routeId: string; status: string; serviceMode: string; effectiveFrom: string; pickupRouteStopId?: string | null; dropRouteStopId?: string | null; }
interface TripRow { id: string; routeId: string; direction: string; status: string; tripDate: string; scheduledDepartAt?: string | null; }
interface StudentRow { id: string; displayName?: string; fullName?: string; admissionNumber?: string; firstName?: string; lastName?: string; }

type TransportTab = "OVERVIEW" | "ROUTES" | "TRIPS" | "ALLOCATE";
const NEXT_TRIP_STATUS: Record<string, string | null> = {
  SCHEDULED: "READY",
  READY: "IN_PROGRESS",
  IN_PROGRESS: "COMPLETED",
};

export function TransportDesk() {
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const queryClient = useQueryClient();
  const permissions = new Set(bootstrap?.capabilities.permissions ?? []);
  const canManageTrips = permissions.has("transport.manage_trips");
  const canAssign = permissions.has("transport.assign_students");
  const academicSessionId = bootstrap?.academicSession.currentSession?.id ?? bootstrap?.academicSession.availableSessions[0]?.id;

  const [tab, setTab] = useState<TransportTab>("OVERVIEW");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentId, setStudentId] = useState("");
  const [routeId, setRouteId] = useState("");
  const [pickupStopId, setPickupStopId] = useState("");
  const [dropStopId, setDropStopId] = useState("");
  const [boardingTripId, setBoardingTripId] = useState("");
  const [boardingEvent, setBoardingEvent] = useState<"BOARDED" | "DROPPED" | "PICKUP_ABSENT">("BOARDED");

  const vehiclesQ = useQuery({
    queryKey: ["ops-transport-vehicles", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ vehicles: VehicleRow[] }>("/api/v1/school/transport/vehicles?limit=50", { signal }),
    enabled: tab === "OVERVIEW" || tab === "ROUTES",
  });
  const routesQ = useQuery({
    queryKey: ["ops-transport-routes", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ routes: RouteRow[] }>("/api/v1/school/transport/routes?limit=50", { signal }),
    enabled: tab === "OVERVIEW" || tab === "ROUTES" || tab === "ALLOCATE" || tab === "TRIPS",
  });
  const allocationsQ = useQuery({
    queryKey: ["ops-transport-allocations", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ allocations: AllocationRow[] }>("/api/v1/school/transport/allocations?limit=50", { signal }),
    enabled: tab === "OVERVIEW" || tab === "ALLOCATE" || tab === "TRIPS",
  });
  const tripsQ = useQuery({
    queryKey: ["ops-transport-trips", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ trips: TripRow[] }>("/api/v1/school/transport/trips?limit=25", { signal }),
    enabled: tab === "OVERVIEW" || tab === "TRIPS",
  });
  const studentsQ = useQuery({
    queryKey: ["ops-transport-students", bootstrap?.school.id, academicSessionId, studentSearch, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: StudentRow[]; students?: StudentRow[] }>(
        buildQueryPath("/api/v1/school/operations/eligible-students", {
          purpose: "transport", academicSessionId, search: studentSearch.trim() || undefined,
        }),
        { signal },
      ),
    enabled: tab === "ALLOCATE" && canAssign && Boolean(academicSessionId),
  });

  const routes = routesQ.data?.routes ?? [];
  const vehicles = vehiclesQ.data?.vehicles ?? [];
  const trips = tripsQ.data?.trips ?? [];
  const allocations = allocationsQ.data?.allocations ?? [];
  const selectedRoute = routes.find((r) => r.id === routeId);
  const routeOptions = routes.map((r) => ({ label: `${r.code} · ${r.name}`, value: r.id }));
  const stopOptions = (selectedRoute?.stops ?? []).map((s) => ({
    label: `${s.stop?.name ?? "Stop"}${s.pickupTime ? ` · ${s.pickupTime}` : ""}`,
    value: s.id,
  }));
  const studentRows = studentsQ.data?.items ?? studentsQ.data?.students ?? [];
  const activeAllocations = allocations.filter((a) => a.status === "ACTIVE");

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["ops-transport-allocations"] });
    void queryClient.invalidateQueries({ queryKey: ["ops-transport-trips"] });
    void queryClient.invalidateQueries({ queryKey: ["ops-transport-vehicles"] });
  };

  const allocateM = useMutation({
    mutationFn: () => {
      const academicSessionId = bootstrap?.academicSession.currentSession?.id;
      if (!academicSessionId) throw new Error("An active academic session is required.");
      return mobileApi.post("/api/v1/school/transport/allocations", {
        studentId,
        academicSessionId,
        routeId,
        pickupStopId: pickupStopId || null,
        dropStopId: dropStopId || null,
        serviceMode: pickupStopId && dropStopId ? "BOTH" : dropStopId ? "DROP" : "PICKUP",
        effectiveFrom: new Date().toISOString().slice(0, 10),
        idempotencyKey: createIdempotencyKey("transport-alloc"),
      });
    },
    onSuccess: () => {
      setToast({ text: "Student allocated to route.", tone: "success" });
      setStudentId("");
      refresh();
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const cancelM = useMutation({
    mutationFn: (allocationId: string) =>
      mobileApi.post(`/api/v1/school/transport/allocations/${encodeURIComponent(allocationId)}/cancel`, {
        reason: "Cancelled from mobile transport desk",
      }),
    onSuccess: () => {
      setToast({ text: "Allocation cancelled.", tone: "success" });
      refresh();
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const tripStatusM = useMutation({
    mutationFn: ({ tripId, status }: { tripId: string; status: string }) =>
      mobileApi.patch(`/api/v1/school/transport/trips/${encodeURIComponent(tripId)}/status`, {
        status,
        ...(status === "CANCELLED" ? { reason: "Cancelled from mobile transport desk" } : {}),
      }),
    onSuccess: () => {
      setToast({ text: "Trip status updated.", tone: "success" });
      refresh();
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const passengerM = useMutation({
    mutationFn: (input: { studentId: string; stopId: string }) => {
      if (!boardingTripId || !input.stopId) throw new Error("Select a trip and stop first.");
      return mobileApi.post(`/api/v1/school/transport/trips/${encodeURIComponent(boardingTripId)}/passengers`, {
        studentId: input.studentId,
        stopId: input.stopId,
        eventType: boardingEvent,
        idempotencyKey: createIdempotencyKey("trip-passenger"),
      });
    },
    onSuccess: () => setToast({ text: "Passenger event recorded.", tone: "success" }),
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const boardingTrip = trips.find((t) => t.id === boardingTripId);
  const boardingRoute = routes.find((r) => r.id === boardingTrip?.routeId);
  const boardingAllocations = activeAllocations.filter((a) => a.routeId === boardingTrip?.routeId);
  const tabs = useMemo(() => {
    const list: Array<{ key: TransportTab; label: string }> = [{ key: "OVERVIEW", label: "Overview" }, { key: "ROUTES", label: "Routes" }, { key: "TRIPS", label: "Trips" }];
    if (canAssign) list.push({ key: "ALLOCATE", label: "Allocations" });
    return list;
  }, [canAssign]);

  return (
    <View style={{ gap: spacing.md }}>
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {tabs.map((item) => <FilterChip key={item.key} label={item.label} selected={tab === item.key} onPress={() => setTab(item.key)} />)}
      </ScrollView>

      {tab === "OVERVIEW" ? (
        vehiclesQ.isError || routesQ.isError || tripsQ.isError || allocationsQ.isError ? (
          <ApiQueryErrorState error={vehiclesQ.error ?? routesQ.error ?? tripsQ.error ?? allocationsQ.error} onRetry={() => { void vehiclesQ.refetch(); void routesQ.refetch(); void tripsQ.refetch(); void allocationsQ.refetch(); }} />
        ) : vehiclesQ.isLoading ? <ListSkeleton rows={3} /> : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile label="Vehicles" value={vehicles.length} hint={`${vehicles.filter((v) => v.status === "AVAILABLE" || v.status === "ASSIGNED").length} schedulable`} tone="accent" />
            <MetricTile label="Active routes" value={routes.length} hint={`${trips.length} scheduled trips`} tone="primary" />
            <MetricTile label="Assigned students" value={activeAllocations.length} hint="Active allocations" tone="success" />
            <MetricTile label="Capacity" value={vehicles.reduce((sum, v) => sum + v.passengerCapacity, 0)} hint="Total passenger seats" tone="primary" />
          </View>
        )
      ) : null}

      {tab === "ROUTES" ? (
        vehiclesQ.isError || routesQ.isError ? (
          <ApiQueryErrorState error={routesQ.error ?? vehiclesQ.error} onRetry={() => { void vehiclesQ.refetch(); void routesQ.refetch(); }} />
        ) : routesQ.isLoading ? <ListSkeleton rows={4} /> : routes.length === 0 ? <EmptyState title="No active transport routes" /> : (
          <View style={{ gap: spacing.md }}>
            {routes.map((route) => {
              const vehicle = vehicles.find((v) => v.id === route.vehicleId);
              return (
                <View key={route.id} style={{ gap: spacing.xs }}>
                  <SurfaceGroup>
                    <ListRow
                      title={`${route.code} · ${route.name}`}
                      subtitle={`${vehicle ? `${vehicle.vehicleNo} (${vehicle.passengerCapacity} seats)` : "Vehicle assigned"} • Days ${route.serviceDays.join(", ")}`}
                      leading={<Bus size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      showDivider={false}
                    />
                  </SurfaceGroup>
                  <SurfaceGroup>
                    {(route.stops ?? []).map((stop, idx, arr) => (
                      <ListRow
                        key={stop.id}
                        title={`${stop.stopOrder}. ${stop.stop?.name ?? "Stop"}`}
                        subtitle={[stop.pickupTime ? `Pickup ${stop.pickupTime}` : null, stop.dropTime ? `Drop ${stop.dropTime}` : null].filter(Boolean).join(" • ") || undefined}
                        leading={<MapPin size={15} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                        showDivider={idx < arr.length - 1}
                      />
                    ))}
                  </SurfaceGroup>
                </View>
              );
            })}
          </View>
        )
      ) : null}

      {tab === "TRIPS" ? (
        tripsQ.isError || routesQ.isError ? (
          <ApiQueryErrorState error={tripsQ.error ?? routesQ.error} onRetry={() => { void tripsQ.refetch(); void routesQ.refetch(); }} />
        ) : tripsQ.isLoading ? <ListSkeleton rows={4} /> : trips.length === 0 ? <EmptyState title="No scheduled trips" /> : (
          <View style={{ gap: spacing.md }}>
            <SurfaceGroup>
              {trips.slice(0, 15).map((trip, idx, arr) => {
                const route = routes.find((r) => r.id === trip.routeId);
                const nextStatus = NEXT_TRIP_STATUS[trip.status];
                return (
                  <ListRow
                    key={trip.id}
                    title={`${route?.code ?? "Route"} · ${trip.direction}`}
                    subtitle={`${trip.tripDate.slice(0, 10)}${trip.scheduledDepartAt ? ` · ${new Date(trip.scheduledDepartAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}`}
                    leading={<Bus size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={
                      nextStatus && canManageTrips ? (
                        <AppButton
                          label={nextStatus === "IN_PROGRESS" ? "Start" : nextStatus === "COMPLETED" ? "Complete" : "Ready"}
                          compact
                          loading={tripStatusM.isPending}
                          disabled={tripStatusM.isPending}
                          onPress={() => tripStatusM.mutate({ tripId: trip.id, status: nextStatus })}
                        />
                      ) : <StatusIndicator label={trip.status} tone={trip.status === "COMPLETED" ? "success" : trip.status === "CANCELLED" ? "error" : "info"} showIcon={false} />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                );
              })}
            </SurfaceGroup>

            {canManageTrips ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title="Passenger boarding" />
                <SelectInput label="Trip" value={boardingTripId} options={trips.slice(0, 15).map((t) => ({ label: `${routes.find((r) => r.id === t.routeId)?.code ?? "Route"} · ${t.direction} · ${t.tripDate.slice(0, 10)}`, value: t.id }))} onSelect={(value) => { setBoardingTripId(value); }} />
                <SelectInput label="Event" value={boardingEvent} options={[{ label: "Boarded", value: "BOARDED" }, { label: "Dropped", value: "DROPPED" }, { label: "Pickup absent", value: "PICKUP_ABSENT" }]} onSelect={(value) => setBoardingEvent(value as typeof boardingEvent)} />
                {boardingTripId && boardingAllocations.length === 0 ? <EmptyState title="No active allocations on this route" /> : null}
                {boardingTrip ? boardingAllocations.map((allocation) => (
                  <SurfaceGroup key={allocation.id}>
                    <ListRow
                      title={`Student ${allocation.studentId.slice(0, 8)}`}
                      subtitle={`${allocation.serviceMode} • pickup stop ${allocation.pickupRouteStopId?.slice(0, 8) ?? "—"}`}
                      leading={<Users size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={
                        <AppButton
                          label="Record"
                          compact
                          variant="outline"
                          loading={passengerM.isPending}
                          disabled={passengerM.isPending || !boardingRoute?.stops?.length}
                          onPress={() => passengerM.mutate({ studentId: allocation.studentId, stopId: boardingRoute?.stops?.[0]?.id ?? "" })}
                        />
                      }
                      showDivider={false}
                    />
                  </SurfaceGroup>
                )) : null}
              </View>
            ) : null}
          </View>
        )
      ) : null}

      {tab === "ALLOCATE" && canAssign ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Allocate student to route" />
          <SearchInput value={studentSearch} onChangeText={setStudentSearch} placeholder="Search student name or admission no." />
          {studentsQ.isLoading ? <ListSkeleton rows={2} /> : studentsQ.isError ? (
            <ApiQueryErrorState error={studentsQ.error} onRetry={() => void studentsQ.refetch()} />
          ) : studentRows.length === 0 ? <EmptyState title="No students found" /> : (
            <SurfaceGroup>
              {studentRows.slice(0, 6).map((student, idx, arr) => (
                <ListRow
                  key={student.id}
                  title={student.displayName ?? student.fullName ?? ([student.firstName, student.lastName].filter(Boolean).join(" ") || "Student")}
                  subtitle={student.admissionNumber}
                  trailing={studentId === student.id ? <StatusIndicator label="Selected" tone="success" showIcon={false} /> : undefined}
                  showChevron={studentId !== student.id}
                  showDivider={idx < arr.length - 1}
                  onPress={() => setStudentId(student.id)}
                />
              ))}
            </SurfaceGroup>
          )}
          <SelectInput label="Route" value={routeId} options={routeOptions} onSelect={(value) => { setRouteId(value); setPickupStopId(""); setDropStopId(""); }} />
          <SelectInput label="Pickup stop" value={pickupStopId} options={stopOptions} onSelect={setPickupStopId} />
          <SelectInput label="Drop-off stop" value={dropStopId} options={stopOptions} onSelect={setDropStopId} />
          <AppButton label="Allocate student" loading={allocateM.isPending} disabled={!studentId || !routeId || (!pickupStopId && !dropStopId) || allocateM.isPending} onPress={() => { setToast(null); allocateM.mutate(); }} />

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Active allocations" />
            {allocationsQ.isLoading ? <ListSkeleton rows={2} /> : activeAllocations.length === 0 ? <EmptyState title="No active allocations" /> : (
              <SurfaceGroup>
                {activeAllocations.slice(0, 20).map((allocation, idx, arr) => (
                  <ListRow
                    key={allocation.id}
                    title={`Student ${allocation.studentId.slice(0, 8)}`}
                    subtitle={`${routes.find((r) => r.id === allocation.routeId)?.code ?? "Route"} • ${allocation.serviceMode} • from ${allocation.effectiveFrom.slice(0, 10)}`}
                    trailing={<AppButton label="Cancel" compact variant="outline" loading={cancelM.isPending} disabled={cancelM.isPending} onPress={() => cancelM.mutate(allocation.id)} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      ) : null}
      {tab === "ALLOCATE" && !canAssign ? <EmptyState title="Allocation changes require transport assignment permission" /> : null}
      <AppText variant="micro" tone="secondary">Live GPS tracking is shown only when an authorized tracking service is configured.</AppText>
    </View>
  );
}
