import React, { useMemo } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CreditCard, MessageSquare } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  buildTransportNeedsAttention,
  formatTransportMoney,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportComplaintsAlertsScreen() {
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
  const alerts = useMemo(() => (data ? buildTransportNeedsAttention(data) : []), [data]);
  const complaints = useMemo(() => data?.complaints ?? [], [data]);

  return (
    <AppScreen
      refreshing={dashboardQ.isRefetching}
      onRefresh={() => void dashboardQ.refetch()}
      header={
        <ScreenHeader
          title={t("Complaints & Alerts")}
          showBack
          subtitle="Incidents, routed parent concerns & fee visibility"
        />
      }
    >
      {dashboardQ.isLoading && !data ? (
        <ListSkeleton rows={4} />
      ) : dashboardQ.isError ? (
        <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
      ) : data ? (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Transport Fees (Read Only)")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <MetricTile
                label="Allocated Students Billed"
                value={data.feeSummary.allocatedStudentsWithInvoices}
                hint="Read-only finance sync"
                tone="primary"
              />
              <MetricTile
                label="Billed Total"
                value={formatTransportMoney(data.feeSummary.totalBilledMinor, data.feeSummary.currency)}
                hint={`Outstanding ${formatTransportMoney(data.feeSummary.outstandingMinor, data.feeSummary.currency)}`}
                tone={data.feeSummary.outstandingMinor > 0 ? "warning" : "success"}
              />
            </View>
            <AppText variant="micro" tone="secondary">
              Fee adjustments, waivers & collections remain strictly with Accountant / School Admin.
            </AppText>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Breakdown, Deviation & Delay Alerts" />
            {alerts.length === 0 ? (
              <EmptyState title="No active operational alerts" />
            ) : (
              <SurfaceGroup>
                {alerts.map((al, idx) => (
                  <ListRow
                    key={al.id}
                    title={al.title}
                    subtitle={al.subtitle}
                    leading={<AlertTriangle size={16} color={al.tone === "error" ? colors.error : colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={idx < alerts.length - 1}
                    onPress={() => router.push(al.route as never)}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Parent Transport Requests & Complaints" />
            {complaints.length === 0 ? (
              <EmptyState title="No transport complaints or inbox threads" />
            ) : (
              <SurfaceGroup>
                {complaints.map((c, idx) => (
                  <ListRow
                    key={c.id}
                    title={c.subject}
                    subtitle={`${c.summary} • ${c.createdAt.slice(0, 10)}`}
                    leading={<MessageSquare size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={
                      <StatusIndicator
                        label={c.status}
                        tone={c.priority === "URGENT" ? "error" : "info"}
                        showIcon={false}
                      />
                    }
                    showDivider={idx < complaints.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <SurfaceGroup>
            <ListRow
              title="Confidentiality & Emergency Protocol"
              subtitle="Student records of other families remain hidden; no automated external SMS/911 dispatch runs during dev/QA."
              leading={<CreditCard size={15} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showDivider={false}
            />
          </SurfaceGroup>
        </View>
      ) : null}
    </AppScreen>
  );
}
