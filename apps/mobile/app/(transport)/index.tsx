import React, { useMemo } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Bell,
  Bus,
  CalendarClock,
  ClipboardPlus,
  FileBarChart2,
  Fuel,
  Globe,
  MapPin,
  Megaphone,
  Phone,
  Plus,
  Route as RouteIcon,
  ShieldAlert,
  UserPlus,
  Wrench,
  } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
  Avatar,
  IconButton,
  MetricTile,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  ActionListRow,
  ErrorBanner,
  SkeletonList,
  TimelineRow,
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  hasTransportPermission,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportOfflineBanner } from "@/features/transport-manager/TransportOfflineBanner";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { useOfflineQueueStore } from "@/stores/offline.store";

export default function TransportManagerHomeScreen() {
  const router = useRouter();
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t, language } = useTransportLocale();
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const queryClient = useQueryClient();

  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const offlineOps = useOfflineQueueStore((s) => s.operations);
  const lastSyncedAt = useOfflineQueueStore((s) => s.lastSuccessfulSyncAt);
  const isSyncing = useOfflineQueueStore((s) => s.isSyncing);

  const queuedTransportDrafts = offlineOps.filter(
    (op) =>
      (op.operationType === "TRANSPORT_PRETRIP_DRAFT" || op.operationType === "TRANSPORT_PASSENGER_BATCH") &&
      (op.status === "LOCAL_DRAFT" || op.status === "PENDING_SYNC"),
  );

  const query = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () =>
      mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
    staleTime: 25_000,
  });

  const data = query.data;
  const kpi = data?.kpiOverview;
  const alerts = data?.alertCategories;

  const canManageVehicles = hasTransportPermission(bootstrap, "transport.manage_vehicles");
  const canManageRoutes = hasTransportPermission(bootstrap, "transport.manage_routes");
  const canManageDrivers = hasTransportPermission(bootstrap, "transport.manage_drivers");
  const canAssign = hasTransportPermission(bootstrap, "transport.assign_students");
  const canTrips = hasTransportPermission(bootstrap, "transport.manage_trips");
  const canMaint = hasTransportPermission(bootstrap, "transport.manage_maintenance");
  const canFuel = hasTransportPermission(bootstrap, "transport.manage_fuel");
  const canExport = hasTransportPermission(bootstrap, "transport.view", "transport.export");

  const activeAlerts = useMemo(() => {
    const list: Array<{ id: string; title: string; count: number; route: string; tone: "RED" | "ORANGE" | "BLUE" }> = [];
    if (!alerts) return list;
    if (alerts.emergencyNotification > 0) list.push({ id: "emg", title: t("Emergency Notification"), count: alerts.emergencyNotification, route: "/(transport)/emergency", tone: "RED" });
    if (alerts.vehicleBreakdown > 0) list.push({ id: "brk", title: t("Vehicle Breakdown"), count: alerts.vehicleBreakdown, route: "/(transport)/vehicles", tone: "RED" });
    if (alerts.incompleteHandover > 0) list.push({ id: "hnd", title: t("Incomplete Handover"), count: alerts.incompleteHandover, route: "/(transport)/trips", tone: "RED" });
    if (alerts.delayedBus > 0) list.push({ id: "dly", title: t("Delayed Bus"), count: alerts.delayedBus, route: "/(transport)/trips", tone: "ORANGE" });
    if (alerts.gpsUnavailable > 0) list.push({ id: "gps", title: t("GPS Unavailable"), count: alerts.gpsUnavailable, route: "/(transport)/live-map", tone: "ORANGE" });
    if (alerts.driverUnavailable > 0) list.push({ id: "drv", title: t("Driver Unavailable"), count: alerts.driverUnavailable, route: "/(transport)/driver-attendance", tone: "ORANGE" });
    if (alerts.vehicleDocExpiry > 0) list.push({ id: "vdoc", title: t("Vehicle Doc Expiry"), count: alerts.vehicleDocExpiry, route: "/(transport)/vehicle-docs", tone: "ORANGE" });
    if (alerts.driverDocExpiry > 0) list.push({ id: "ddoc", title: t("Driver Doc Expiry"), count: alerts.driverDocExpiry, route: "/(transport)/drivers", tone: "ORANGE" });
    if (alerts.maintenanceOverdue > 0) list.push({ id: "mnt", title: t("Maintenance Overdue"), count: alerts.maintenanceOverdue, route: "/(transport)/maintenance", tone: "ORANGE" });
    if (alerts.capacityConflict > 0) list.push({ id: "cap", title: t("Capacity Conflict"), count: alerts.capacityConflict, route: "/(transport)/allocations", tone: "ORANGE" });
    if (alerts.unresolvedComplaint > 0) list.push({ id: "cmp", title: t("Unresolved Complaint"), count: alerts.unresolvedComplaint, route: "/(transport)/complaints-alerts", tone: "BLUE" });
    return list;
  }, [alerts, t]);

  const unreadAlertsCount = activeAlerts.reduce((acc, a) => acc + a.count, 0);

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Transport Command")}
        subtitle={`${bootstrap?.school.name ?? "Arclivo School"} • ${bootstrap?.branch?.currentBranch?.name ?? "Main Branch"}`}
        rightAction={
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <AppButton
              compact
              variant="outline"
              label={language === "hi" ? "EN" : "हिं"}
              icon={<Globe size={14} color={colors.accent} />}
              onPress={() => void setLanguage(language === "hi" ? "en" : "hi")}
            />
            <IconButton
              accessibilityLabel={t("Notifications")}
              icon={<Bell size={18} color={colors.textPrimary} />}
              badgeCount={unreadAlertsCount}
              onPress={() => router.push("/(transport)/notifications")}
            />
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 }}
        refreshControl={
          <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />
        }
      >
        {/* Manager & Session Banner */}
        <SurfaceGroup style={{ padding: spacing.md, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
              <Avatar
                name={bootstrap?.user.fullName ?? "Transport Manager"}
                uri={bootstrap?.school.logoUrl ?? null}
                size={42}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <AppText variant="bodyMedium" color={colors.textPrimary} numberOfLines={1}>
                  {bootstrap?.user.fullName ?? "Transport Manager"}
                </AppText>
                <AppText variant="micro" tone="secondary" numberOfLines={1}>
                  {[
                    bootstrap?.academicSession?.currentSession?.name ?? "Active Session",
                    data?.todayIso ?? new Date().toISOString().slice(0, 10),
                  ].join(" • ")}
                </AppText>
              </View>
            </View>
            <TransportStatusBadge
              label={data?.gps.configured ? t("LIVE") : t("NOT_CONFIGURED")}
              status={data?.gps.configured ? "LIVE" : "INACTIVE"}
              isDark={isDark}
            />
          </View>
        </SurfaceGroup>

        <TransportOfflineBanner
          isOffline={query.isError}
          lastSyncedAt={lastSyncedAt}
          queuedDraftCount={queuedTransportDrafts.length}
          hasStaleGps={(kpi?.gpsOfflineVehicles ?? 0) > 0}
          syncing={isSyncing}
          onSyncNow={() => {
            void query.refetch();
            void queryClient.invalidateQueries({ queryKey: ["transport-manager-dashboard"] });
          }}
        />

        {query.isLoading ? (
          <SkeletonList count={5} />
        ) : query.isError ? (
          <ErrorBanner
            message={query.error?.message ?? "Unable to load live transport operations dashboard."}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <>
            {/* Today's Transport Overview: All 20 Clickable KPI Tiles */}
            <SectionHeader title={t("Today's Transport Overview")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {[
                { label: t("Total Vehicles"), val: kpi?.totalVehicles ?? data?.counts.totalVehicles ?? 0, tone: "primary" as const, route: "/(transport)/vehicles" },
                { label: t("Active Vehicles"), val: kpi?.activeVehicles ?? data?.counts.activeVehicles ?? 0, tone: "success" as const, route: "/(transport)/vehicles" },
                { label: t("Available Vehicles"), val: kpi?.availableVehicles ?? data?.counts.availableVehicles ?? 0, tone: "success" as const, route: "/(transport)/vehicles" },
                { label: t("Vehicles Under Maintenance"), val: kpi?.vehiclesUnderMaintenance ?? data?.counts.maintenanceVehicles ?? 0, tone: "warning" as const, route: "/(transport)/maintenance" },
                { label: t("Unavailable Vehicles"), val: kpi?.unavailableVehicles ?? data?.counts.outOfServiceVehicles ?? 0, tone: "error" as const, route: "/(transport)/vehicles" },
                { label: t("Total Drivers"), val: kpi?.totalDrivers ?? 0, tone: "primary" as const, route: "/(transport)/drivers" },
                { label: t("Available Drivers"), val: kpi?.availableDrivers ?? data?.counts.availableDrivers ?? 0, tone: "success" as const, route: "/(transport)/drivers" },
                { label: t("Drivers on Leave"), val: kpi?.driversOnLeave ?? 0, tone: "warning" as const, route: "/(transport)/driver-attendance" },
                { label: t("Total Conductors"), val: kpi?.totalConductors ?? 0, tone: "primary" as const, route: "/(transport)/conductors" },
                { label: t("Active Routes"), val: kpi?.activeRoutes ?? data?.counts.activeRoutes ?? 0, tone: "accent" as const, route: "/(transport)/routes" },
                { label: t("Total Transport Students"), val: kpi?.totalTransportStudents ?? data?.counts.studentsAssigned ?? 0, tone: "accent" as const, route: "/(transport)/allocations" },
                { label: t("Scheduled Trips"), val: kpi?.scheduledTrips ?? data?.counts.scheduledDepartures ?? 0, tone: "primary" as const, route: "/(transport)/trips" },
                { label: t("Running Trips"), val: kpi?.runningTrips ?? data?.counts.runningTrips ?? 0, tone: "success" as const, route: "/(transport)/trips" },
                { label: t("Completed Trips"), val: kpi?.completedTrips ?? 0, tone: "success" as const, route: "/(transport)/trips" },
                { label: t("Delayed Trips"), val: kpi?.delayedTrips ?? data?.counts.delayedTrips ?? 0, tone: "error" as const, route: "/(transport)/trips" },
                { label: t("Students Picked Up"), val: kpi?.studentsPickedUp ?? 0, tone: "success" as const, route: "/(transport)/trips" },
                { label: t("Students Dropped"), val: kpi?.studentsDropped ?? 0, tone: "success" as const, route: "/(transport)/trips" },
                { label: t("Pending Attendance"), val: kpi?.pendingAttendanceRecords ?? 0, tone: "warning" as const, route: "/(transport)/trips" },
                { label: t("GPS Offline Vehicles"), val: kpi?.gpsOfflineVehicles ?? 0, tone: "warning" as const, route: "/(transport)/live-map" },
                { label: t("Pending Requests"), val: kpi?.pendingTransportRequests ?? 0, tone: "accent" as const, route: "/(transport)/requests" },
              ].map((card) => (
                <View key={card.label} style={{ flex: 1, minWidth: 140 }}>
                  <MetricTile
                    label={card.label}
                    value={card.val}
                    tone={card.tone}
                    onPress={() => router.push(card.route as never)}
                  />
                </View>
              ))}
            </View>

            {/* Quick Actions (All 15 Permitted Actions) */}
            <SectionHeader title={t("Quick Actions")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <AppButton compact variant="primary" label={t("View Live Map")} icon={<MapPin size={14} color="#FFFFFF" />} onPress={() => router.push("/(transport)/live-map")} />
              {canManageVehicles ? <AppButton compact variant="outline" label={t("Add Vehicle")} icon={<Plus size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/vehicles")} /> : null}
              {canManageDrivers ? <AppButton compact variant="outline" label={t("Add Driver")} icon={<UserPlus size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/drivers")} /> : null}
              {canManageRoutes ? <AppButton compact variant="outline" label={t("Create Route")} icon={<RouteIcon size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/routes")} /> : null}
              {canManageRoutes ? <AppButton compact variant="outline" label={t("Create Bus Stop")} icon={<MapPin size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/stops")} /> : null}
              {canAssign ? <AppButton compact variant="outline" label={t("Assign Student")} icon={<UserPlus size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/allocations")} /> : null}
              {canTrips ? <AppButton compact variant="outline" label={t("Schedule Trip")} icon={<CalendarClock size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/trips")} /> : null}
              {canManageDrivers ? <AppButton compact variant="outline" label={t("Replacement Driver")} icon={<Phone size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/driver-attendance")} /> : null}
              {canManageVehicles ? <AppButton compact variant="outline" label={t("Replacement Vehicle")} icon={<Bus size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/routes")} /> : null}
              {canFuel ? <AppButton compact variant="outline" label={t("Record Fuel")} icon={<Fuel size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/fuel")} /> : null}
              {canMaint ? <AppButton compact variant="outline" label={t("Schedule Maintenance")} icon={<Wrench size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/maintenance")} /> : null}
              <AppButton compact variant="outline" label={t("Report Incident")} icon={<ShieldAlert size={14} color={colors.error} />} onPress={() => router.push("/(transport)/incidents")} />
              <AppButton compact variant="outline" label={t("Contact Driver")} icon={<Phone size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/drivers")} />
              <AppButton compact variant="outline" label={t("Notify Parents")} icon={<Megaphone size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/communication")} />
              {canExport ? <AppButton compact variant="outline" label={t("Generate Report")} icon={<FileBarChart2 size={14} color={colors.accent} />} onPress={() => router.push("/(transport)/reports")} /> : null}
            </View>

            {/* Important Operational Alerts */}
            <SectionHeader title={t("Important Alerts")} />
            <SurfaceGroup>
              {activeAlerts.length === 0 ? (
                <View style={{ padding: spacing.md }}>
                  <AppText variant="meta" tone="secondary">
                    {t("No active operational alerts")}
                  </AppText>
                </View>
              ) : (
                activeAlerts.map((alert) => (
                  <ActionListRow
                    key={alert.id}
                    title={`${alert.title} (${alert.count})`}
                    subtitle="Tap to open filtered resolution queue"
                    leftIcon={
                      <AlertCircle
                        size={18}
                        color={alert.tone === "RED" ? colors.error : alert.tone === "ORANGE" ? colors.warningText : colors.accent}
                      />
                    }
                    onPress={() => router.push(alert.route as never)}
                  />
                ))
              )}
            </SurfaceGroup>

            {/* Upcoming Scheduled Departures & Pending Tasks */}
            <SectionHeader title={t("Upcoming Departures")} actionLabel={t("Trips")} onActionPress={() => router.push("/(transport)/trips")} />
            <SurfaceGroup style={{ paddingHorizontal: spacing.md }}>
              {(data?.trips ?? []).slice(0, 5).map((trip) => (
                <TimelineRow
                  key={trip.id}
                  title={`${trip.direction} • ${new Date(trip.scheduledDepartAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
                  subtitle={`${t(trip.status)} • ${trip.passengerEvents.length} events logged`}
                  timeLabel={trip.tripDate}
                  tone={trip.status === "DELAYED" ? "error" : trip.status === "IN_PROGRESS" ? "success" : "accent"}
                />
              ))}
              {(data?.trips ?? []).length === 0 ? (
                <View style={{ paddingVertical: spacing.md }}>
                  <AppText variant="meta" tone="secondary">
                    No trips scheduled today. Schedule pickup or drop trips in the Trips tab.
                  </AppText>
                </View>
              ) : null}
            </SurfaceGroup>
          </>
        )}
      </ScrollView>
    </AppScreen>
  );
}
