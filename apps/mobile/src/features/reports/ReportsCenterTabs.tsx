import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Play, Plus, Search as SearchIcon } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  BottomSheet,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  SearchInput,
  StatusIndicator,
  TextInputField,
  Toast,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalCard,
  PrincipalPillTabs,
  PrincipalSectionCard,
  PrincipalSectionHeader,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface BuiltInTemplate {
  templateCode: string;
  name: string;
  description?: string;
  category: string;
  datasetKey?: string;
  defaultColumns?: string[];
}

interface DatasetItem {
  datasetKey?: string;
  key?: string;
  displayName?: string;
  name?: string;
  label?: string;
  description?: string;
  domain?: string;
  fields?: Array<{ key: string; label?: string; role?: string }>;
  columns?: Array<{ key: string; label?: string } | string>;
}

interface ReportExportItem {
  id: string;
  format: string;
  status: string;
  reportName?: string;
  createdAt?: string;
  fileName?: string;
}

interface ReportScheduleItem {
  id: string;
  name?: string;
  cronExpression?: string;
  frequency?: string;
  isActive?: boolean;
  lastRunAt?: string | null;
}

export function ReportsCenterTabs({
  activeTab,
  onChangeTab,
  templates,
  categoryFilter,
  onSelectSavedRun,
}: {
  activeTab: "SAVED" | "TEMPLATES" | "BUILDER" | "EXPORTS";
  onChangeTab: (tab: "SAVED" | "TEMPLATES" | "BUILDER" | "EXPORTS") => void;
  templates: BuiltInTemplate[];
  categoryFilter: string;
  onSelectSavedRun: (reportId: string) => void;
}) {
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const queryClient = useQueryClient();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [templateSearch, setTemplateSearch] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<BuiltInTemplate | null>(null);
  const [reportName, setReportName] = useState("");
  const [selectedDatasetKey, setSelectedDatasetKey] = useState<string>("");
  const [selectedCols, setSelectedCols] = useState<string[]>([]);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [previewExport, setPreviewExport] = useState<{
    name: string;
    rows: Array<Record<string, unknown>>;
  } | null>(null);

  const datasetsQ = useQuery({
    queryKey: ["reports-datasets", schoolId, epoch],
    enabled: Boolean(schoolId) && activeTab === "BUILDER",
    queryFn: ({ signal }) =>
      mobileApi.get<{ datasets?: DatasetItem[] }>("/api/v1/school/analytics/datasets", { signal }),
  });

  const exportsQ = useQuery({
    queryKey: ["reports-exports", schoolId, epoch],
    enabled: Boolean(schoolId) && activeTab === "EXPORTS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ exports?: ReportExportItem[]; schedules?: ReportScheduleItem[] }>(
        "/api/v1/school/reports/exports",
        { signal },
      ),
  });

  const schedulesQ = useQuery({
    queryKey: ["reports-schedules", schoolId, epoch],
    enabled: Boolean(schoolId) && activeTab === "EXPORTS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ schedules?: ReportScheduleItem[] }>("/api/v1/school/reports/schedules", {
        signal,
      }),
  });

  const saveAndRunTemplateM = useMutation({
    mutationFn: async (tpl: BuiltInTemplate) => {
      const created = await mobileApi.post<{ report?: { id: string } }>("/api/v1/school/reports", {
        name: tpl.name,
        description: tpl.description ?? tpl.name,
        category: tpl.category,
        templateCode: tpl.templateCode,
        datasetKey: tpl.datasetKey,
        selectedColumns: tpl.defaultColumns ?? [],
      });
      if (!created.report?.id) {
        throw new Error("Report saved without an identifier.");
      }
      return created.report.id;
    },
    onSuccess: (reportId) => {
      setSelectedTemplate(null);
      setToast({ text: "Report created and executing.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["school-reports-list"] });
      onChangeTab("SAVED");
      onSelectSavedRun(reportId);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const buildCustomReportM = useMutation({
    mutationFn: async () => {
      const dsKey = selectedDatasetKey || (activeDataset?.datasetKey ?? activeDataset?.key ?? "");
      if (!dsKey) throw new Error("Select a dataset first.");
      if (!reportName.trim()) throw new Error("Enter a report name.");
      const created = await mobileApi.post<{ report?: { id: string } }>("/api/v1/school/reports", {
        name: reportName.trim(),
        datasetKey: dsKey,
        category: categoryFilter === "ALL" ? "ACADEMICS_ATTENDANCE" : categoryFilter,
        selectedColumns: selectedCols,
      });
      return created.report?.id;
    },
    onSuccess: (reportId) => {
      setReportName("");
      setToast({ text: "Custom report saved.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["school-reports-list"] });
      if (reportId) {
        onChangeTab("SAVED");
        onSelectSavedRun(reportId);
      }
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter((item) =>
      `${item.name} ${item.description ?? ""} ${item.templateCode}`.toLowerCase().includes(q),
    );
  }, [templates, templateSearch]);

  const datasets = datasetsQ.data?.datasets ?? [];
  const datasetKeyOf = (d?: DatasetItem) => d?.datasetKey ?? d?.key ?? "";
  const activeDataset = datasets.find((d) => datasetKeyOf(d) === selectedDatasetKey) ?? datasets[0];
  const datasetColumns = useMemo(() => {
    if (activeDataset?.fields?.length) {
      return activeDataset.fields.map((f) => ({ key: f.key, label: f.label ?? f.key }));
    }
    if (!activeDataset?.columns) return [];
    return activeDataset.columns.map((c) =>
      typeof c === "string" ? { key: c, label: c } : { key: c.key, label: c.label ?? c.key },
    );
  }, [activeDataset]);

  const exportsList = exportsQ.data?.exports ?? [];
  const schedulesList = schedulesQ.data?.schedules ?? exportsQ.data?.schedules ?? [];

  return (
    <View style={{ gap: spacing.md }}>
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <PrincipalPillTabs
        selected={activeTab}
        onSelect={onChangeTab}
        tabs={[
          { key: "SAVED", label: t("Saved") },
          { key: "TEMPLATES", label: t("Templates"), badge: templates.length || undefined },
          ...(caps.canCreateReports ? [{ key: "BUILDER" as const, label: t("Builder") }] : []),
          { key: "EXPORTS", label: t("Exports") },
        ]}
      />

      {activeTab === "TEMPLATES" ? (
        <View style={{ gap: spacing.sm }}>
          <PrincipalCard>
            <SearchInput
              value={templateSearch}
              onChangeText={setTemplateSearch}
              placeholder="Search built-in report templates"
            />
          </PrincipalCard>
          {filteredTemplates.length === 0 ? (
            <EmptyState title="No matching templates" />
          ) : (
            <PrincipalSectionCard>
              {filteredTemplates.slice(0, 60).map((tpl, idx, arr) => (
                <ListRow
                  key={tpl.templateCode}
                  title={tpl.name}
                  subtitle={[tpl.category.replace(/_/g, " "), tpl.description].filter(Boolean).join(" • ")}
                  trailing={
                    <AppButton
                      label={t("Run Report")}
                      variant="secondary"
                      compact
                      loading={saveAndRunTemplateM.isPending && saveAndRunTemplateM.variables?.templateCode === tpl.templateCode}
                      onPress={() => setSelectedTemplate(tpl)}
                      icon={<Play size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                    />
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}
        </View>
      ) : null}

      {activeTab === "BUILDER" ? (
        <View style={{ gap: spacing.md }}>
          <PrincipalSectionHeader title="Custom Report Builder" />
          {datasetsQ.isLoading ? (
            <ListSkeleton rows={4} />
          ) : datasetsQ.isError ? (
            <ApiQueryErrorState error={datasetsQ.error} onRetry={() => void datasetsQ.refetch()} />
          ) : (
            <PrincipalCard>
              <View style={{ gap: spacing.md }}>
                <TextInputField
                  label="Report Name"
                  required
                  value={reportName}
                  onChangeText={setReportName}
                  placeholder="e.g. Term 1 Attendance & Strength Summary"
                />
                <PrincipalSectionHeader title="Select Dataset" />
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  {datasets.map((ds) => {
                    const key = datasetKeyOf(ds);
                    const active = (selectedDatasetKey || datasetKeyOf(activeDataset)) === key;
                    return (
                      <FilterChip
                        key={key}
                        label={ds.displayName ?? ds.name ?? ds.label ?? key}
                        selected={active}
                        onPress={() => {
                          setSelectedDatasetKey(key);
                          setSelectedCols([]);
                        }}
                      />
                    );
                  })}
                </View>
                {datasetColumns.length > 0 ? (
                  <View style={{ gap: spacing.xs }}>
                    <PrincipalSectionHeader title="Fields (Optional)" />
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                      {datasetColumns.slice(0, 18).map((col) => {
                        const picked = selectedCols.includes(col.key);
                        return (
                          <FilterChip
                            key={col.key}
                            label={col.label}
                            selected={picked}
                            onPress={() =>
                              setSelectedCols((prev) =>
                                picked ? prev.filter((c) => c !== col.key) : [...prev, col.key],
                              )
                            }
                          />
                        );
                      })}
                    </View>
                  </View>
                ) : null}
                <AppButton
                  label="Save & Execute Report"
                  loading={buildCustomReportM.isPending}
                  onPress={() => {
                    const key = datasetKeyOf(activeDataset);
                    if (!selectedDatasetKey && key) {
                      setSelectedDatasetKey(key);
                    }
                    buildCustomReportM.mutate();
                  }}
                  icon={<Plus size={16} color={colors.primaryForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                />
              </View>
            </PrincipalCard>
          )}
        </View>
      ) : null}

      {activeTab === "EXPORTS" ? (
        <View style={{ gap: spacing.md }}>
          <PrincipalSectionHeader title="Recent Exports" />
          {exportsQ.isLoading ? (
            <ListSkeleton rows={4} />
          ) : exportsQ.isError ? (
            <ApiQueryErrorState error={exportsQ.error} onRetry={() => void exportsQ.refetch()} />
          ) : exportsList.length === 0 ? (
            <EmptyState title="No recent report exports" />
          ) : (
            <PrincipalSectionCard>
              {exportsList.map((exp, idx, arr) => (
                <ListRow
                  key={exp.id}
                  title={exp.reportName ?? exp.fileName ?? `Export ${exp.format}`}
                  subtitle={[exp.format, exp.status, exp.createdAt?.slice(0, 10)].filter(Boolean).join(" • ")}
                  trailing={
                    <StatusIndicator
                      label={exp.status}
                      tone={exp.status === "COMPLETED" ? "success" : "warning"}
                      showIcon={false}
                    />
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}

          <PrincipalSectionHeader title="Scheduled Reports" />
          {schedulesQ.isLoading ? (
            <ListSkeleton rows={3} />
          ) : schedulesList.length === 0 ? (
            <EmptyState title="No scheduled reports configured" />
          ) : (
            <PrincipalSectionCard>
              {schedulesList.map((sc, idx, arr) => (
                <ListRow
                  key={sc.id}
                  title={sc.name ?? "Scheduled Export"}
                  subtitle={[sc.frequency ?? sc.cronExpression, sc.lastRunAt?.slice(0, 10)].filter(Boolean).join(" • ")}
                  trailing={
                    <StatusIndicator
                      label={sc.isActive === false ? "Paused" : "Active"}
                      tone={sc.isActive === false ? "neutral" : "success"}
                      showIcon={false}
                    />
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}
        </View>
      ) : null}

      <BottomSheet
        visible={Boolean(selectedTemplate)}
        title={selectedTemplate?.name ?? "Template"}
        onClose={() => setSelectedTemplate(null)}
      >
        {selectedTemplate ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="body" tone="secondary">
              {selectedTemplate.description ?? "Create and run this built-in report template directly from mobile."}
            </AppText>
            <AppText variant="micro" tone="secondary">
              Category: {selectedTemplate.category.replace(/_/g, " ")}
            </AppText>
            <AppButton
              label={t("Run Report")}
              loading={saveAndRunTemplateM.isPending}
              onPress={() => saveAndRunTemplateM.mutate(selectedTemplate)}
              icon={<Play size={16} color={colors.primaryForeground} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}
