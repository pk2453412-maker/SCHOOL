import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  AppText,
  EmptyState,
  ListRow,
  ListSkeleton,
  MetricTile,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { formatMinorMoney } from "@/features/accountant/accountant-api";
import { useHrLocale } from "@/features/hr/hr-locale";
import { useAuthStore } from "@/stores/auth.store";

interface PayrollPeriod { id: string; name?: string; startDate: string; endDate: string; status?: string; }
interface PayrollEntry { id: string; netPayMinor?: string | number; grossPayMinor?: string | number; }
interface PayrollRun {
  id: string;
  status: string;
  period?: PayrollPeriod | null;
  entries?: PayrollEntry[];
  createdAt?: string;
  netPayMinor?: string | number;
  grossPayMinor?: string | number;
}
interface PayrollResponse { currency: string; periods: PayrollPeriod[]; runs: PayrollRun[]; }

export default function PayrollScreen() {
  const { spacing } = useAppTheme();
  const { t, language } = useHrLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const queryClient = useQueryClient();
  const permissions = new Set(bootstrap?.capabilities.permissions ?? []);
  const canApprove = permissions.has("school.payroll.approve") || permissions.has("payroll.approve");
  const canGenerate = permissions.has("school.payroll.generate_payslips") || permissions.has("payroll.process");
  const canReview = permissions.has("school.payroll.review") || canApprove;
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const q = useQuery({
    queryKey: ["leadership-payroll", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<PayrollResponse>("/api/v1/school/payroll/periods", { signal }),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["leadership-payroll"] });
    void queryClient.invalidateQueries({ queryKey: ["employee-payslips"] });
  };
  const actionM = useMutation({
    mutationFn: ({ runId, action }: { runId: string; action: "REVIEW" | "APPROVE" | "PAYSLIPS" }) =>
      action === "PAYSLIPS"
        ? mobileApi.post("/api/v1/school/payroll/payslips", { runId })
        : mobileApi.post(`/api/v1/school/payroll/runs/${encodeURIComponent(runId)}/approve`, { action }),
    onSuccess: (_res, vars) => {
      setToast({ text: vars.action === "PAYSLIPS" ? "Payslips generated." : `Payroll run ${vars.action.toLowerCase()} recorded.`, tone: "success" });
      refresh();
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const periods = q.data?.periods ?? [];
  const runs = q.data?.runs ?? [];
  const currency = q.data?.currency ?? "INR";
  const fmt = (minor?: string | number | bigint | null) => formatMinorMoney(minor, currency, language);
  const sumMinor = (entries?: PayrollEntry[]): bigint =>
    (entries ?? []).reduce((acc, entry) => {
      try {
        return acc + BigInt(String(entry.netPayMinor ?? "0"));
      } catch {
        return acc;
      }
    }, 0n);

  return (
    <AppScreen
      header={<ScreenHeader title={t("Payroll")} showBack />}
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}
      {q.isLoading ? <ListSkeleton rows={4} /> : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile label="Periods" value={periods.length} hint="Configured payroll periods" tone="accent" />
            <MetricTile label="Runs" value={runs.length} hint={`${runs.filter((r) => r.status === "DRAFT").length} draft`} tone="primary" />
          </View>

          <View style={{ gap: spacing.sm }}>
            <AppText variant="micro" tone="secondary">PAYROLL RUNS</AppText>
            {runs.length === 0 ? <EmptyState title="No payroll runs yet" /> : (
              <SurfaceGroup>
                {runs.map((run, idx, arr) => {
                  const totalNet = run.netPayMinor ?? sumMinor(run.entries);
                  return (
                    <ListRow
                      key={run.id}
                      title={`${run.period?.name ?? "Payroll"} · ${run.status}`}
                      subtitle={`Net ${fmt(totalNet)} • ${run.entries?.length ?? 0} employees${run.createdAt ? ` • ${run.createdAt.slice(0, 10)}` : ""}`}
                      trailing={
                        <View style={{ alignItems: "flex-end", gap: 4 }}>
                          <StatusIndicator label={run.status} tone={run.status === "APPROVED" || run.status === "POSTED" ? "success" : "warning"} showIcon={false} />
                          {canReview && (run.status === "DRAFT" || run.status === "REVIEW") ? (
                            <AppButton label="Review" compact variant="outline" loading={actionM.isPending} disabled={actionM.isPending} onPress={() => actionM.mutate({ runId: run.id, action: "REVIEW" })} />
                          ) : null}
                          {canApprove && run.status === "REVIEWED" ? (
                            <AppButton label="Approve" compact loading={actionM.isPending} disabled={actionM.isPending} onPress={() => actionM.mutate({ runId: run.id, action: "APPROVE" })} />
                          ) : null}
                          {canGenerate && (run.status === "APPROVED" || run.status === "LOCKED") ? (
                            <AppButton label="Payslips" compact variant="outline" loading={actionM.isPending} disabled={actionM.isPending} onPress={() => actionM.mutate({ runId: run.id, action: "PAYSLIPS" })} />
                          ) : null}
                        </View>
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  );
                })}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <AppText variant="micro" tone="secondary">PAYROLL PERIODS</AppText>
            {periods.length === 0 ? <EmptyState title="No payroll periods" /> : (
              <SurfaceGroup>
                {periods.map((period, idx, arr) => (
                  <ListRow
                    key={period.id}
                    title={period.name ?? `${period.startDate.slice(0, 10)} to ${period.endDate.slice(0, 10)}`}
                    subtitle={`${period.startDate.slice(0, 10)} – ${period.endDate.slice(0, 10)}`}
                    trailing={<StatusIndicator label={period.status ?? "OPEN"} tone="info" showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
          <AppText variant="micro" tone="secondary">
            Salary disbursement stays in the web ERP so payments require the full maker-checker workflow.
          </AppText>
        </View>
      )}
    </AppScreen>
  );
}
