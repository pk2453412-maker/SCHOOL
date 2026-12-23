import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, Play, Pause, Workflow, X } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface WorkflowRow {
  id: string;
  name: string;
  description?: string | null;
  status: string;
  triggerType?: string;
}

interface ApprovalRow {
  id: string;
  workflowName?: string;
  summary?: string;
  status: string;
  requestedAt?: string;
}

interface ExecutionRow {
  id: string;
  workflowName?: string;
  status: string;
  startedAt?: string;
  errorMessage?: string | null;
}

export default function PrincipalAutomationScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"OVERVIEW" | "WORKFLOWS" | "TEMPLATES" | "APPROVALS" | "RUNS" | "GOVERNANCE">(
    "OVERVIEW",
  );
  const [confirmOp, setConfirmOp] = useState<{ label: string; run: () => Promise<unknown> } | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const analyticsQ = useQuery({
    queryKey: ["principal-auto-analytics", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAutomation,
    queryFn: ({ signal }) =>
      mobileApi.get<Record<string, unknown>>("/api/v1/school/automation/analytics", { signal }),
  });

  const workflowsQ = useQuery({
    queryKey: ["principal-auto-workflows", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAutomation && (tab === "WORKFLOWS" || tab === "OVERVIEW"),
    queryFn: ({ signal }) =>
      mobileApi.get<{ workflows?: WorkflowRow[]; items?: WorkflowRow[] } | WorkflowRow[]>(
        "/api/v1/school/automation/workflows",
        { signal },
      ),
  });

  const templatesQ = useQuery({
    queryKey: ["principal-auto-templates", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAutomation && tab === "TEMPLATES",
    queryFn: ({ signal }) =>
      mobileApi.get<{ templates?: Array<{ id: string; name: string; description?: string }> }>(
        "/api/v1/school/automation/templates",
        { signal },
      ),
  });

  const approvalsQ = useQuery({
    queryKey: ["principal-auto-approvals", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAutomation && tab === "APPROVALS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ approvals?: ApprovalRow[]; items?: ApprovalRow[] } | ApprovalRow[]>(
        "/api/v1/school/automation/approvals",
        { signal },
      ),
  });

  const execsQ = useQuery({
    queryKey: ["principal-auto-execs", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAutomation && tab === "RUNS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ executions?: ExecutionRow[]; items?: ExecutionRow[] } | ExecutionRow[]>(
        "/api/v1/school/automation/executions",
        { signal },
      ),
  });

  const deadLettersQ = useQuery({
    queryKey: ["principal-auto-dlq", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAutomation && tab === "RUNS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: ExecutionRow[]; deadLetters?: ExecutionRow[] }>(
        "/api/v1/school/automation/dead-letters",
        { signal },
      ),
  });

  const schedulesQ = useQuery({
    queryKey: ["principal-auto-schedules", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAutomation && tab === "GOVERNANCE",
    queryFn: ({ signal }) =>
      mobileApi.get<{ schedules?: Array<{ id: string; name?: string; cronExpression?: string; enabled?: boolean }> }>(
        "/api/v1/school/automation/schedules",
        { signal },
      ),
  });

  const actionM = useMutation({
    mutationFn: () => confirmOp!.run(),
    onSuccess: () => {
      setConfirmOp(null);
      setToast({ text: "Automation updated.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-auto-workflows"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-auto-approvals"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-auto-execs"] });
    },
    onError: (err) => {
      setConfirmOp(null);
      setToast({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  if (!caps.canViewAutomation) {
    return (
      <AppScreen header={<AppHeader title={t("Automation")} showBack />}>
        <PermissionDeniedState />
      </AppScreen>
    );
  }

  const workflows = Array.isArray(workflowsQ.data)
    ? workflowsQ.data
    : workflowsQ.data?.workflows ?? workflowsQ.data?.items ?? [];
  const approvals = Array.isArray(approvalsQ.data)
    ? approvalsQ.data
    : approvalsQ.data?.approvals ?? approvalsQ.data?.items ?? [];
  const execs = Array.isArray(execsQ.data)
    ? execsQ.data
    : execsQ.data?.executions ?? execsQ.data?.items ?? [];
  const dlq = deadLettersQ.data?.deadLetters ?? deadLettersQ.data?.items ?? [];

  const stats = Object.entries(analyticsQ.data ?? {}).filter(([, v]) => typeof v === "number" || typeof v === "string");

  return (
    <AppScreen
      refreshing={analyticsQ.isRefetching || workflowsQ.isRefetching}
      onRefresh={() => {
        void analyticsQ.refetch();
        void workflowsQ.refetch();
      }}
      header={<AppHeader title={t("Automation")} subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {[
          { k: "OVERVIEW", label: "Overview" },
          { k: "WORKFLOWS", label: "Workflows" },
          { k: "TEMPLATES", label: t("Templates") },
          { k: "APPROVALS", label: t("Approvals") },
          { k: "RUNS", label: "Runs & Failures" },
          { k: "GOVERNANCE", label: "Schedules" },
        ].map((item) => (
          <FilterChip
            key={item.k}
            label={item.label}
            selected={tab === item.k}
            onPress={() => setTab(item.k as typeof tab)}
          />
        ))}
      </ScrollView>

      {tab === "OVERVIEW" ? (
        <View style={{ gap: spacing.md }}>
          {analyticsQ.isLoading ? (
            <ListSkeleton rows={4} />
          ) : analyticsQ.isError ? (
            <ApiQueryErrorState
              error={analyticsQ.error}
              onRetry={() => void analyticsQ.refetch()}
              onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
            />
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {stats.slice(0, 6).map(([k, v]) => (
                <View key={k} style={{ flexGrow: 1, flexBasis: "46%" }}>
                  <MetricTile label={k.replace(/([A-Z])/g, " $1").trim()} value={String(v)} />
                </View>
              ))}
            </View>
          )}
          <SectionHeader title="Configured Workflows" actionLabel="See All" onActionPress={() => setTab("WORKFLOWS")} />
          {workflows.length === 0 ? (
            <EmptyState title="No automation workflows configured" />
          ) : (
            <SurfaceGroup>
              {workflows.slice(0, 5).map((wf, idx, arr) => (
                <ListRow
                  key={wf.id}
                  title={wf.name}
                  subtitle={wf.triggerType ?? wf.description ?? undefined}
                  leading={<Workflow size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    <StatusIndicator
                      label={wf.status}
                      tone={wf.status === "ACTIVE" ? "success" : "neutral"}
                      showIcon={false}
                    />
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "WORKFLOWS" ? (
        workflows.length === 0 ? (
          <EmptyState title="No workflows found" />
        ) : (
          <SurfaceGroup>
            {workflows.map((wf, idx, arr) => (
              <ListRow
                key={wf.id}
                title={wf.name}
                subtitle={[wf.status, wf.triggerType].filter(Boolean).join(" • ")}
                trailing={
                  caps.canManageAutomation ? (
                    <View style={{ flexDirection: "row", gap: spacing.xs }}>
                      {wf.status !== "ACTIVE" ? (
                        <AppButton
                          label="Activate"
                          variant="secondary"
                          compact
                          onPress={() =>
                            setConfirmOp({
                              label: `Activate workflow "${wf.name}"?`,
                              run: () => mobileApi.post(`/api/v1/school/automation/workflows/${wf.id}/activate`, {}),
                            })
                          }
                          icon={<Play size={12} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                        />
                      ) : (
                        <AppButton
                          label="Pause"
                          variant="outline"
                          compact
                          onPress={() =>
                            setConfirmOp({
                              label: `Pause workflow "${wf.name}"?`,
                              run: () => mobileApi.post(`/api/v1/school/automation/workflows/${wf.id}/pause`, {}),
                            })
                          }
                          icon={<Pause size={12} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
                        />
                      )}
                    </View>
                  ) : (
                    <StatusIndicator label={wf.status} tone="info" showIcon={false} />
                  )
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "TEMPLATES" ? (
        (templatesQ.data?.templates ?? []).length === 0 ? (
          <EmptyState title="No automation templates available" />
        ) : (
          <SurfaceGroup>
            {(templatesQ.data?.templates ?? []).map((tpl, idx, arr) => (
              <ListRow
                key={tpl.id}
                title={tpl.name}
                subtitle={tpl.description}
                trailing={
                  <AppButton
                    label="Install"
                    variant="secondary"
                    compact
                    onPress={() =>
                      setConfirmOp({
                        label: `Install template "${tpl.name}"?`,
                        run: () => mobileApi.post(`/api/v1/school/automation/templates/${tpl.id}/install`, {}),
                      })
                    }
                  />
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "APPROVALS" ? (
        approvals.length === 0 ? (
          <EmptyState title="No workflow approvals pending" />
        ) : (
          <SurfaceGroup>
            {approvals.map((ap, idx, arr) => (
              <ListRow
                key={ap.id}
                title={ap.workflowName ?? "Workflow Step"}
                subtitle={ap.summary ?? ap.status}
                trailing={
                  ap.status === "PENDING" ? (
                    <View style={{ flexDirection: "row", gap: spacing.xs }}>
                      <AppButton
                        label="Approve"
                        variant="secondary"
                        compact
                        onPress={() =>
                          setConfirmOp({
                            label: "Approve workflow execution?",
                            run: () => mobileApi.post(`/api/v1/school/automation/approvals/${ap.id}/approve`, {}),
                          })
                        }
                        icon={<Check size={13} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                      />
                      <AppButton
                        label="Reject"
                        variant="outline"
                        compact
                        onPress={() =>
                          setConfirmOp({
                            label: "Reject workflow execution?",
                            run: () => mobileApi.post(`/api/v1/school/automation/approvals/${ap.id}/reject`, {}),
                          })
                        }
                        icon={<X size={13} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
                      />
                    </View>
                  ) : (
                    <StatusIndicator label={ap.status} tone="info" showIcon={false} />
                  )
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "RUNS" ? (
        <View style={{ gap: spacing.lg }}>
          <SectionHeader title="Recent Executions" />
          {execs.length === 0 ? (
            <EmptyState title="No execution logs recorded" />
          ) : (
            <SurfaceGroup>
              {execs.slice(0, 20).map((ex, idx, arr) => (
                <ListRow
                  key={ex.id}
                  title={ex.workflowName ?? `Execution ${ex.id.slice(0, 8)}`}
                  subtitle={[ex.status, ex.startedAt?.slice(0, 16)].filter(Boolean).join(" • ")}
                  trailing={
                    ex.status === "FAILED" ? (
                      <AppButton
                        label="Retry"
                        compact
                        onPress={() =>
                          setConfirmOp({
                            label: "Retry failed execution?",
                            run: () => mobileApi.post(`/api/v1/school/automation/executions/${ex.id}/retry`, {}),
                          })
                        }
                      />
                    ) : (
                      <StatusIndicator label={ex.status} tone="success" showIcon={false} />
                    )
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}

          <SectionHeader title="Failed & Dead Letters" />
          {dlq.length === 0 ? (
            <EmptyState title="No dead-letter failures" />
          ) : (
            <SurfaceGroup>
              {dlq.slice(0, 15).map((d, idx, arr) => (
                <ListRow
                  key={d.id}
                  title={d.workflowName ?? "Dead Letter"}
                  subtitle={d.errorMessage ?? d.status}
                  leading={<AlertTriangle size={16} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "GOVERNANCE" ? (
        (schedulesQ.data?.schedules ?? []).length === 0 ? (
          <EmptyState title="No scheduled triggers configured" />
        ) : (
          <SurfaceGroup>
            {(schedulesQ.data?.schedules ?? []).map((sc, idx, arr) => (
              <ListRow
                key={sc.id}
                title={sc.name ?? "Trigger Schedule"}
                subtitle={sc.cronExpression}
                trailing={
                  <StatusIndicator
                    label={sc.enabled === false ? "Paused" : "Active"}
                    tone={sc.enabled === false ? "neutral" : "success"}
                    showIcon={false}
                  />
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      <ConfirmationDialog
        visible={Boolean(confirmOp)}
        title="Confirm Automation Action"
        message={confirmOp?.label ?? ""}
        busy={actionM.isPending}
        onConfirm={() => actionM.mutate()}
        onCancel={() => setConfirmOp(null)}
      />
    </AppScreen>
  );
}
