import React, { useMemo, useState } from "react";
import { Share, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  AppText,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  computeSeatOccupancy,
  hasTransportPermission,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportReportsScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const canExport = hasTransportPermission(bootstrap, "transport.export");
  const [selectedRouteId, setSelectedRouteId] = useState("ALL");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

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
  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);

  const reportRows = useMemo(() => {
    return routes
      .filter((r) => selectedRouteId === "ALL" || r.id === selectedRouteId)
      .map((r) => {
        const veh = vehicleMap.get(r.vehicleId);
        const occ = computeSeatOccupancy(veh?.passengerCapacity ?? 0, r.activeStudentCount);
        const tripsForRoute = (data?.trips ?? []).filter((tr) => tr.routeId === r.id);
        return {
          routeCode: r.code,
          routeName: r.name,
          vehicleNo: veh?.vehicleNo ?? "Unassigned",
          allocated: occ.allocatedSeats,
          capacity: occ.totalSeats,
          occupancyPercent: occ.occupancyPercent,
          tripCount: tripsForRoute.length,
          delayedCount: tripsForRoute.filter((tr) => tr.status === "DELAYED").length,
        };
      });
  }, [routes, selectedRouteId, vehicleMap, data?.trips]);

  const exportCsv = async () => {
    if (!canExport) return;
    const header = "routeCode,routeName,vehicleNo,allocatedSeats,capacity,occupancyPercent,tripCount,delayedCount";
    const csvLines = reportRows.map((row) =>
      [
        row.routeCode,
        `"${row.routeName.replace(/"/g, '""')}"`,
        row.vehicleNo,
        row.allocated,
        row.capacity,
        row.occupancyPercent,
        row.tripCount,
        row.delayedCount,
      ].join(","),
    );
    try {
      await Share.share({
        title: "Arclivo Transport Operational Summary CSV",
        message: [header, ...csvLines].join("\n"),
      });
      setToast({ text: "CSV summary ready for export.", tone: "success" });
    } catch (err) {
      setToast({ text: toConciseErrorMessage(err), tone: "error" });
    }
  };

  return (
    <AppScreen
      refreshing={dashboardQ.isRefetching}
      onRefresh={() => void dashboardQ.refetch()}
      header={
        <ScreenHeader
          title={t("Reports & Export")}
          showBack
          subtitle="Scoped directly to transport operational permissions (403-free)"
          rightAction={
            canExport && reportRows.length > 0 ? (
              <AppButton
                label={t("Export CSV")}
                compact
                variant="outline"
                icon={<FileSpreadsheet size={14} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => void exportCsv()}
              />
            ) : undefined
          }
        />
      }
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        <FilterChip label="All Routes" selected={selectedRouteId === "ALL"} onPress={() => setSelectedRouteId("ALL")} />
        {routes.map((r) => (
          <FilterChip key={r.id} label={r.code} selected={selectedRouteId === r.id} onPress={() => setSelectedRouteId(r.id)} />
        ))}
      </View>

      {dashboardQ.isLoading && !data ? (
        <ListSkeleton rows={4} />
      ) : dashboardQ.isError ? (
        <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
      ) : reportRows.length === 0 ? (
        <EmptyState title="No route capacity or trip summary rows available" />
      ) : (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Route Capacity & Trip Operations" />
          <SurfaceGroup>
            {reportRows.map((row, idx) => (
              <ListRow
                key={row.routeCode}
                title={`${row.routeCode} • ${row.routeName}`}
                subtitle={`${row.vehicleNo} • ${row.allocated}/${row.capacity} seats (${row.occupancyPercent}%) • Trips ${row.tripCount} (Delayed ${row.delayedCount})`}
                trailing={
                  <StatusIndicator
                    label={`${row.occupancyPercent}%`}
                    tone={row.occupancyPercent >= 95 ? "warning" : "success"}
                    showIcon={false}
                  />
                }
                showDivider={idx < reportRows.length - 1}
              />
            ))}
          </SurfaceGroup>
          <AppText variant="micro" tone="secondary">
            Direct thermal/PDF print spooling requires native printer packages (`expo-print` not installed); CSV export uses native share sheet.
          </AppText>
        </View>
      )}
    </AppScreen>
  );
}
