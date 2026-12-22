import React, { useMemo } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bus,
  Compass,
  FileText,
  MapPin,
  Route,
  Users,
  Wrench,
} from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  AppText,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  buildTransportNeedsAttention,
  hasTransportPermission,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportManagerHomeScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const dashboardQ = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<TransportManagerDashboardPayload>(
        MOBILE_ENDPOINTS.dashboard("transport-manager"),
        { signal },
      ),
  });

  const data = dashboardQ.data;
  const attentionItems = useMemo(
    () => (data ? buildTransportNeedsAttention(data) : []),
    [data],
  );
  const upcomingTrips = useMemo(() => {
    if (!data) return [];
    return data.trips
      .filter(
        (tr) =>
          tr.tripDate === data.todayIso &&
          ["SCHEDULED", "READY", "IN_PROGRESS", "DELAYED"].includes(tr.status),
      )
      .slice(0, 6);
  }, [data]);

  const routeMap = useMemo(
    () => new Map((data?.routes ?? []).map((r) => [r.id, r])),
    [data],
  );

  const canVehicles = hasTransportPermission(bootstrap, "transport.manage_vehicles");
  const canTrips = hasTransportPermission(bootstrap, "transport.manage_trips");
  const canRoutes = hasTransportPermission(bootstrap, "transport.manage_routes");
  const canAlloc = hasTransportPermission(bootstrap, "transport.assign_students");
  const canFuelMaint = hasTransportPermission(
    bootstrap,
    "transport.manage_fuel",
    "transport.manage_maintenance",
  );

  return (
    <AppScreen
      refreshing={dashboardQ.isRefetching}
      onRefresh={() => void dashboardQ.refetch()}
      header={
        <ScreenHeader
          title={t("Transport Command")}
          subtitle={`${bootstrap?.branch.currentBranch?.name ?? bootstrap?.school.shortName ?? ""} • ${data?.todayIso ?? t("Fleet & Daily Dispatch")}`}
          rightAction={
            <StatusIndicator
              label={data?.gps.configured ? t("LIVE") : t("NOT_CONFIGURED")}
              tone={data?.gps.configured ? "success" : "neutral"}
              showIcon={false}
            />
          }
        />
      }
    >
      {dashboardQ.isLoading && !data ? (
        <DashboardSkeleton />
      ) : dashboardQ.isError ? (
        <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
      ) : data ? (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile
              label={t("Total Vehicles")}
              value={data.counts.totalVehicles}
              hint={`${data.counts.activeVehicles} ${t("Assigned")} • ${data.counts.availableVehicles} ${t("Available")}`}
              tone="primary"
              onPress={() => router.push("/(transport)/vehicles" as never)}
            />
            <MetricTile
              label={t("Running Trips")}
              value={data.counts.runningTrips}
              hint={`${data.counts.delayedTrips} ${t("Delayed Trips")} • ${data.counts.scheduledDepartures} ${t("Scheduled")}`}
              tone={data.counts.delayedTrips > 0 ? "error" : "accent"}
              onPress={() => router.push("/(transport)/trips" as never)}
            />
            <MetricTile
              label={t("Assigned Students")}
              value={data.counts.studentsAssigned}
              hint={`${data.counts.studentsOnboard} ${t("Students Onboard")}`}
              tone="success"
              onPress={() => router.push("/(transport)/allocations" as never)}
            />
            <MetricTile
              label={t("Available Drivers")}
              value={data.counts.availableDrivers}
              hint={`${data.counts.maintenanceVehicles} ${t("Under Maintenance")}`}
              tone={data.counts.availableDrivers === 0 ? "warning" : "primary"}
              onPress={() => router.push("/(transport)/drivers" as never)}
            />
            <MetricTile
              label={t("Expiring Documents")}
              value={data.counts.expiringDocuments}
              hint={`${data.counts.pendingComplaints} ${t("Open Complaints")}`}
              tone={data.counts.expiringDocuments > 0 ? "warning" : "success"}
              onPress={() => router.push("/(transport)/vehicles" as never)}
            />
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Needs Attention")} />
            {attentionItems.length === 0 ? (
              <EmptyState
                title="No urgent transport alerts"
                description="All routes, vehicles, and compliance checks are clear for today."
              />
            ) : (
              <SurfaceGroup>
                {attentionItems.map((item, idx) => (
                  <ListRow
                    key={item.id}
                    title={item.title}
                    subtitle={item.subtitle}
                    leading={
                      <AlertTriangle
                        size={17}
                        color={item.tone === "error" ? colors.error : item.tone === "warning" ? colors.warning : colors.accent}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    showChevron
                    showDivider={idx < attentionItems.length - 1}
                    onPress={() => router.push(item.route as never)}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Quick Actions")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {canVehicles ? (
                <AppButton
                  label={t("Add Vehicle")}
                  compact
                  variant="outline"
                  icon={<Bus size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => router.push("/(transport)/vehicles" as never)}
                />
              ) : null}
              {canTrips ? (
                <AppButton
                  label={t("Schedule Trip")}
                  compact
                  variant="outline"
                  icon={<Compass size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => router.push("/(transport)/trips" as never)}
                />
              ) : null}
              <AppButton
                label={t("Live Map")}
                compact
                variant="outline"
                icon={<MapPin size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => router.push("/(transport)/live-map" as never)}
              />
              {canRoutes ? (
                <AppButton
                  label={t("Routes")}
                  compact
                  variant="outline"
                  icon={<Route size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => router.push("/(transport)/routes" as never)}
                />
              ) : null}
              {canAlloc ? (
                <AppButton
                  label={t("Allocate Student")}
                  compact
                  variant="outline"
                  icon={<Users size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => router.push("/(transport)/allocations" as never)}
                />
              ) : null}
              {canFuelMaint ? (
                <AppButton
                  label={t("Maintenance & Fuel")}
                  compact
                  variant="outline"
                  icon={<Wrench size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => router.push("/(transport)/maintenance-fuel" as never)}
                />
              ) : null}
              <AppButton
                label={t("Reports & Export")}
                compact
                variant="outline"
                icon={<FileText size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => router.push("/(transport)/reports" as never)}
              />
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Upcoming Departures")} />
            {upcomingTrips.length === 0 ? (
              <EmptyState title="No trips scheduled for today" />
            ) : (
              <SurfaceGroup>
                {upcomingTrips.map((tr, idx) => {
                  const route = routeMap.get(tr.routeId);
                  return (
                    <ListRow
                      key={tr.id}
                      title={`${route?.code ?? "Route"} • ${route?.name ?? tr.direction}`}
                      subtitle={`${tr.direction} • ${new Date(tr.scheduledDepartAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
                      leading={<Bus size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={
                        <StatusIndicator
                          label={tr.status}
                          tone={
                            tr.status === "IN_PROGRESS"
                              ? "success"
                              : tr.status === "DELAYED"
                                ? "error"
                                : "info"
                          }
                          showIcon={false}
                        />
                      }
                      showDivider={idx < upcomingTrips.length - 1}
                      onPress={() => router.push("/(transport)/trips" as never)}
                    />
                  );
                })}
              </SurfaceGroup>
            )}
          </View>

          <AppText variant="micro" tone="secondary">
            {data.gps.providerNotice}
          </AppText>
        </View>
      ) : null}
    </AppScreen>
  );
}
