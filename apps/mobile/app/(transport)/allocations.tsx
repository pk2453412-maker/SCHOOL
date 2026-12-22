import React, { useMemo, useState } from "react";
import { ScrollView } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Users } from "lucide-react-native";
import { buildQueryPath, createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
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
  SearchInput,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  computeSeatOccupancy,
  hasTransportPermission,
  invalidateTransportManager,
  type TransportAllocationRow,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

interface EligibleStudentRow {
  id: string;
  displayName?: string;
  fullName?: string;
  admissionNumber?: string;
}

export default function TransportAllocationsScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const queryClient = useQueryClient();

  const canAssign = hasTransportPermission(bootstrap, "transport.assign_students");
  const sessionId =
    bootstrap?.academicSession.currentSession?.id ??
    bootstrap?.academicSession.availableSessions[0]?.id ??
    "";

  const dashboardQ = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<TransportManagerDashboardPayload>(
        MOBILE_ENDPOINTS.dashboard("transport-manager"),
        { signal },
      ),
  });

  const [search, setSearch] = useState("");
  const [routeFilter, setRouteFilter] = useState<string>("ALL");
  const [showAllocateSheet, setShowAllocateSheet] = useState(false);
  const [studentQuery, setStudentQuery] = useState("");
  const [studentId, setStudentId] = useState("");
  const [routeId, setRouteId] = useState("");
  const [serviceMode, setServiceMode] = useState<"PICKUP" | "DROP" | "BOTH">("BOTH");
  const [pickupStopId, setPickupStopId] = useState("");
  const [dropStopId, setDropStopId] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState(
    dashboardQ.data?.todayIso ?? new Date().toISOString().slice(0, 10),
  );
  const [cancelTarget, setCancelTarget] = useState<TransportAllocationRow | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const eligibleQ = useQuery({
    queryKey: ["ops-transport-students", bootstrap?.school.id, sessionId, studentQuery, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: EligibleStudentRow[]; students?: EligibleStudentRow[] }>(
        buildQueryPath(MOBILE_ENDPOINTS.transportEligibleStudents, {
          purpose: "transport",
          academicSessionId: sessionId,
          search: studentQuery.trim() || undefined,
        }),
        { signal },
      ),
    enabled: showAllocateSheet && canAssign && Boolean(sessionId),
  });

  const data = dashboardQ.data;
  const routes = useMemo(() => (data?.routes ?? []).filter((r) => r.isActive), [data]);
  const vehicles = useMemo(() => data?.vehicles ?? [], [data]);
  const routeMap = useMemo(() => new Map((data?.routes ?? []).map((r) => [r.id, r])), [data]);
  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);

  const allocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.allocations ?? []).filter((a) => {
      if (a.status !== "ACTIVE") return false;
      if (routeFilter !== "ALL" && a.routeId !== routeFilter) return false;
      if (!q) return true;
      return (
        (a.studentName ?? "").toLowerCase().includes(q) ||
        (a.admissionNumber ?? "").toLowerCase().includes(q) ||
        a.studentId.toLowerCase().includes(q)
      );
    });
  }, [data, search, routeFilter]);

  const selectedRoute = routeMap.get(routeId);
  const selectedVehicle = selectedRoute ? vehicleMap.get(selectedRoute.vehicleId) : null;
  const occupancy = computeSeatOccupancy(
    selectedVehicle?.passengerCapacity ?? 0,
    selectedRoute?.activeStudentCount ?? 0,
  );
  const eligibleStudents = eligibleQ.data?.items ?? eligibleQ.data?.students ?? [];

  const allocateM = useMutation({
    mutationFn: () => {
      if (!sessionId) throw new Error("An active academic session is required.");
      if (occupancy.availableSeats <= 0 && selectedVehicle) {
        throw new Error(`No seats remaining on ${selectedRoute?.code ?? "route"}.`);
      }
      return mobileApi.post(MOBILE_ENDPOINTS.transportAllocations, {
        studentId,
        academicSessionId: sessionId,
        routeId,
        pickupStopId: serviceMode !== "DROP" ? pickupStopId || null : null,
        dropStopId: serviceMode !== "PICKUP" ? dropStopId || null : null,
        serviceMode,
        effectiveFrom: effectiveFrom.trim(),
        idempotencyKey: createIdempotencyKey("tm-alloc"),
      });
    },
    onSuccess: () => {
      setShowAllocateSheet(false);
      setStudentId("");
      setToast({ text: "Student allocated with transactional seat check.", tone: "success" });
      invalidateTransportManager(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const cancelM = useMutation({
    mutationFn: () => {
      if (!cancelTarget) throw new Error("Select allocation first.");
      return mobileApi.post(MOBILE_ENDPOINTS.transportAllocationCancel(cancelTarget.id), {
        reason: cancelReason.trim() || "Cancelled by Transport Manager",
      });
    },
    onSuccess: () => {
      setCancelTarget(null);
      setCancelReason("");
      setToast({ text: "Allocation cancelled cleanly.", tone: "success" });
      invalidateTransportManager(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  return (
    <AppScreen
      refreshing={dashboardQ.isRefetching}
      onRefresh={() => void dashboardQ.refetch()}
      header={
        <ScreenHeader
          title={t("Student Allocation")}
          showBack
          subtitle={`${allocations.length} active allocations`}
          rightAction={
            canAssign ? (
              <AppButton
                label={t("Allocate Student")}
                compact
                icon={<Plus size={14} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => setShowAllocateSheet(true)}
              />
            ) : undefined
          }
        />
      }
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search student name or admission no."
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        <FilterChip label="All Routes" selected={routeFilter === "ALL"} onPress={() => setRouteFilter("ALL")} />
        {routes.map((r) => (
          <FilterChip
            key={r.id}
            label={r.code}
            selected={routeFilter === r.id}
            onPress={() => setRouteFilter(r.id)}
          />
        ))}
      </ScrollView>

      {dashboardQ.isLoading && !data ? (
        <ListSkeleton rows={4} />
      ) : dashboardQ.isError ? (
        <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
      ) : allocations.length === 0 ? (
        <EmptyState title="No active student allocations" />
      ) : (
        <SurfaceGroup>
          {allocations.map((alloc, idx) => {
            const route = routeMap.get(alloc.routeId);
            return (
              <ListRow
                key={alloc.id}
                title={alloc.studentName ?? `Student ${alloc.studentId.slice(0, 8)}`}
                subtitle={`${alloc.admissionNumber ?? ""} • ${alloc.className ?? ""} ${alloc.sectionName ?? ""} • ${route?.code ?? "Route"} (${alloc.serviceMode})`}
                leading={<Users size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  <StatusIndicator
                    label={alloc.serviceMode}
                    tone="success"
                    showIcon={false}
                  />
                }
                showChevron={canAssign}
                showDivider={idx < allocations.length - 1}
                onPress={canAssign ? () => setCancelTarget(alloc) : undefined}
              />
            );
          })}
        </SurfaceGroup>
      )}

      {/* Allocate Student Sheet */}
      <BottomSheet
        visible={showAllocateSheet}
        title={t("Allocate Student")}
        onClose={() => setShowAllocateSheet(false)}
      >
        <ScrollView style={{ maxHeight: 450 }} contentContainerStyle={{ gap: spacing.sm }}>
          <SearchInput
            value={studentQuery}
            onChangeText={setStudentQuery}
            placeholder="Find student by name or admission number"
          />
          {eligibleQ.isLoading ? (
            <ListSkeleton rows={2} />
          ) : (
            <SelectInput
              label="Eligible Student"
              value={studentId}
              options={eligibleStudents.map((st) => ({
                label: `${st.displayName ?? st.fullName ?? st.id.slice(0, 8)}${st.admissionNumber ? ` (${st.admissionNumber})` : ""}`,
                value: st.id,
              }))}
              onSelect={setStudentId}
            />
          )}
          <SelectInput
            label="Active Route"
            value={routeId}
            options={routes.map((r) => {
              const v = vehicleMap.get(r.vehicleId);
              const occ = computeSeatOccupancy(v?.passengerCapacity ?? 0, r.activeStudentCount);
              return {
                label: `${r.code} • ${r.name} (${occ.availableSeats} seats free)`,
                value: r.id,
              };
            })}
            onSelect={(v) => {
              setRouteId(v);
              setPickupStopId("");
              setDropStopId("");
            }}
          />
          {selectedRoute && selectedVehicle ? (
            <AppText variant="micro" color={occupancy.availableSeats > 0 ? colors.success : colors.error}>
              Capacity: {occupancy.allocatedSeats}/{occupancy.totalSeats} allocated ({occupancy.availableSeats} seat(s) available)
            </AppText>
          ) : null}
          <SelectInput
            label="Service Mode"
            value={serviceMode}
            options={[
              { label: t("Both Pickup & Drop"), value: "BOTH" },
              { label: t("Pickup Only"), value: "PICKUP" },
              { label: t("Drop Only"), value: "DROP" },
            ]}
            onSelect={(v) => setServiceMode(v as typeof serviceMode)}
          />
          {serviceMode !== "DROP" ? (
            <SelectInput
              label="Pickup Stop"
              value={pickupStopId}
              options={(selectedRoute?.stops ?? []).map((s) => ({
                label: `${s.stopOrder}. ${s.stop?.name ?? s.stopId}${s.pickupTime ? ` (${s.pickupTime})` : ""}`,
                value: s.id,
              }))}
              onSelect={setPickupStopId}
            />
          ) : null}
          {serviceMode !== "PICKUP" ? (
            <SelectInput
              label="Drop Stop"
              value={dropStopId}
              options={(selectedRoute?.stops ?? []).map((s) => ({
                label: `${s.stopOrder}. ${s.stop?.name ?? s.stopId}${s.dropTime ? ` (${s.dropTime})` : ""}`,
                value: s.id,
              }))}
              onSelect={setDropStopId}
            />
          ) : null}
          <TextInputField label="Effective From (YYYY-MM-DD)" value={effectiveFrom} onChangeText={setEffectiveFrom} />
          <PrimaryButton
            label={t("Allocate Student")}
            loading={allocateM.isPending}
            disabled={!studentId || !routeId || (serviceMode !== "DROP" && !pickupStopId) || (serviceMode !== "PICKUP" && !dropStopId)}
            onPress={() => allocateM.mutate()}
          />
        </ScrollView>
      </BottomSheet>

      {/* Cancel Allocation Confirmation */}
      <ConfirmationDialog
        visible={Boolean(cancelTarget)}
        title={t("Cancel Allocation")}
        message={
          cancelTarget
            ? `Cancel transport service for ${cancelTarget.studentName ?? cancelTarget.studentId.slice(0, 8)}?`
            : ""
        }
        destructive
        busy={cancelM.isPending}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => cancelM.mutate()}
      />
    </AppScreen>
  );
}
