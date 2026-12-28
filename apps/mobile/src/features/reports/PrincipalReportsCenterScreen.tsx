import React, { useMemo, useState } from "react";
import { Platform, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Play } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  BottomSheet,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  PermissionDeniedState,
  ReportSkeleton,
  Toast,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalBarChart,
  PrincipalHeader,
  PrincipalScreen,
  PrincipalSectionCard,
  PrincipalSectionHeader,
  csvFromObjects,
  shareExportTextFile,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { ReportsCenterTabs } from "@/features/reports/ReportsCenterTabs";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface SavedReportItem {
  id: string;
  name: string;
  description?: string | null;
  category: string;
  templateCode?: string | null;
  datasetKey?: string;
}

interface ExecuteReportRes {
  report: { id: string; name: string; category?: string };
  execution: { id: string; durationMs: number; rowCount?: number };
  queryResult: { rowCount: number; columns?: string[]; rows: Array<Record<string, unknown>> };
}

export function PrincipalReportsCenterScreen({ showBack = true }: { showBack?: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const sessionId = useAuthStore((s) => s.bootstrap?.academicSession.currentSession?.id ?? "NONE");
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"SAVED" | "TEMPLATES" | "BUILDER" | "EXPORTS">("SAVED");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [executedPreview, setExecutedPreview] = useState<ExecuteReportRes | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const reportsQ = useQuery({
    queryKey: ["school-reports-list", schoolId, branchId, sessionId, epoch],
    enabled: Boolean(schoolId) && caps.canViewReports,
    queryFn: ({ signal }) =>
      mobileApi.get<{ reports?: SavedReportItem[] }>("/api/v1/school/reports", { signal }),
  });

  const templatesQ = useQuery({
    queryKey: ["school-report-templates", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewReports,
    queryFn: ({ signal }) =>
      mobileApi.get<{
        builtIn?: Array<{
          templateCode: string;
          name: string;
          description?: string;
          category: string;
          datasetKey?: string;
          defaultColumns?: string[];
        }>;
      }>("/api/v1/school/reports/templates", { signal }),
  });

  const executeM = useMutation({
    mutationFn: (reportId: string) =>
      mobileApi.post<ExecuteReportRes>(`/api/v1/school/reports/${reportId}/execute`, {
        branchId: branchId === "ALL" ? undefined : branchId,
        academicSessionId: sessionId === "NONE" ? undefined : sessionId,
      }),
    onSuccess: (res) => {
      setExecutedPreview(res);
      void queryClient.invalidateQueries({ queryKey: ["reports-exports"] });
    },
    onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const exportReportM = useMutation({
    mutationFn: async (res: ExecuteReportRes) => {
      const csv = csvFromObjects(res.queryResult.rows);
      if (!csv) throw new Error("No rows to export.");
      if (caps.canExportReports) {
        await mobileApi
          .post(`/api/v1/school/reports/${res.report.id}/export`, { format: "CSV" })
          .catch(() => null);
      }
      await shareExportTextFile(`${res.report.name}.csv`, csv, "text/csv");
    },
    onSuccess: () => setNotice({ text: "CSV exported cleanly.", tone: "success" }),
    onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const categories = useMemo(() => {
    const base = [
      { key: "ALL", label: "All" },
      { key: "STUDENTS_ADMISSIONS", label: "Admissions" },
      { key: "ACADEMICS_ATTENDANCE", label: "Academics & Attendance" },
      { key: "EXAMINATIONS", label: "Examinations" },
    ];
    if (caps.canViewEmployees || caps.canViewPayrollReports) {
      base.push({ key: "HR_PAYROLL", label: "HR" });
    }
    if (caps.canViewFinanceReports) {
      base.push({ key: "FEES_ACCOUNTING", label: "Finance" });
    }
    return base;
  }, [caps]);

  const savedReports = useMemo(() => {
    const raw = (reportsQ.data?.reports ?? []).filter((r) => {
      if (r.category === "FEES_ACCOUNTING" && !caps.canViewFinanceReports) return false;
      if (r.category === "HR_PAYROLL" && !caps.canViewEmployees && !caps.canViewPayrollReports) return false;
      return true;
    });
    if (categoryFilter === "ALL") return raw;
    return raw.filter((r) => r.category === categoryFilter || r.datasetKey?.includes(categoryFilter));
  }, [reportsQ.data?.reports, categoryFilter, caps]);

  const templates = useMemo(() => {
    const raw = (templatesQ.data?.builtIn ?? []).filter((tpl) => {
      if (tpl.category === "FEES_ACCOUNTING" && !caps.canViewFinanceReports) return false;
      if (tpl.category === "HR_PAYROLL" && !caps.canViewEmployees && !caps.canViewPayrollReports) return false;
      return true;
    });
    if (categoryFilter === "ALL") return raw;
    return raw.filter((tpl) => tpl.category === categoryFilter);
  }, [templatesQ.data?.builtIn, categoryFilter, caps]);

  const executedChartData = useMemo(() => {
    if (!executedPreview) return [];
    return executedPreview.queryResult.rows.slice(0, 6).map((row, idx) => {
      const entries = Object.entries(row);
      const num = entries.find(([, val]) => typeof val === "number");
      const lbl = entries.find(([, val]) => typeof val === "string");
      return {
        label: String(lbl?.[1] ?? `Row ${idx + 1}`).slice(0, 14),
        value: typeof num?.[1] === "number" ? num[1] : idx + 1,
      };
    });
  }, [executedPreview]);

  if (!caps.canViewReports) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("Reports")} showBack={showBack} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </PrincipalScreen>
    );
  }

  return (
    <PrincipalScreen
      refreshing={reportsQ.isRefetching || templatesQ.isRefetching}
      onRefresh={() => {
        void reportsQ.refetch();
        void templatesQ.refetch();
      }}
      header={<PrincipalHeader title={t("Reports")} subtitle={t("Principal")} showBack={showBack} />}
    >
      <LeadershipContextBar />
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      <ReportsCenterTabs
        activeTab={tab}
        onChangeTab={setTab}
        templates={templates}
        categoryFilter={categoryFilter}
        onSelectSavedRun={(id) => executeM.mutate(id)}
      />

      {tab === "SAVED" || tab === "TEMPLATES" ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {categories.map((cat) => (
            <FilterChip
              key={cat.key}
              label={cat.label}
              selected={categoryFilter === cat.key}
              onPress={() => setCategoryFilter(cat.key)}
            />
          ))}
        </ScrollView>
      ) : null}

      {tab === "SAVED" ? (
        reportsQ.isLoading ? (
          <ReportSkeleton />
        ) : reportsQ.isError ? (
          <ApiQueryErrorState
            error={reportsQ.error}
            onRetry={() => void reportsQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : savedReports.length === 0 ? (
          <EmptyState
            title="No saved reports yet"
            description="Open the Templates or Builder tab to run your first report natively."
          />
        ) : (
          <View style={{ gap: spacing.sm }}>
            <PrincipalSectionHeader title={t("Saved Reports")} />
            <PrincipalSectionCard>
              {savedReports.map((rep, idx, arr) => {
                const running = executeM.isPending && executeM.variables === rep.id;
                return (
                  <ListRow
                    key={rep.id}
                    title={rep.name}
                    subtitle={rep.description ?? rep.templateCode ?? rep.datasetKey}
                    leading={
                      <View style={Platform.OS === "android" && {
                        padding: 9, borderRadius: 12, backgroundColor: colors.primarySoft,
                      }}>
                        <FileSpreadsheet size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />
                      </View>
                    }
                    trailing={
                      caps.canExecuteReports ? (
                        <AppButton
                          label={running ? t("Loading") : "Run"}
                          variant="secondary"
                          compact
                          loading={running}
                          onPress={() => executeM.mutate(rep.id)}
                          icon={<Play size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                        />
                      ) : undefined
                    }
                    showDivider={idx < arr.length - 1}
                  />
                );
              })}
            </PrincipalSectionCard>
          </View>
        )
      ) : null}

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
              <PrincipalBarChart title={executedPreview.report.name} unit="Count" data={executedChartData} />
            ) : null}
            {executedPreview.queryResult.rows.length === 0 ? (
              <EmptyState title="No matching records" />
            ) : (
              <PrincipalSectionCard>
                {executedPreview.queryResult.rows.slice(0, 25).map((row, idx, arr) => (
                  <ListRow
                    key={idx}
                    title={Object.entries(row)
                      .map(([k, v]) => `${k}: ${String(v ?? "—")}`)
                      .join(" • ")}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </PrincipalSectionCard>
            )}
            <AppButton
              label={t("Export CSV")}
              loading={exportReportM.isPending}
              onPress={() => exportReportM.mutate(executedPreview)}
              icon={<Download size={15} color={colors.primaryForeground} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          </View>
        ) : null}
      </BottomSheet>
    </PrincipalScreen>
  );
}
