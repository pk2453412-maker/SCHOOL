import React, { useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey,
  MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi,
  toConciseErrorMessage } from "@/api/session-client";
import { PauseCircle,
  PlayCircle,
  Plus,
  Users } from "lucide-react-native";
import {
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  FilterChip,
  ScreenHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  AppInput,
  ErrorBanner,
  SearchBar,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  computeSeatOccupancy,
  hasTransportPermission,
  invalidateTransportManager,
  manageAllocationLifecycleApi,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportAllocationsScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [routeId, setRouteId] = useState("");
  const [serviceMode, setServiceMode] = useState<"BOTH" | "PICKUP" | "DROP">("BOTH");
  const [pickupStopId, setPickupStopId] = useState("");
  const [dropStopId, setDropStopId] = useState("");
  const [pickupInstructions, setPickupInstructions] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const eligibleQuery = useQuery({
    queryKey: ["ops-transport-students", bootstrap?.school.id, epoch],
    queryFn: () =>
      mobileApi.get<{ students: Array<{ id: string; preferredDisplayName: string; admissionNumber: string; academicSessionId?: string }> }>(
        MOBILE_ENDPOINTS.transportEligibleStudents,
      ),
    enabled: Boolean(bootstrap && open),
  });

  const canAssign = hasTransportPermission(bootstrap, "transport.assign_students");
  const selectedRoute = (query.data?.routes ?? []).find((r) => r.id === routeId) ?? query.data?.routes[0];
  const selectedVehicle = (query.data?.vehicles ?? []).find((v) => v.id === selectedRoute?.vehicleId);
  const occupancy = computeSeatOccupancy(selectedVehicle?.passengerCapacity ?? 0, selectedRoute?.activeStudentCount ?? 0);

  const filteredAllocations = useMemo(() => {
    const list = query.data?.allocations ?? [];
    const q = search.trim().toLowerCase();
    return q
      ? list.filter(
          (a) =>
            (a.studentName ?? "").toLowerCase().includes(q) ||
            (a.admissionNumber ?? "").toLowerCase().includes(q),
        )
      : list;
  }, [query.data?.allocations, search]);

  const handleAssign = async () => {
    if (occupancy.availableSeats <= 0) {
      setError("Vehicle seat capacity is exhausted — choose another route or upgrade capacity.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const stu = eligibleQuery.data?.students.find((s) => s.id === studentId);
      await mobileApi.post(MOBILE_ENDPOINTS.transportAllocations, {
        studentId,
        academicSessionId: stu?.academicSessionId ?? bootstrap?.academicSession?.currentSession?.id,
        routeId: selectedRoute?.id,
        serviceMode,
        pickupRouteStopId: serviceMode !== "DROP" ? (pickupStopId || selectedRoute?.stops[0]?.id) : null,
        dropRouteStopId: serviceMode !== "PICKUP" ? (dropStopId || selectedRoute?.stops[0]?.id) : null,
        effectiveFrom: new Date().toISOString().slice(0, 10),
        pickupInstructions: pickupInstructions.trim() || null,
        idempotencyKey: createIdempotencyKey("trn-alloc"),
      });
      invalidateTransportManager(queryClient);
      setOpen(false);
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (allocationId: string, action: "SUSPEND" | "RESUME" | "CANCEL") => {
    setError(null);
    try {
      await manageAllocationLifecycleApi(allocationId, {
        action,
        reason: `Transport Manager updated allocation status: ${action}`,
      });
      invalidateTransportManager(queryClient);
    } catch (err) {
      setError(toConciseErrorMessage(err));
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Student Allocation")}
        subtitle={`${filteredAllocations.length} allocation(s)`}
        rightAction={
          canAssign ? (
            <AppButton
              compact
              variant="primary"
              label={t("Assign Student")}
              icon={<Plus size={14} color="#FFFFFF" />}
              onPress={() => {
                setRouteId(query.data?.routes[0]?.id ?? "");
                setOpen(true);
              }}
            />
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search student name or admission number" />
        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          filteredAllocations.map((alloc) => {
            const route = query.data?.routes.find((r) => r.id === alloc.routeId);
            return (
              <SurfaceGroup key={alloc.id} style={{ padding: spacing.md, gap: 8 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Users size={15} color={colors.accent} />
                      <AppText variant="bodyMedium" color={colors.textPrimary}>
                        {alloc.studentName ?? alloc.studentId.slice(0, 8)} {alloc.admissionNumber ? `(${alloc.admissionNumber})` : ""}
                      </AppText>
                    </View>
                    <AppText variant="micro" tone="secondary">
                      {`${alloc.className ?? ""} ${alloc.sectionName ?? ""} • ${route?.code ?? "Route"} • ${alloc.serviceMode} • From ${alloc.effectiveFrom}`}
                    </AppText>
                  </View>
                  <TransportStatusBadge label={alloc.status} status={alloc.status} isDark={isDark} />
                </View>

                {alloc.earlyDepartureReleasedAt ? (
                  <TransportStatusBadge label={t("Early Departure Released")} tone="orange" isDark={isDark} />
                ) : null}

                {canAssign ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {alloc.status === "ACTIVE" ? (
                      <AppButton
                        compact
                        variant="outline"
                        label="Suspend"
                        icon={<PauseCircle size={14} color={colors.warningText} />}
                        onPress={() => void runAction(alloc.id, "SUSPEND")}
                      />
                    ) : null}
                    {alloc.status === "SUSPENDED" ? (
                      <AppButton
                        compact
                        variant="primary"
                        label="Resume"
                        icon={<PlayCircle size={14} color="#FFFFFF" />}
                        onPress={() => void runAction(alloc.id, "RESUME")}
                      />
                    ) : null}
                    {alloc.status !== "CANCELLED" ? (
                      <AppButton compact variant="danger" label={t("Cancel Allocation")} onPress={() => void runAction(alloc.id, "CANCEL")} />
                    ) : null}
                  </View>
                ) : null}
              </SurfaceGroup>
            );
          })
        )}
      </ScrollView>

      <BottomSheet visible={open} title={t("Allocate Student")} onClose={() => setOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <SurfaceGroup style={{ padding: spacing.md, gap: 4 }}>
            <AppText variant="bodyMedium" color={occupancy.availableSeats > 0 ? colors.success : colors.error}>
              Route Seat Availability: {occupancy.availableSeats} free ({occupancy.allocatedSeats}/{occupancy.totalSeats})
            </AppText>
          </SurfaceGroup>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(query.data?.routes ?? []).map((r) => (
              <FilterChip key={r.id} label={`${r.code} • ${r.name}`} selected={selectedRoute?.id === r.id} onPress={() => setRouteId(r.id)} />
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {(["BOTH", "PICKUP", "DROP"] as const).map((mode) => (
              <FilterChip key={mode} label={mode} selected={serviceMode === mode} onPress={() => setServiceMode(mode)} />
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(eligibleQuery.data?.students ?? []).slice(0, 12).map((s) => (
              <FilterChip key={s.id} label={`${s.preferredDisplayName} (${s.admissionNumber})`} selected={studentId === s.id} onPress={() => setStudentId(s.id)} />
            ))}
          </View>
          {selectedRoute && selectedRoute.stops.length > 0 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {selectedRoute.stops.map((st) => (
                <FilterChip
                  key={st.id}
                  label={st.stop?.name ?? `Stop ${st.stopOrder}`}
                  selected={(pickupStopId || dropStopId) === st.id}
                  onPress={() => {
                    setPickupStopId(st.id);
                    setDropStopId(st.id);
                  }}
                />
              ))}
            </View>
          ) : null}
          <AppInput label="Approved Guardian Pickup Instructions" value={pickupInstructions} onChangeText={setPickupInstructions} />
          <AppButton variant="primary" loading={saving} disabled={!studentId || occupancy.availableSeats <= 0} label={t("Allocate Student")} onPress={() => void handleAssign()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
