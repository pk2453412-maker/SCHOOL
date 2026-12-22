import React, { useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useMutation,
  useQuery,
  useQueryClient } from "@tanstack/react-query";
import { AlertTriangle,
  CalendarClock,
  ClipboardCheck,
  Plus,
  ShieldCheck } from "lucide-react-native";
import { createIdempotencyKey,
  MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi,
  toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  FilterChip,
  ScreenHeader,
  SegmentedControl,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  AppInput,
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  completeTripWithReconciliationApi,
  createExtendedTripApi,
  fetchPreTripChecklistApi,
  fetchTripReconciliationApi,
  hasTransportPermission,
  invalidateTransportManager,
  recordExtendedPassengerApi,
  reportTripDelayApi,
  submitPreTripChecklistApi,
  uploadTransportAsset,
  type TransportManagerDashboardPayload,
  type TransportTripRow,
} from "@/features/transport-manager/transport-api";
import { TransportChecklistSheet, type ChecklistDraftItem } from "@/features/transport-manager/TransportChecklistSheet";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportOfflineBanner } from "@/features/transport-manager/TransportOfflineBanner";
import { TransportReconciliationSheet, type ReconciliationPassengerRow } from "@/features/transport-manager/TransportReconciliationSheet";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";

export default function TransportTripsScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const offlineStore = useOfflineQueueStore();

  const [tabFilter, setTabFilter] = useState("ALL");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [routeId, setRouteId] = useState("");
  const [tripCategory, setTripCategory] = useState("MORNING_PICKUP");
  const [direction, setDirection] = useState<"PICKUP" | "DROP">("PICKUP");
  const [tripDate, setTripDate] = useState(new Date().toISOString().slice(0, 10));
  const [departTime, setDepartTime] = useState("07:30");
  const [instructions, setInstructions] = useState("");

  const [checklistTrip, setChecklistTrip] = useState<TransportTripRow | null>(null);
  const [existingChecklistItems, setExistingChecklistItems] = useState<ChecklistDraftItem[] | null>(null);
  const [existingChecklistStatus, setExistingChecklistStatus] = useState<string | null>(null);

  const [delayTrip, setDelayTrip] = useState<TransportTripRow | null>(null);
  const [delayMinutes, setDelayMinutes] = useState("15");
  const [delayReason, setDelayReason] = useState("TRAFFIC");
  const [delayNote, setDelayNote] = useState("");

  const [reconTrip, setReconTrip] = useState<TransportTripRow | null>(null);
  const [reconData, setReconData] = useState<{
    checklistCleared: boolean;
    expectedPassengers: ReconciliationPassengerRow[];
    events: Array<{ studentId: string; eventType: string; occurredAt: string; reason?: string | null }>;
  } | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () =>
      mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const data = query.data;
  const canManageTrips = hasTransportPermission(bootstrap, "transport.manage_trips");
  const canRecordAtt = hasTransportPermission(bootstrap, "transport.record_attendance", "transport.manage_trips");

  const filteredTrips = useMemo(() => {
    const list = data?.trips ?? [];
    if (tabFilter === "PICKUP") return list.filter((tr) => tr.direction === "PICKUP");
    if (tabFilter === "DROP") return list.filter((tr) => tr.direction === "DROP");
    if (tabFilter === "ACTIVE") return list.filter((tr) => ["IN_PROGRESS", "DELAYED", "TEMPORARILY_STOPPED", "ASSISTANCE_REQUIRED"].includes(tr.status));
    if (tabFilter === "SCHEDULED") return list.filter((tr) => ["DRAFT", "SCHEDULED", "AWAITING_READINESS", "READY"].includes(tr.status));
    if (tabFilter === "COMPLETED") return list.filter((tr) => tr.status === "COMPLETED" || tr.status === "CANCELLED");
    return list;
  }, [data?.trips, tabFilter]);

  const scheduleMutation = useMutation({
    mutationFn: () =>
      createExtendedTripApi({
        routeId: routeId || data?.routes[0]?.id,
        tripCategory,
        direction,
        tripDate,
        scheduledDepartAt: `${tripDate}T${departTime}:00.000Z`,
        instructions: instructions.trim() || null,
      }),
    onSuccess: () => {
      invalidateTransportManager(queryClient);
      setScheduleOpen(false);
      setInstructions("");
      setActionError(null);
    },
    onError: (err) => setActionError(toConciseErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ tripId, status }: { tripId: string; status: string }) =>
      mobileApi.patch(MOBILE_ENDPOINTS.transportTripStatus(tripId), { status }),
    onSuccess: () => {
      invalidateTransportManager(queryClient);
      setActionError(null);
    },
    onError: (err) => setActionError(toConciseErrorMessage(err)),
  });

  const openChecklist = async (trip: TransportTripRow) => {
    setActionError(null);
    setChecklistTrip(trip);
    try {
      const res = (await fetchPreTripChecklistApi(trip.id)) as {
        checklist: { itemsJson?: ChecklistDraftItem[]; status?: string } | null;
      };
      setExistingChecklistItems(res.checklist?.itemsJson ?? null);
      setExistingChecklistStatus(res.checklist?.status ?? null);
    } catch {
      setExistingChecklistItems(null);
      setExistingChecklistStatus(null);
    }
  };

  const openReconciliation = async (trip: TransportTripRow) => {
    setActionError(null);
    setReconTrip(trip);
    try {
      const res = (await fetchTripReconciliationApi(trip.id)) as {
        checklistCleared: boolean;
        expectedPassengers: ReconciliationPassengerRow[];
        events: Array<{ studentId: string; eventType: string; occurredAt: string; reason?: string | null }>;
      };
      setReconData(res);
    } catch (err) {
      setActionError(toConciseErrorMessage(err));
    }
  };

  const queuedDrafts = offlineStore.operations.filter(
    (op) => op.operationType === "TRANSPORT_PRETRIP_DRAFT" && op.status !== "SYNCED",
  ).length;

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Trips")}
        subtitle={`${filteredTrips.length} trip(s)`}
        rightAction={
          canManageTrips ? (
            <AppButton
              compact
              variant="primary"
              label={t("Schedule Trip")}
              icon={<Plus size={14} color="#FFFFFF" />}
              onPress={() => {
                setRouteId((prev) => prev || data?.routes[0]?.id || "");
                setScheduleOpen(true);
              }}
            />
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 }}
        refreshControl={
          <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />
        }
      >
        <TransportOfflineBanner
          isOffline={query.isError}
          lastSyncedAt={offlineStore.lastSuccessfulSyncAt}
          queuedDraftCount={queuedDrafts}
          onSyncNow={() => void query.refetch()}
        />

        <SegmentedControl
          value={tabFilter}
          onChange={setTabFilter}
          options={[
            { label: t("All"), value: "ALL" },
            { label: t("Morning Pickup"), value: "PICKUP" },
            { label: t("Afternoon Drop"), value: "DROP" },
            { label: "Active", value: "ACTIVE" },
            { label: "Done", value: "COMPLETED" },
          ]}
        />

        {actionError ? <ErrorBanner message={actionError} onRetry={() => setActionError(null)} /> : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          <View style={{ gap: spacing.md }}>
            {filteredTrips.map((trip) => {
              const route = data?.routes.find((r) => r.id === trip.routeId);
              const vehicle = data?.vehicles.find((v) => v.id === trip.vehicleId);
              const driver = data?.crew.find((c) => c.id === trip.driverEmployeeId);
              return (
                <SurfaceGroup key={trip.id} style={{ padding: spacing.md, gap: 10 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodyMedium" color={colors.textPrimary}>
                        {route ? `${route.code} • ${route.name}` : "Route Trip"} ({trip.direction})
                      </AppText>
                      <AppText variant="micro" tone="secondary">
                        {[
                          vehicle?.vehicleNo ?? "No Vehicle",
                          driver?.displayName ?? "No Driver",
                          trip.tripDate,
                          new Date(trip.scheduledDepartAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                        ].join(" • ")}
                      </AppText>
                    </View>
                    <TransportStatusBadge label={t(trip.status)} status={trip.status} isDark={isDark} />
                  </View>

                  <AppText variant="micro" tone="secondary">
                    Passenger Attendance Logged: {trip.passengerEvents.length} events
                  </AppText>

                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    <AppButton
                      compact
                      variant="outline"
                      label={t("Pre-Trip Checklist")}
                      icon={<ClipboardCheck size={14} color={colors.accent} />}
                      onPress={() => void openChecklist(trip)}
                    />
                    {canRecordAtt ? (
                      <AppButton
                        compact
                        variant="secondary"
                        label={t("Trip Reconciliation")}
                        icon={<ShieldCheck size={14} color={colors.textPrimary} />}
                        onPress={() => void openReconciliation(trip)}
                      />
                    ) : null}
                    {canManageTrips && (trip.status === "SCHEDULED" || trip.status === "READY") ? (
                      <AppButton
                        compact
                        variant="primary"
                        label={t("Start Trip")}
                        onPress={() => statusMutation.mutate({ tripId: trip.id, status: "IN_PROGRESS" })}
                      />
                    ) : null}
                    {canManageTrips && trip.status === "IN_PROGRESS" ? (
                      <AppButton
                        compact
                        variant="outline"
                        label={t("Mark Delayed")}
                        icon={<AlertTriangle size={14} color={colors.warningText} />}
                        onPress={() => setDelayTrip(trip)}
                      />
                    ) : null}
                  </View>
                </SurfaceGroup>
              );
            })}
            {filteredTrips.length === 0 ? (
              <SurfaceGroup style={{ padding: spacing.lg }}>
                <AppText variant="meta" tone="secondary">
                  No trips match the selected filter. Tap Schedule Trip to assign a vehicle & crew.
                </AppText>
              </SurfaceGroup>
            ) : null}
          </View>
        )}
      </ScrollView>

      {/* Schedule Trip Sheet */}
      <BottomSheet visible={scheduleOpen} title={t("Schedule Trip")} onClose={() => setScheduleOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(["MORNING_PICKUP", "AFTERNOON_DROP", "EVENING_CLASS", "EXAMINATION", "SCHOOL_EVENT", "EDUCATIONAL_TRIP"] as const).map((cat) => (
              <FilterChip
                key={cat}
                label={cat.replace(/_/g, " ")}
                selected={tripCategory === cat}
                onPress={() => {
                  setTripCategory(cat);
                  setDirection(cat === "AFTERNOON_DROP" ? "DROP" : "PICKUP");
                }}
              />
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(data?.routes ?? []).map((r) => (
              <FilterChip
                key={r.id}
                label={`${r.code} • ${r.name}`}
                selected={routeId === r.id}
                onPress={() => setRouteId(r.id)}
              />
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <FilterChip label="PICKUP" selected={direction === "PICKUP"} onPress={() => setDirection("PICKUP")} />
            <FilterChip label="DROP" selected={direction === "DROP"} onPress={() => setDirection("DROP")} />
          </View>
          <AppInput label="Trip Date (YYYY-MM-DD)" value={tripDate} onChangeText={setTripDate} />
          <AppInput label="Departure Time (HH:MM UTC)" value={departTime} onChangeText={setDepartTime} />
          <AppInput label="Special Instructions" value={instructions} onChangeText={setInstructions} placeholder="Optional safety / escort instructions" />
          <AppButton
            variant="primary"
            loading={scheduleMutation.isPending}
            label={t("Schedule Trip")}
            icon={<CalendarClock size={14} color="#FFFFFF" />}
            onPress={() => scheduleMutation.mutate()}
          />
        </View>
      </BottomSheet>

      {/* Report Delay & Parent Notification Sheet */}
      <BottomSheet visible={Boolean(delayTrip)} title="Report Delay & Notify Parents" onClose={() => setDelayTrip(null)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(["TRAFFIC", "WEATHER", "ROAD_CLOSURE", "VEHICLE_ISSUE", "DRIVER_AVAILABILITY", "OTHER"] as const).map((r) => (
              <FilterChip key={r} label={r} selected={delayReason === r} onPress={() => setDelayReason(r)} />
            ))}
          </View>
          <AppInput label="Delay Duration (minutes)" value={delayMinutes} onChangeText={setDelayMinutes} keyboardType="numeric" />
          <AppInput label="Additional Note" value={delayNote} onChangeText={setDelayNote} placeholder="Optional route update note" />
          <AppButton
            variant="primary"
            label={t("Notify Parents")}
            onPress={async () => {
              if (!delayTrip) return;
              try {
                await reportTripDelayApi(delayTrip.id, {
                  delayMinutes: Number(delayMinutes) || 15,
                  reason: delayReason,
                  note: delayNote.trim() || null,
                  notifyParents: true,
                });
                invalidateTransportManager(queryClient);
                setDelayTrip(null);
                setDelayNote("");
              } catch (err) {
                setActionError(toConciseErrorMessage(err));
              }
            }}
          />
        </View>
      </BottomSheet>

      {/* Pre-Trip Checklist Sheet */}
      {checklistTrip ? (
        <TransportChecklistSheet
          visible={Boolean(checklistTrip)}
          tripLabel={`${checklistTrip.direction} • ${checklistTrip.tripDate}`}
          vehicleLabel={data?.vehicles.find((v) => v.id === checklistTrip.vehicleId)?.vehicleNo ?? "Bus"}
          existingItems={existingChecklistItems}
          existingStatus={existingChecklistStatus}
          isOffline={query.isError}
          onClose={() => setChecklistTrip(null)}
          uploadFileHandler={(input) => uploadTransportAsset(input)}
          onSubmit={async (payload) => {
            if (query.isError && bootstrap && payload.mode !== "CLEAR") {
              offlineStore.upsertDraftOperation({
                userId: bootstrap.user.id,
                schoolId: bootstrap.school.id,
                operationType: "TRANSPORT_PRETRIP_DRAFT",
                resourceId: checklistTrip.id,
                expectedVersion: 0,
                readyToSync: payload.mode === "SUBMIT" || payload.mode === "FLAG_ISSUE",
                payload: {
                  tripId: checklistTrip.id,
                  mode: payload.mode,
                  clearanceRemarks: payload.clearanceRemarks,
                  items: payload.items,
                },
              });
              return;
            }
            await submitPreTripChecklistApi(checklistTrip.id, payload);
            invalidateTransportManager(queryClient);
          }}
        />
      ) : null}

      {/* Student Safety, Afternoon Drop Handover & Reconciliation Sheet */}
      {reconTrip && reconData ? (
        <TransportReconciliationSheet
          visible={Boolean(reconTrip)}
          tripId={reconTrip.id}
          direction={reconTrip.direction}
          tripLabel={`${reconTrip.direction} • ${reconTrip.tripDate}`}
          checklistCleared={reconData.checklistCleared}
          passengers={reconData.expectedPassengers}
          events={reconData.events}
          onClose={() => {
            setReconTrip(null);
            setReconData(null);
          }}
          onRecordPassengerAction={async (ev) => {
            await recordExtendedPassengerApi(ev.tripId, {
              ...ev,
              sourceMethod: "MANUAL",
              idempotencyKey: createIdempotencyKey("trn-pax"),
            });
            const refreshed = (await fetchTripReconciliationApi(ev.tripId)) as typeof reconData;
            setReconData(refreshed);
            invalidateTransportManager(queryClient);
          }}
          onCloseTripReconciled={async (tripId, remarks) => {
            await completeTripWithReconciliationApi(tripId, { finalClearanceConfirmed: true, remarks });
            invalidateTransportManager(queryClient);
          }}
        />
      ) : null}
    </AppScreen>
  );
}
