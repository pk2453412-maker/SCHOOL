import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, CheckCircle2, Plus, Target } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  BottomSheet,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  StatusIndicator,
  TextInputField,
  Toast,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalBarChart,
  PrincipalHeader,
  PrincipalKpiStrip,
  PrincipalPillTabs,
  PrincipalScreen,
  PrincipalSectionCard,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface MetricRow {
  key: string;
  label: string;
  value: number | string | null;
  unit?: string;
}

interface DashboardRow {
  id: string;
  name: string;
  description?: string | null;
  status?: string;
  isPublished?: boolean;
}

interface InsightRow {
  id: string;
  title: string;
  summary?: string;
  severity?: string;
  status?: string;
  acknowledgedAt?: string | null;
}

interface TargetRow {
  id: string;
  metricKey: string;
  label?: string;
  targetValue: number;
  actualValue?: number | null;
  periodLabel?: string;
}

export default function PrincipalAnalyticsBiScreen() {
  const router = useRouter();
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const queryClient = useQueryClient();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"HUB" | "DASHBOARDS" | "INSIGHTS" | "TARGETS">("HUB");
  const [createDashOpen, setCreateDashOpen] = useState(false);
  const [dashName, setDashName] = useState("");
  const [createTargetOpen, setCreateTargetOpen] = useState(false);
  const [targetMetricKey, setTargetMetricKey] = useState("attendance_rate_pct");
  const [targetValue, setTargetValue] = useState("92");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const metricsQ = useQuery({
    queryKey: ["bi-metrics", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAnalytics && tab === "HUB",
    queryFn: ({ signal }) =>
      mobileApi.get<{ metrics?: MetricRow[]; summary?: Record<string, number> }>(
        "/api/v1/school/analytics/metrics",
        { signal },
      ),
  });

  const dashboardsQ = useQuery({
    queryKey: ["bi-dashboards", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAnalytics && tab === "DASHBOARDS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ dashboards?: DashboardRow[] }>("/api/v1/school/dashboards", { signal }),
  });

  const insightsQ = useQuery({
    queryKey: ["bi-insights", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAnalytics && tab === "INSIGHTS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ insights?: InsightRow[] }>("/api/v1/school/analytics/insights", { signal }),
  });

  const targetsQ = useQuery({
    queryKey: ["bi-targets", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAnalytics && tab === "TARGETS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ targets?: TargetRow[] }>("/api/v1/school/analytics/targets", { signal }),
  });

  const createDashM = useMutation({
    mutationFn: () => {
      if (!dashName.trim()) throw new Error("Enter dashboard title.");
      return mobileApi.post("/api/v1/school/dashboards", {
        name: dashName.trim(),
        description: "Created from Principal mobile workspace",
        layout: [],
      });
    },
    onSuccess: () => {
      setCreateDashOpen(false);
      setDashName("");
      setToast({ text: "Custom dashboard created.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["bi-dashboards"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const publishDashM = useMutation({
    mutationFn: (id: string) => mobileApi.post(`/api/v1/school/dashboards/${id}/publish`, {}),
    onSuccess: () => {
      setToast({ text: "Dashboard published.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["bi-dashboards"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const ackInsightM = useMutation({
    mutationFn: (id: string) => mobileApi.post(`/api/v1/school/analytics/insights/${id}/acknowledge`, {}),
    onSuccess: () => {
      setToast({ text: "Insight acknowledged.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["bi-insights"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const createTargetM = useMutation({
    mutationFn: () => {
      const num = Number(targetValue);
      if (!targetMetricKey.trim() || !Number.isFinite(num)) {
        throw new Error("Provide metric key and valid numeric target.");
      }
      return mobileApi.post("/api/v1/school/analytics/targets", {
        metricKey: targetMetricKey.trim(),
        targetValue: num,
      });
    },
    onSuccess: () => {
      setCreateTargetOpen(false);
      setToast({ text: "KPI target saved.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["bi-targets"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const chartData = useMemo(() => {
    const raw = metricsQ.data?.metrics ?? [];
    return raw
      .filter((m) => typeof m.value === "number")
      .slice(0, 6)
      .map((m) => ({
        label: m.label,
        value: Number(m.value ?? 0),
        displayValue: `${m.value}${m.unit ? ` ${m.unit}` : ""}`,
      }));
  }, [metricsQ.data?.metrics]);

  if (!caps.canViewAnalytics) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("Analytics & BI")} showBack />}>
        <PermissionDeniedState />
      </PrincipalScreen>
    );
  }

  return (
    <PrincipalScreen
      refreshing={metricsQ.isRefetching || dashboardsQ.isRefetching || insightsQ.isRefetching || targetsQ.isRefetching}
      onRefresh={() => {
        if (tab === "HUB") void metricsQ.refetch();
        if (tab === "DASHBOARDS") void dashboardsQ.refetch();
        if (tab === "INSIGHTS") void insightsQ.refetch();
        if (tab === "TARGETS") void targetsQ.refetch();
      }}
      header={<PrincipalHeader title={t("Analytics & BI")} subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <PrincipalPillTabs
        selected={tab}
        onSelect={setTab}
        tabs={[
          { key: "HUB", label: "Hub" },
          { key: "DASHBOARDS", label: "Dashboards" },
          { key: "INSIGHTS", label: "Insights" },
          { key: "TARGETS", label: "Targets" },
        ]}
      />

      {tab === "HUB" ? (
        metricsQ.isLoading ? (
          <ListSkeleton rows={5} />
        ) : metricsQ.isError ? (
          <ApiQueryErrorState
            error={metricsQ.error}
            onRetry={() => void metricsQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {chartData.length > 0 ? (
              <PrincipalBarChart title="Executive Metrics" data={chartData} />
            ) : null}
            <PrincipalKpiStrip
              items={(metricsQ.data?.metrics ?? []).slice(0, 8).map((m) => ({
                label: m.label,
                value: String(m.value ?? "—"),
                tone: "accent",
              }))}
            />
            <AppButton
              label="Open Native Reports Center"
              variant="secondary"
              onPress={() => router.push("/(principal)/reports" as never)}
            />
          </View>
        )
      ) : null}

      {tab === "DASHBOARDS" ? (
        <View style={{ gap: spacing.md }}>
          {caps.canManageAnalyticsDashboards ? (
            <AppButton
              label="New Custom Dashboard"
              onPress={() => setCreateDashOpen(true)}
              icon={<Plus size={16} color={colors.primaryForeground} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          ) : null}
          {dashboardsQ.isLoading ? (
            <ListSkeleton rows={4} />
          ) : dashboardsQ.isError ? (
            <ApiQueryErrorState error={dashboardsQ.error} onRetry={() => void dashboardsQ.refetch()} />
          ) : (dashboardsQ.data?.dashboards ?? []).length === 0 ? (
            <EmptyState title="No custom dashboards yet" />
          ) : (
            <PrincipalSectionCard>
              {(dashboardsQ.data?.dashboards ?? []).map((d, idx, arr) => (
                <ListRow
                  key={d.id}
                  title={d.name}
                  subtitle={d.description ?? "Custom BI board"}
                  leading={<BarChart3 size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    d.isPublished || d.status === "PUBLISHED" ? (
                      <StatusIndicator label="Published" tone="success" showIcon={false} />
                    ) : caps.canManageAnalyticsDashboards ? (
                      <AppButton
                        label={t("Publish")}
                        variant="secondary"
                        compact
                        onPress={() => publishDashM.mutate(d.id)}
                      />
                    ) : (
                      <StatusIndicator label={d.status ?? "Draft"} tone="neutral" showIcon={false} />
                    )
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}
        </View>
      ) : null}

      {tab === "INSIGHTS" ? (
        insightsQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : insightsQ.isError ? (
          <ApiQueryErrorState error={insightsQ.error} onRetry={() => void insightsQ.refetch()} />
        ) : (insightsQ.data?.insights ?? []).length === 0 ? (
          <EmptyState title="No operational insights flagged" />
        ) : (
          <PrincipalSectionCard>
            {(insightsQ.data?.insights ?? []).map((ins, idx, arr) => (
              <ListRow
                key={ins.id}
                title={ins.title}
                subtitle={ins.summary}
                trailing={
                  ins.acknowledgedAt || ins.status === "ACKNOWLEDGED" ? (
                    <StatusIndicator label="Acknowledged" tone="success" showIcon={false} />
                  ) : (
                    <AppButton
                      label="Acknowledge"
                      variant="secondary"
                      compact
                      onPress={() => ackInsightM.mutate(ins.id)}
                      icon={<CheckCircle2 size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                    />
                  )
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </PrincipalSectionCard>
        )
      ) : null}

      {tab === "TARGETS" ? (
        <View style={{ gap: spacing.md }}>
          {caps.canManageAnalyticsDashboards ? (
            <AppButton
              label="Set KPI Target"
              onPress={() => setCreateTargetOpen(true)}
              icon={<Target size={16} color={colors.primaryForeground} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          ) : null}
          {targetsQ.isLoading ? (
            <ListSkeleton rows={4} />
          ) : targetsQ.isError ? (
            <ApiQueryErrorState error={targetsQ.error} onRetry={() => void targetsQ.refetch()} />
          ) : (targetsQ.data?.targets ?? []).length === 0 ? (
            <EmptyState title="No KPI targets configured" />
          ) : (
            <PrincipalSectionCard>
              {(targetsQ.data?.targets ?? []).map((tg, idx, arr) => (
                <ListRow
                  key={tg.id}
                  title={tg.label ?? tg.metricKey.replace(/_/g, " ")}
                  subtitle={tg.periodLabel ?? "Current Session"}
                  trailing={
                    <AppText variant="bodyMedium" tabular>
                      {tg.actualValue ?? "—"} / {tg.targetValue}
                    </AppText>
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}
        </View>
      ) : null}

      <BottomSheet visible={createDashOpen} title="Create Dashboard" onClose={() => setCreateDashOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField
            label="Dashboard Title"
            required
            value={dashName}
            onChangeText={setDashName}
            placeholder="e.g. Academic & Attendance Review"
          />
          <AppButton label={t("Create")} loading={createDashM.isPending} onPress={() => createDashM.mutate()} />
        </View>
      </BottomSheet>

      <BottomSheet visible={createTargetOpen} title="Set KPI Target" onClose={() => setCreateTargetOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField
            label="Metric Key"
            required
            value={targetMetricKey}
            onChangeText={setTargetMetricKey}
            placeholder="attendance_rate_pct"
          />
          <TextInputField
            label="Target Value"
            required
            keyboardType="numeric"
            value={targetValue}
            onChangeText={setTargetValue}
            placeholder="92"
          />
          <AppButton label={t("Save")} loading={createTargetM.isPending} onPress={() => createTargetM.mutate()} />
        </View>
      </BottomSheet>
    </PrincipalScreen>
  );
}
