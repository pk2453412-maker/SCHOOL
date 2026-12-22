import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { BarChart2, Info } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  hasReceptionPermission,
  type ReceptionistDashboardPayload,
} from "@/features/receptionist/receptionist-api";
import { useReceptionistLocale } from "@/features/receptionist/receptionist-locale";
import { ReportsWorkspaceScreen } from "@/features/reports/ReportsWorkspaceScreen";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function ReceptionistReportsScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useReceptionistLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const canSchoolAnalytics =
    hasReceptionPermission(bootstrap, "school.reports.view") && caps.canViewReports;
  const canFrontDesk = hasReceptionPermission(
    bootstrap,
    "visitors.view",
    "school.admission_enquiries.view",
    "school.contact_enquiries.view",
  );

  const dashQ = useQuery({
    queryKey: ["rec-dashboard", schoolId, branchId, epoch],
    enabled: !canSchoolAnalytics && canFrontDesk && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<ReceptionistDashboardPayload>(MOBILE_ENDPOINTS.dashboard("receptionist"), {
        signal,
      }),
  });

  if (canSchoolAnalytics) {
    return <ReportsWorkspaceScreen />;
  }

  if (!canFrontDesk) {
    return (
      <AppScreen header={<AppHeader title={t("Daily Operations")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const c = dashQ.data?.counts;

  return (
    <AppScreen
      refreshing={dashQ.isRefetching}
      onRefresh={() => void dashQ.refetch()}
      header={<AppHeader title={t("Daily Operations")} showBack />}
    >
      <LeadershipContextBar />

      {dashQ.isLoading && !dashQ.data ? (
        <ListSkeleton rows={4} />
      ) : dashQ.isError ? (
        <ApiQueryErrorState error={dashQ.error} onRetry={() => void dashQ.refetch()} />
      ) : !c ? (
        <EmptyState title="No summary metrics available" />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Reception Overview")} actionLabel={dashQ.data?.todayIso} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Today's Visitors")} value={c.todaysVisitors ?? 0} />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Active Visitors")} value={c.activeVisitors ?? 0} />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Scheduled Appointments")} value={c.todaysAppointments ?? 0} />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Admission Enquiries")} value={c.admissionEnquiriesCount ?? 0} />
              </View>
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Backend Module Status" />
            <SurfaceGroup>
              <ListRow
                title="Visitors, Appointments, Early Pickups & Lost-Found"
                subtitle="Backed by /api/v1/school/front-office"
                leading={<BarChart2 size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={<StatusIndicator label="CONNECTED" tone="success" showIcon={false} />}
              />
              <ListRow
                title="Admission & Contact Enquiries"
                subtitle="Backed by /api/v1/school/cms/*-enquiries"
                leading={<BarChart2 size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={<StatusIndicator label="CONNECTED" tone="success" showIcon={false} />}
              />
              <ListRow
                title="Courier Register, Incoming/Outgoing Postal & Dedicated Telephone Logs"
                subtitle="Not yet modeled in school ERP backend; contact-enquiries serves as general call desk."
                leading={<Info size={17} color={colors.textMuted} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={<StatusIndicator label="UNAVAILABLE" tone="neutral" showIcon={false} />}
                showDivider={false}
              />
            </SurfaceGroup>
          </View>
        </View>
      )}
    </AppScreen>
  );
}
