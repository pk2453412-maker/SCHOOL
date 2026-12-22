import React, { useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import {
  AppScreen,
  FilterChip,
  MetricTile,
  ScreenHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import { fetchTransportReportsApi } from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import {
  TransportReportsCharts,
  type TransportReportBundle,
} from "@/features/transport-manager/TransportReportsCharts";
import { useAuthStore } from "@/stores/auth.store";

const REPORT_MODULES = ["FLEET", "ROUTES", "TRIPS", "STUDENTS", "STAFF", "FINANCIAL", "SAFETY"] as const;

export default function TransportReportsScreen() {
  const { spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [moduleTab, setModuleTab] = useState<string>("FLEET");

  const query = useQuery({
    queryKey: ["transport-reports-bundle", bootstrap?.school.id, epoch, bootstrap?.branch?.currentBranch?.id],
    queryFn: () =>
      fetchTransportReportsApi({
        branchId: bootstrap?.branch?.currentBranch?.id,
      }) as Promise<{
        report: TransportReportBundle & {
          safetySummary?: {
            incidents: number;
            openComplaints: number;
            activeEmergencies: number;
            expiredDocsCount: number;
            completedTrips: number;
            delayedTrips: number;
          };
        };
      }>,
    enabled: Boolean(bootstrap),
  });

  const report = query.data?.report ?? null;

  return (
    <AppScreen>
      <ScreenHeader title={t("Reports")} subtitle={moduleTab} />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {REPORT_MODULES.map((mod) => (
            <FilterChip key={mod} label={mod} selected={moduleTab === mod} onPress={() => setModuleTab(mod)} />
          ))}
        </View>

        {query.isError ? <ErrorBanner message={query.error?.message ?? "Unable to generate transport report"} onRetry={() => void query.refetch()} /> : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          <>
            {report?.safetySummary ? (
              <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                  <View style={{ flex: 1, minWidth: 120 }}><MetricTile label="Completed Trips" value={report.safetySummary.completedTrips} tone="success" /></View>
                  <View style={{ flex: 1, minWidth: 120 }}><MetricTile label="Delayed Trips" value={report.safetySummary.delayedTrips} tone="warning" /></View>
                  <View style={{ flex: 1, minWidth: 120 }}><MetricTile label="Incidents" value={report.safetySummary.incidents} tone="error" /></View>
                  <View style={{ flex: 1, minWidth: 120 }}><MetricTile label="Expired Docs" value={report.safetySummary.expiredDocsCount} tone="error" /></View>
                </View>
              </SurfaceGroup>
            ) : null}
            <TransportReportsCharts report={report} />
          </>
        )}
      </ScrollView>
    </AppScreen>
  );
}
