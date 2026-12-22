import React from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bus,
  CalendarClock,
  FileCheck,
  Fuel,
  ShieldCheck,
  Users,
  Wrench,
  } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  AppScreen,
  AppText,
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
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  hasTransportPermission,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportFleetHubScreen() {
  const router = useRouter();
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () =>
      mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
    staleTime: 25_000,
  });

  const data = query.data;
  const kpi = data?.kpiOverview;
  const alertCats = data?.alertCategories;

  const canVehicles = hasTransportPermission(bootstrap, "transport.view", "transport.manage_vehicles");
  const canDrivers = hasTransportPermission(bootstrap, "transport.view", "transport.manage_drivers");
  const canDocs = hasTransportPermission(bootstrap, "transport.view", "transport.manage_documents");
  const canMaint = hasTransportPermission(bootstrap, "transport.view", "transport.manage_maintenance");
  const canFuel = hasTransportPermission(bootstrap, "transport.view", "transport.manage_fuel");

  return (
    <AppScreen>
      <ScreenHeader title={t("Fleet")} subtitle={t("Transport Command")} />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 }}
        refreshControl={
          <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />
        }
      >
        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : query.isError ? (
          <ErrorBanner message={query.error?.message ?? "Unable to load fleet summary"} onRetry={() => void query.refetch()} />
        ) : (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <View style={{ flex: 1, minWidth: 140 }}>
                <MetricTile
                  label={t("Total Vehicles")}
                  value={kpi?.totalVehicles ?? data?.counts.totalVehicles ?? 0}
                  tone="primary"
                  onPress={() => router.push("/(transport)/vehicles")}
                />
              </View>
              <View style={{ flex: 1, minWidth: 140 }}>
                <MetricTile
                  label={t("Available Vehicles")}
                  value={kpi?.availableVehicles ?? data?.counts.availableVehicles ?? 0}
                  tone="success"
                  onPress={() => router.push("/(transport)/vehicles")}
                />
              </View>
              <View style={{ flex: 1, minWidth: 140 }}>
                <MetricTile
                  label={t("Vehicles Under Maintenance")}
                  value={kpi?.vehiclesUnderMaintenance ?? data?.counts.maintenanceVehicles ?? 0}
                  tone="warning"
                  onPress={() => router.push("/(transport)/maintenance")}
                />
              </View>
              <View style={{ flex: 1, minWidth: 140 }}>
                <MetricTile
                  label={t("Available Drivers")}
                  value={kpi?.availableDrivers ?? data?.counts.availableDrivers ?? 0}
                  tone="accent"
                  onPress={() => router.push("/(transport)/drivers")}
                />
              </View>
            </View>

            <SectionHeader title={t("Fleet Management Modules")} />
            <SurfaceGroup>
              {canVehicles ? (
                <ActionListRow
                  title={t("Vehicles")}
                  subtitle={`${kpi?.activeVehicles ?? data?.counts.activeVehicles ?? 0} active • ${kpi?.unavailableVehicles ?? 0} unavailable`}
                  leftIcon={<Bus size={18} color={colors.accent} />}
                  onPress={() => router.push("/(transport)/vehicles")}
                />
              ) : null}
              {canDrivers ? (
                <ActionListRow
                  title={t("Drivers")}
                  subtitle={`${kpi?.totalDrivers ?? 0} registered • ${kpi?.driversOnLeave ?? 0} on leave`}
                  leftIcon={<Users size={18} color={colors.accent} />}
                  onPress={() => router.push("/(transport)/drivers")}
                />
              ) : null}
              {canDrivers ? (
                <ActionListRow
                  title={t("Conductors")}
                  subtitle={`${kpi?.totalConductors ?? 0} bus attendants & conductors`}
                  leftIcon={<ShieldCheck size={18} color={colors.accent} />}
                  onPress={() => router.push("/(transport)/conductors")}
                />
              ) : null}
              {canDrivers ? (
                <ActionListRow
                  title={t("Driver & Conductor Attendance")}
                  subtitle="Daily HR sync, leave conflicts & duty replacements"
                  leftIcon={<CalendarClock size={18} color={colors.accent} />}
                  onPress={() => router.push("/(transport)/driver-attendance")}
                />
              ) : null}
              {canVehicles ? (
                <ActionListRow
                  title={t("Vehicle Allocation")}
                  subtitle="Assign routes, manage stop timelines & replacements"
                  leftIcon={<Bus size={18} color={colors.accent} />}
                  onPress={() => router.push("/(transport)/routes")}
                />
              ) : null}
              {canMaint ? (
                <ActionListRow
                  title={t("Maintenance")}
                  subtitle={`${alertCats?.maintenanceOverdue ?? 0} overdue • clearance-gated restoration`}
                  leftIcon={<Wrench size={18} color={colors.accent} />}
                  onPress={() => router.push("/(transport)/maintenance")}
                />
              ) : null}
              {canFuel ? (
                <ActionListRow
                  title={t("Fuel Register")}
                  subtitle={`${data?.extendedCollections?.fuelLogs.length ?? 0} recent fuel entries • km/L & anomaly checks`}
                  leftIcon={<Fuel size={18} color={colors.accent} />}
                  onPress={() => router.push("/(transport)/fuel")}
                />
              ) : null}
              {canDocs ? (
                <ActionListRow
                  title={t("Vehicle Documents")}
                  subtitle={`${alertCats?.vehicleDocExpiry ?? data?.counts.expiringDocuments ?? 0} expiring/expired certificates`}
                  leftIcon={<FileCheck size={18} color={colors.accent} />}
                  onPress={() => router.push("/(transport)/vehicle-docs")}
                />
              ) : null}
            </SurfaceGroup>

            <SectionHeader title={t("Fleet Availability Snapshot")} />
            <View style={{ gap: spacing.sm }}>
              {(data?.vehicles ?? []).slice(0, 6).map((v) => (
                <SurfaceGroup key={v.id} style={{ padding: spacing.md, gap: 6 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <AppText variant="bodyMedium" color={colors.textPrimary} style={{ flex: 1 }}>
                      {v.vehicleNo} • {v.name}
                    </AppText>
                    <TransportStatusBadge label={t(v.status)} status={v.status} isDark={isDark} />
                  </View>
                  <AppText variant="micro" tone="secondary">
                    {`${v.vehicleType} • ${v.allocatedSeats}/${v.passengerCapacity} seats • Odo ${v.odometerKm} km • GPS: ${v.gpsStatus}`}
                  </AppText>
                </SurfaceGroup>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </AppScreen>
  );
}
