import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { AlertTriangle } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useOwnerHrReports, useOwnerInsights } from "@/features/owner/owner-api";
import { useOwnerLocale } from "@/features/owner/owner-locale";

export default function OwnerAlertsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useOwnerLocale();
  const insightsQ = useOwnerInsights(true);
  const hrQ = useOwnerHrReports(true);

  const insights = insightsQ.data?.insights ?? insightsQ.data?.items ?? [];
  const contracts = hrQ.data?.expiringContracts ?? [];

  return (
    <AppScreen
      refreshing={insightsQ.isRefetching || hrQ.isRefetching}
      onRefresh={() => {
        void insightsQ.refetch();
        void hrQ.refetch();
      }}
      header={<AppHeader title={t("Smart Alerts")} showBack />}
    >
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Action Required")} />
          {insightsQ.isLoading ? (
            <DirectorySkeleton rows={3} />
          ) : insightsQ.isError ? (
            <ApiQueryErrorState error={insightsQ.error} onRetry={() => void insightsQ.refetch()} />
          ) : insights.length === 0 && contracts.length === 0 ? (
            <EmptyState title={t("No pending alerts")} />
          ) : (
            <SurfaceGroup>
              {insights.map((ins, idx, arr) => (
                <ListRow
                  key={ins.id}
                  leading={
                    <AlertTriangle
                      size={17}
                      color={ins.severity === "HIGH" || ins.severity === "CRITICAL" ? colors.error : colors.warning}
                      strokeWidth={ICON_STROKE_WIDTH}
                    />
                  }
                  title={ins.title}
                  subtitle={[ins.explanation ?? ins.summary, ins.measuredValueText].filter(Boolean).join(" · ") || undefined}
                  trailing={
                    <StatusIndicator
                      label={ins.severity ?? "INFO"}
                      tone={ins.severity === "HIGH" || ins.severity === "CRITICAL" ? "error" : "warning"}
                      showIcon={false}
                    />
                  }
                  showDivider={idx < arr.length - 1 || contracts.length > 0}
                />
              ))}
              {contracts.map((c, idx, arr) => (
                <ListRow
                  key={c.id}
                  title={c.display_name ?? "Contract Expiring"}
                  subtitle={c.end_date?.slice(0, 10) ?? undefined}
                  trailing={<StatusIndicator label="CONTRACT" tone="warning" showIcon={false} />}
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => router.push("/(leadership)/hr" as never)}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      </View>
    </AppScreen>
  );
}
