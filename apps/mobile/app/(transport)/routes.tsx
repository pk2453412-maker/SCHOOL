import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, MapPin, Plus, Route, Trash2 } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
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
  computeSeatOccupancy,
  hasTransportPermission,
  invalidateTransportManager,
  isVehicleSchedulable,
  type TransportManagerDashboardPayload,
  type TransportRouteRow,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

interface DraftStop {
  key: string;
  code: string;
  name: string;
  pickupTime: string;
  dropTime: string;
  latitude: string;
  longitude: string;
}

export default function TransportRoutesScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const queryClient = useQueryClient();

  const canManageRoutes = hasTransportPermission(bootstrap, "transport.manage_routes");

  const dashboardQ = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<TransportManagerDashboardPayload>(
        MOBILE_ENDPOINTS.dashboard("transport-manager"),
        { signal },
      ),
  });

  const data = dashboardQ.data;
  const routes = useMemo(() => data?.routes ?? [], [data]);
  const vehicles = useMemo(() => data?.vehicles ?? [], [data]);
  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);

  const [showAllVersions, setShowAllVersions] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState<TransportRouteRow | null>(null);
  const [showCreateSheet, setShowCreateSheet] = useState(false);
  const [swapRoute, setSwapRoute] = useState<TransportRouteRow | null>(null);
  const [swapVehicleId, setSwapVehicleId] = useState("");
  const [swapReason, setSwapReason] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  // Create Route Version form
  const [routeCode, setRouteCode] = useState("");
  const [routeName, setRouteName] = useState("");
  const [routeVehicleId, setRouteVehicleId] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState(data?.todayIso ?? new Date().toISOString().slice(0, 10));
  const [draftStops, setDraftStops] = useState<DraftStop[]>([
    { key: "s1", code: "ST-01", name: "Main Gate Pickup", pickupTime: "07:15", dropTime: "14:40", latitude: "", longitude: "" },
    { key: "s2", code: "ST-02", name: "School Campus", pickupTime: "08:00", dropTime: "14:00", latitude: "", longitude: "" },
  ]);

  const visibleRoutes = useMemo(
    () => (showAllVersions ? routes : routes.filter((r) => r.isActive)),
    [routes, showAllVersions],
  );

  const schedulableVehicles = vehicles.filter((v) => isVehicleSchedulable(v.status));

  const moveStop = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= draftStops.length) return;
    const copy = [...draftStops];
    const [item] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, item);
    setDraftStops(copy);
  };

  const updateStopField = (key: string, field: keyof DraftStop, val: string) => {
    setDraftStops((prev) => prev.map((s) => (s.key === key ? { ...s, [field]: val } : s)));
  };

  const createRouteM = useMutation({
    mutationFn: () => {
      if (draftStops.length < 2) throw new Error("At least 2 ordered stops are required.");
      return mobileApi.post(MOBILE_ENDPOINTS.transportRoutes, {
        vehicleId: routeVehicleId,
        code: routeCode.trim(),
        name: routeName.trim(),
        serviceDays: [1, 2, 3, 4, 5, 6],
        effectiveFrom: effectiveFrom.trim(),
        stops: draftStops.map((s, idx) => ({
          code: s.code.trim(),
          name: s.name.trim(),
          stopOrder: idx + 1,
          ...(s.pickupTime.trim() ? { pickupTime: s.pickupTime.trim() } : {}),
          ...(s.dropTime.trim() ? { dropTime: s.dropTime.trim() } : {}),
          ...(s.latitude.trim() ? { latitude: Number.parseFloat(s.latitude) } : {}),
          ...(s.longitude.trim() ? { longitude: Number.parseFloat(s.longitude) } : {}),
        })),
      });
    },
    onSuccess: () => {
      setShowCreateSheet(false);
      setRouteCode("");
      setRouteName("");
      setToast({ text: "Route version created and prior versions preserved.", tone: "success" });
      invalidateTransportManager(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const replaceVehicleM = useMutation({
    mutationFn: () => {
      if (!swapRoute) throw new Error("No route selected.");
      const targetVeh = vehicleMap.get(swapVehicleId);
      if (targetVeh && targetVeh.passengerCapacity < swapRoute.activeStudentCount) {
        throw new Error(
          `Replacement vehicle (${targetVeh.passengerCapacity} seats) is smaller than ${swapRoute.activeStudentCount} allocated students.`,
        );
      }
      return mobileApi.patch(MOBILE_ENDPOINTS.transportRouteReplaceVehicle(swapRoute.id), {
        vehicleId: swapVehicleId,
        reason: swapReason.trim(),
      });
    },
    onSuccess: () => {
      setSwapRoute(null);
      setSwapVehicleId("");
      setSwapReason("");
      setToast({ text: "Route vehicle replaced cleanly.", tone: "success" });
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
          title={t("Routes")}
          showBack
          subtitle={`${visibleRoutes.length} route record(s)`}
          rightAction={
            canManageRoutes ? (
              <AppButton
                label={t("Create Route Version")}
                compact
                icon={<Plus size={14} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => setShowCreateSheet(true)}
              />
            ) : undefined
          }
        />
      }
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <View style={{ flexDirection: "row", gap: spacing.xs }}>
        <FilterChip label="Active Versions" selected={!showAllVersions} onPress={() => setShowAllVersions(false)} />
        <FilterChip label="All Historical Versions" selected={showAllVersions} onPress={() => setShowAllVersions(true)} />
      </View>

      {dashboardQ.isLoading && !data ? (
        <ListSkeleton rows={4} />
      ) : dashboardQ.isError ? (
        <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
      ) : visibleRoutes.length === 0 ? (
        <EmptyState title="No routes configured" />
      ) : (
        <SurfaceGroup>
          {visibleRoutes.map((r, idx) => {
            const veh = vehicleMap.get(r.vehicleId);
            const occ = computeSeatOccupancy(veh?.passengerCapacity ?? 0, r.activeStudentCount);
            return (
              <ListRow
                key={r.id}
                title={`${r.code} (v${r.version}) • ${r.name}`}
                subtitle={`${veh?.vehicleNo ?? "No Vehicle"} • ${r.stops.length} stops • ${occ.allocatedSeats}/${occ.totalSeats} seats`}
                leading={<Route size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  <StatusIndicator
                    label={r.isActive ? "ACTIVE" : "ARCHIVED"}
                    tone={r.isActive ? "success" : "neutral"}
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < visibleRoutes.length - 1}
                onPress={() => setSelectedRoute(r)}
              />
            );
          })}
        </SurfaceGroup>
      )}

      {/* Route Detail Sheet */}
      <BottomSheet
        visible={Boolean(selectedRoute) && !swapRoute}
        title={selectedRoute ? `${selectedRoute.code} v${selectedRoute.version} • ${selectedRoute.name}` : ""}
        onClose={() => setSelectedRoute(null)}
      >
        {selectedRoute ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="bodyMedium">
              Vehicle: {vehicleMap.get(selectedRoute.vehicleId)?.vehicleNo ?? selectedRoute.vehicleId} • Effective {selectedRoute.effectiveFrom}
            </AppText>
            <AppText variant="micro" tone="secondary">
              Allocated Students: {selectedRoute.activeStudentCount} • Service Days: {selectedRoute.serviceDays.join(", ")}
            </AppText>

            {canManageRoutes && selectedRoute.isActive ? (
              <AppButton
                label={t("Replace Vehicle")}
                variant="outline"
                onPress={() => {
                  const current = selectedRoute;
                  setSelectedRoute(null);
                  setSwapRoute(current);
                }}
              />
            ) : null}

            <SectionHeader title="Ordered Stops" />
            {selectedRoute.stops.map((st) => (
              <View key={st.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                <MapPin size={14} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="micro" style={{ flex: 1 }}>
                  {st.stopOrder}. {st.stop?.name ?? st.stopId}
                </AppText>
                <AppText variant="micro" tone="secondary">
                  {st.pickupTime ?? "—"} / {st.dropTime ?? "—"}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
      </BottomSheet>

      {/* Replace Route Vehicle Sheet */}
      <BottomSheet
        visible={Boolean(swapRoute)}
        title={swapRoute ? `${t("Replace Vehicle")} • ${swapRoute.code}` : ""}
        onClose={() => setSwapRoute(null)}
      >
        {swapRoute ? (
          <View style={{ gap: spacing.sm }}>
            <AppText variant="micro" tone="secondary">
              Required minimum seat capacity: {swapRoute.activeStudentCount} active student allocations
            </AppText>
            <SelectInput
              label="Replacement Vehicle"
              value={swapVehicleId}
              options={schedulableVehicles.map((v) => ({
                label: `${v.vehicleNo} • ${v.passengerCapacity} seats (${v.status})`,
                value: v.id,
              }))}
              onSelect={setSwapVehicleId}
            />
            <TextInputField
              label="Replacement Reason"
              value={swapReason}
              onChangeText={setSwapReason}
              placeholder="Routine maintenance / breakdown swap"
            />
            <PrimaryButton
              label={t("Replace Vehicle")}
              loading={replaceVehicleM.isPending}
              disabled={!swapVehicleId || swapReason.trim().length < 3}
              onPress={() => replaceVehicleM.mutate()}
            />
          </View>
        ) : null}
      </BottomSheet>

      {/* Create Route Version Sheet */}
      <BottomSheet
        visible={showCreateSheet}
        title={t("Create Route Version")}
        onClose={() => setShowCreateSheet(false)}
      >
        <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={{ gap: spacing.sm }}>
          <SelectInput
            label="Assigned Vehicle"
            value={routeVehicleId}
            options={schedulableVehicles.map((v) => ({
              label: `${v.vehicleNo} (${v.passengerCapacity} seats)`,
              value: v.id,
            }))}
            onSelect={setRouteVehicleId}
          />
          <TextInputField label="Route Code (same code creates next version)" value={routeCode} onChangeText={setRouteCode} placeholder="R-NORTH-01" />
          <TextInputField label="Route Name" value={routeName} onChangeText={setRouteName} placeholder="North Campus Express" />
          <TextInputField label="Effective From (YYYY-MM-DD)" value={effectiveFrom} onChangeText={setEffectiveFrom} />

          <SectionHeader title={`Stops (${draftStops.length})`} />
          {draftStops.map((s, idx) => (
            <View key={s.key} style={{ gap: spacing.xs, padding: spacing.xs, borderWidth: 1, borderColor: colors.border, borderRadius: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <AppText variant="bodyMedium">Stop #{idx + 1}</AppText>
                <View style={{ flexDirection: "row", gap: spacing.xs }}>
                  <AppButton label="" compact variant="outline" icon={<ArrowUp size={13} color={colors.textPrimary} />} onPress={() => moveStop(idx, -1)} />
                  <AppButton label="" compact variant="outline" icon={<ArrowDown size={13} color={colors.textPrimary} />} onPress={() => moveStop(idx, 1)} />
                  {draftStops.length > 2 ? (
                    <AppButton
                      label=""
                      compact
                      variant="outline"
                      icon={<Trash2 size={13} color={colors.error} />}
                      onPress={() => setDraftStops((prev) => prev.filter((x) => x.key !== s.key))}
                    />
                  ) : null}
                </View>
              </View>
              <TextInputField label="Code" value={s.code} onChangeText={(v) => updateStopField(s.key, "code", v)} />
              <TextInputField label="Name" value={s.name} onChangeText={(v) => updateStopField(s.key, "name", v)} />
              <TextInputField label="Pickup HH:MM" value={s.pickupTime} onChangeText={(v) => updateStopField(s.key, "pickupTime", v)} />
              <TextInputField label="Drop HH:MM" value={s.dropTime} onChangeText={(v) => updateStopField(s.key, "dropTime", v)} />
            </View>
          ))}
          <AppButton
            label="Add Stop"
            variant="outline"
            onPress={() =>
              setDraftStops((prev) => [
                ...prev,
                {
                  key: `s${Date.now()}`,
                  code: `ST-0${prev.length + 1}`,
                  name: "",
                  pickupTime: "07:45",
                  dropTime: "14:25",
                  latitude: "",
                  longitude: "",
                },
              ])
            }
          />
          <PrimaryButton
            label={t("Create Route Version")}
            loading={createRouteM.isPending}
            disabled={!routeVehicleId || !routeCode.trim() || !routeName.trim()}
            onPress={() => createRouteM.mutate()}
          />
        </ScrollView>
      </BottomSheet>
    </AppScreen>
  );
}
