import React, { useMemo, useState } from "react";
import { Linking, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ExternalLink, FileSpreadsheet, Play } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  ChartContainer,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  PermissionDeniedState,
  ReportSkeleton,
  SectionHeader,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface SavedReportItem {
  id: string;
  name: string;
  description?: string | null;
  category?: string | null;
  datasetKey?: string;
  templateCode?: string | null;
}

interface ReportTemplateItem {
  templateCode: string;
  name: string;
  description?: string;
  datasetKey: string;
  category: string;
}

interface ExecuteReportResult {
  report: { id: string; name: string; datasetKey: string };
  queryResult: {
    rows: Array<Record<string, unknown>>;
    rowCount: number;
  };
  execution: { durationMs: number };
}

export function ReportsWorkspaceScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const sessionId = useAuthStore((s) => s.bootstrap?.academicSession.currentSession?.id ?? "NONE");
  const caps = useMobileCapabilities();
  const { portalBaseUrl } = getMobilePublicEnvironment();

  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [executedPreview, setExecutedPreview] = useState<ExecuteReportResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const categories = useMemo(() => {
    const base: Array<{ key: string; label: string }> = [
      { key: "ALL", label: t("All") },
      ...(caps.canViewStudents || caps.canViewAdmissions
        ? [{ key: "STUDENT_ADMISSION", label: t("Students") }]
        : []),
      ...(caps.canViewAttendance
        ? [{ key: "ATTENDANCE_LEAVE", label: t("Attendance") }]
        : []),
      ...(caps.canViewAcademics || caps.canViewExams
        ? [{ key: "ACADEMICS_EXAMS", label: t("Academics") }]
        : []),
      ...(caps.canViewEmployees || caps.canViewPayrollReports
        ? [{ key: "HR_PAYROLL", label: t("Staff") }]
        : []),
      ...(caps.canViewFinanceReports
        ? [{ key: "FEES_ACCOUNTING", label: t("Finance") }]
        : []),
    ];
    return base;
  }, [caps, t]);

  const reportsQ = useQuery({
    queryKey: ["leadership-saved-reports", schoolId, branchId, sessionId, epoch],
    queryFn: () => mobileApi.get<{ reports?: SavedReportItem[] }>("/api/v1/school/reports"),
    enabled: caps.canViewReports,
  });

  const templatesQ = useQuery({
    queryKey: ["leadership-report-templates", schoolId, branchId, sessionId, epoch],
    queryFn: () =>
      mobileApi.get<{ builtIn?: ReportTemplateItem[] }>("/api/v1/school/reports/templates"),
    enabled: caps.canViewReports,
  });

  const executeMutation = useMutation({
    mutationFn: (reportId: string) =>
      mobileApi.post<ExecuteReportResult>(`/api/v1/school/reports/${reportId}/execute`, {}),
    onSuccess: (res) => {
      setRunError(null);
      setExecutedPreview(res);
    },
    onError: (err) => {
      setRunError(t(toConciseErrorMessage(err, "Report execution is restricted.")));
    },
  });

  const permittedCategoryKeys = useMemo(() => new Set(categories.map((c) => c.key)), [categories]);

  const savedReports = useMemo(() => {
    const raw = (reportsQ.data?.reports ?? []).filter((r) => {
      if (r.category === "FEES_ACCOUNTING" && !caps.canViewFinanceReports) return false;
      if (r.category === "HR_PAYROLL" && !caps.canViewEmployees && !caps.canViewPayrollReports) return false;
      return true;
    });
    if (categoryFilter === "ALL") return raw;
    return raw.filter((r) => r.category === categoryFilter || r.datasetKey?.includes(categoryFilter));
  }, [reportsQ.data, categoryFilter, caps]);

  const templates = useMemo(() => {
    const raw = (templatesQ.data?.builtIn ?? []).filter((tpl) => {
      if (tpl.category === "FEES_ACCOUNTING" && !caps.canViewFinanceReports) return false;
      if (tpl.category === "HR_PAYROLL" && !caps.canViewEmployees && !caps.canViewPayrollReports) return false;
      return true;
    });
    if (categoryFilter === "ALL") return raw;
    return raw.filter((tpl) => tpl.category === categoryFilter);
  }, [templatesQ.data, categoryFilter, caps]);

  const executedChartData = useMemo(() => {
    if (!executedPreview) return [];
    return executedPreview.queryResult.rows
      .slice(0, 6)
      .map((row, idx) => {
        const entries = Object.entries(row);
        const numericEntry = entries.find(([, val]) => typeof val === "number");
        const labelEntry = entries.find(([, val]) => typeof val === "string");
        return {
          label: String(labelEntry?.[1] ?? `Row ${idx + 1}`).slice(0, 10),
          value: typeof numericEntry?.[1] === "number" ? numericEntry[1] : idx + 1,
        };
      });
  }, [executedPreview]);

  if (!caps.canViewReports) {
    return (
      <AppScreen header={<AppHeader title={t("Reports")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={reportsQ.isRefetching}
      onRefresh={() => {
        void reportsQ.refetch();
        void templatesQ.refetch();
      }}
      header={<AppHeader title={t("Reports")} />}
    >
      <LeadershipContextBar />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {categories.map((cat) => (
          <FilterChip
            key={cat.key}
            label={cat.label}
            selected={categoryFilter === cat.key && permittedCategoryKeys.has(cat.key)}
            onPress={() => setCategoryFilter(cat.key)}
          />
        ))}
      </ScrollView>

      {runError ? <Toast message={runError} tone="error" onDismiss={() => setRunError(null)} /> : null}

      {reportsQ.isLoading ? (
        <ReportSkeleton />
      ) : reportsQ.isError ? (
        <ApiQueryErrorState
          error={reportsQ.error}
          onRetry={() => void reportsQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : savedReports.length === 0 && templates.length === 0 ? (
        <EmptyState title="No saved reports yet" />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {savedReports.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Saved Reports")} />
              <SurfaceGroup>
                {savedReports.map((rep, idx) => {
                  const running = executeMutation.isPending && executeMutation.variables === rep.id;
                  return (
                    <ListRow
                      key={rep.id}
                      title={rep.name}
                      subtitle={rep.description ?? rep.templateCode ?? rep.datasetKey}
                      leading={<FileSpreadsheet size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={
                        caps.canExecuteReports ? (
                          <AppButton
                            label={running ? t("Loading") : "Run"}
                            variant="secondary"
                            compact
                            loading={running}
                            onPress={() => executeMutation.mutate(rep.id)}
                            icon={<Play size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                          />
                        ) : undefined
                      }
                      showDivider={idx < savedReports.length - 1}
                    />
                  );
                })}
              </SurfaceGroup>
            </View>
          ) : null}

          {templates.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title="Catalog"
                actionLabel="Builder"
                onActionPress={() => void Linking.openURL(`${portalBaseUrl}/portal/analytics`)}
              />
              <SurfaceGroup>
                {templates.slice(0, 6).map((tpl, idx, arr) => (
                  <ListRow
                    key={tpl.templateCode}
                    title={tpl.name}
                    subtitle={tpl.description}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => void Linking.openURL(`${portalBaseUrl}/portal/analytics`)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}

      <BottomSheet
        visible={Boolean(executedPreview)}
        title={executedPreview?.report.name ?? "Report Output"}
        onClose={() => setExecutedPreview(null)}
      >
        {executedPreview ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="micro" tone="secondary" tabular>
              {executedPreview.queryResult.rowCount} row(s) • {executedPreview.execution.durationMs}ms
            </AppText>
            {executedChartData.length > 0 ? (
              <ChartContainer
                title={executedPreview.report.name}
                unit="Actual returned count"
                data={executedChartData}
              />
            ) : null}
            {executedPreview.queryResult.rows.length === 0 ? (
              <EmptyState title="No matching records" />
            ) : (
              <SurfaceGroup>
                {executedPreview.queryResult.rows.slice(0, 10).map((row, idx, arr) => (
                  <ListRow
                    key={idx}
                    title={Object.entries(row)
                      .map(([k, v]) => `${k}: ${String(v ?? "—")}`)
                      .join(" • ")}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
            <AppButton
              label="Open Full Table on Web"
              variant="outline"
              onPress={() => void Linking.openURL(`${portalBaseUrl}/portal/analytics`)}
              icon={<ExternalLink size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
