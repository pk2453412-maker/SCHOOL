import React, { useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { ArrowDown,
  ArrowUp,
  Bus,
  Copy,
  MapPin,
  Plus,
  Route as RouteIcon } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi,
  toConciseErrorMessage } from "@/api/session-client";
import { validateRouteStopTimetable } from "@arclivo/operations/transport";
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
  createSubstitutionApi,
  hasTransportPermission,
  invalidateTransportManager,
  reorderRouteStopsApi,
  type TransportManagerDashboardPayload,
  type TransportRouteRow,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportRoutesScreen() {
  const router = useRouter();
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [routeType, setRouteType] = useState("BOTH");
  const [startLocation, setStartLocation] = useState("");
  const [destinationLocation, setDestinationLocation] = useState("School Campus");
  const [vehicleId, setVehicleId] = useState("");
  const [duplicateFromId, setDuplicateFromId] = useState("");

  const [editingRoute, setEditingRoute] = useState<TransportRouteRow | null>(null);
  const [editStops, setEditStops] = useState<
    Array<{ stopId: string; stopName: string; stopOrder: number; pickupTime: string; dropTime: string }>
  >([]);
  const [diversionNote, setDiversionNote] = useState("");

  const [replaceRoute, setReplaceRoute] = useState<TransportRouteRow | null>(null);
  const [replacementVehicleId, setReplacementVehicleId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const canManage = hasTransportPermission(bootstrap, "transport.manage_routes");

  const routes = useMemo(() => {
    const list = query.data?.routes ?? [];
    const q = search.trim().toLowerCase();
    return q ? list.filter((r) => r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)) : list;
  }, [query.data?.routes, search]);

  const handleCreateRoute = async () => {
    setSaving(true);
    setError(null);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.transportRoutes, {
        code: code.trim(),
        name: name.trim(),
        routeType,
        startLocation: startLocation.trim() || null,
        destinationLocation: destinationLocation.trim() || null,
        vehicleId: vehicleId || query.data?.vehicles[0]?.id,
        duplicateFromRouteId: duplicateFromId || null,
        serviceDays: [1, 2, 3, 4, 5, 6],
        effectiveFrom: new Date().toISOString().slice(0, 10),
        publishStatus: "PUBLISHED",
      });
      invalidateTransportManager(queryClient);
      setCreateOpen(false);
      setCode("");
      setName("");
      setDuplicateFromId("");
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openStopReorder = (r: TransportRouteRow) => {
    setEditingRoute(r);
    setEditStops(
      [...r.stops]
        .sort((a, b) => a.stopOrder - b.stopOrder)
        .map((st, idx) => ({
          stopId: st.stopId,
          stopName: st.stop?.name ?? st.stop?.code ?? `Stop ${idx + 1}`,
          stopOrder: idx + 1,
          pickupTime: st.pickupTime ?? "07:15",
          dropTime: st.dropTime ?? "14:15",
        })),
    );
    setDiversionNote("");
  };

  const moveStop = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= editStops.length) return;
    const copy = [...editStops];
    const [removed] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, removed!);
    setEditStops(copy.map((item, idx) => ({ ...item, stopOrder: idx + 1 })));
  };

  const saveStopOrder = async () => {
    if (!editingRoute) return;
    const valid = validateRouteStopTimetable(editStops);
    if (!valid.valid) {
      setError(valid.errors[0]!);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await reorderRouteStopsApi(editingRoute.id, {
        stops: editStops.map((s) => ({
          stopId: s.stopId,
          stopOrder: s.stopOrder,
          pickupTime: s.pickupTime,
          dropTime: s.dropTime,
        })),
        publish: true,
        diversionNote: diversionNote.trim() || null,
      });
      invalidateTransportManager(queryClient);
      setEditingRoute(null);
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Routes")}
        subtitle={`${routes.length} routes`}
        rightAction={
          canManage ? (
            <AppButton
              compact
              variant="primary"
              label={t("Create Route")}
              icon={<Plus size={14} color="#FFFFFF" />}
              onPress={() => {
                setVehicleId((p) => p || query.data?.vehicles[0]?.id || "");
                setCreateOpen(true);
              }}
            />
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search route code or name" />

        <AppButton
          compact
          variant="outline"
          label={t("Bus Stops")}
          icon={<MapPin size={14} color={colors.accent} />}
          onPress={() => router.push("/(transport)/stops")}
        />

        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          routes.map((r) => {
            const v = query.data?.vehicles.find((veh) => veh.id === r.vehicleId);
            const cap = v?.passengerCapacity ?? 0;
            return (
              <SurfaceGroup key={r.id} style={{ padding: spacing.md, gap: 8 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <RouteIcon size={15} color={colors.accent} />
                      <AppText variant="bodyMedium" color={colors.textPrimary}>
                        {r.code} • {r.name} (v{r.version})
                      </AppText>
                    </View>
                    <AppText variant="micro" tone="secondary">
                      {`Vehicle: ${v?.vehicleNo ?? "Unassigned"} • ${r.activeStudentCount}/${cap} students • ${r.stops.length} stops`}
                    </AppText>
                  </View>
                  <TransportStatusBadge label={r.isActive ? "ACTIVE" : "INACTIVE"} status={r.isActive ? "ACTIVE" : "INACTIVE"} isDark={isDark} />
                </View>

                <View style={{ gap: 4, paddingLeft: 8 }}>
                  {r.stops.slice(0, 4).map((st) => (
                    <AppText key={st.id} variant="micro" tone="secondary">
                      {st.stopOrder}. {st.stop?.name ?? st.stopId.slice(0, 6)} ({st.pickupTime ?? "—"} / {st.dropTime ?? "—"})
                    </AppText>
                  ))}
                </View>

                {canManage ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    <AppButton compact variant="outline" label="Reorder / Divert" onPress={() => openStopReorder(r)} />
                    <AppButton
                      compact
                      variant="secondary"
                      label={t("Replacement Vehicle")}
                      icon={<Bus size={14} color={colors.textPrimary} />}
                      onPress={() => {
                        setReplaceRoute(r);
                        setReplacementVehicleId("");
                      }}
                    />
                    <AppButton
                      compact
                      variant="outline"
                      label="Duplicate"
                      icon={<Copy size={14} color={colors.accent} />}
                      onPress={() => {
                        setDuplicateFromId(r.id);
                        setCode(`${r.code}-V2`);
                        setName(`${r.name} Copy`);
                        setCreateOpen(true);
                      }}
                    />
                  </View>
                ) : null}
              </SurfaceGroup>
            );
          })
        )}
      </ScrollView>

      {/* Create Route Sheet */}
      <BottomSheet visible={createOpen} title={t("Create Route")} onClose={() => setCreateOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(["MORNING_PICKUP", "AFTERNOON_DROP", "BOTH", "ADDITIONAL_CLASS", "SPECIAL_EVENT", "EXAMINATION"] as const).map((rt) => (
              <FilterChip key={rt} label={rt.replace(/_/g, " ")} selected={routeType === rt} onPress={() => setRouteType(rt)} />
            ))}
          </View>
          <AppInput label="Route Code" value={code} onChangeText={setCode} placeholder="R-NORTH-01" />
          <AppInput label="Route Name" value={name} onChangeText={setName} placeholder="North Sector Express" />
          <AppInput label="Starting Location" value={startLocation} onChangeText={setStartLocation} placeholder="Sector 14 Gate" />
          <AppInput label="Destination" value={destinationLocation} onChangeText={setDestinationLocation} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(query.data?.vehicles ?? []).map((v) => (
              <FilterChip key={v.id} label={`${v.vehicleNo} (${v.passengerCapacity})`} selected={vehicleId === v.id} onPress={() => setVehicleId(v.id)} />
            ))}
          </View>
          <AppButton variant="primary" loading={saving} label={t("Create Route")} onPress={() => void handleCreateRoute()} />
        </View>
      </BottomSheet>

      {/* Reorder Stops & Diversion Sheet */}
      <BottomSheet visible={Boolean(editingRoute)} title={`Stops & Diversion • ${editingRoute?.code ?? ""}`} onClose={() => setEditingRoute(null)}>
        <View style={{ gap: spacing.md }}>
          <AppText variant="micro" color={colors.warningText}>
            Active trips running today remain locked to their departure manifest.
          </AppText>
          {editStops.map((st, idx) => (
            <SurfaceGroup key={st.stopId} style={{ padding: spacing.md, gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <AppText variant="bodyMedium" color={colors.textPrimary}>
                  {st.stopOrder}. {st.stopName}
                </AppText>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <AppButton compact variant="outline" label="" icon={<ArrowUp size={14} color={colors.accent} />} onPress={() => moveStop(idx, -1)} />
                  <AppButton compact variant="outline" label="" icon={<ArrowDown size={14} color={colors.accent} />} onPress={() => moveStop(idx, 1)} />
                </View>
              </View>
            </SurfaceGroup>
          ))}
          <AppInput label="Temporary Diversion Note (Optional)" value={diversionNote} onChangeText={setDiversionNote} placeholder="Bridge detour until Friday" />
          <AppButton variant="primary" loading={saving} label="Publish Stop Sequence" onPress={() => void saveStopOrder()} />
        </View>
      </BottomSheet>

      {/* Replacement Vehicle Sheet */}
      <BottomSheet visible={Boolean(replaceRoute)} title={`Replace Vehicle • ${replaceRoute?.code ?? ""}`} onClose={() => setReplaceRoute(null)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(query.data?.vehicles ?? [])
              .filter((v) => v.id !== replaceRoute?.vehicleId && (v.status === "AVAILABLE" || v.status === "ASSIGNED"))
              .map((v) => (
                <FilterChip
                  key={v.id}
                  label={`${v.vehicleNo} (Cap ${v.passengerCapacity})`}
                  selected={replacementVehicleId === v.id}
                  onPress={() => setReplacementVehicleId(v.id)}
                />
              ))}
          </View>
          <AppButton
            variant="primary"
            disabled={!replacementVehicleId}
            label="Confirm Replacement Vehicle"
            onPress={async () => {
              if (!replaceRoute) return;
              try {
                await createSubstitutionApi({
                  changeType: "REPLACEMENT_VEHICLE",
                  reasonCode: "BREAKDOWN",
                  routeId: replaceRoute.id,
                  originalVehicleId: replaceRoute.vehicleId,
                  replacementVehicleId,
                  effectiveDate: new Date().toISOString().slice(0, 10),
                  remarks: "Assigned replacement vehicle from routes screen",
                });
                await mobileApi.patch(MOBILE_ENDPOINTS.transportRouteReplaceVehicle(replaceRoute.id), {
                  replacementVehicleId,
                  reason: "Operational replacement preserving passenger records",
                });
                invalidateTransportManager(queryClient);
                setReplaceRoute(null);
              } catch (err) {
                setError(toConciseErrorMessage(err));
              }
            }}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
