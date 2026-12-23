import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Lock, Plus, ShieldCheck, Unlock, X } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { shareExportTextFile } from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface CorrectionRow {
  id: string;
  targetDomain: string;
  attendanceDate: string;
  requestedStatus: string;
  reason: string;
  status: string;
}

interface LockPeriodRow {
  id: string;
  periodLabel?: string;
  yearMonth?: string;
  status: string;
}

interface PolicyRow {
  id: string;
  name: string;
  graceMinutes?: number;
  isDefault?: boolean;
}

interface ShiftRow {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
}

export default function PrincipalAttendanceOpsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"CORRECTIONS" | "POLICIES" | "REPORTS">("CORRECTIONS");
  const [shiftSheetOpen, setShiftSheetOpen] = useState(false);
  const [shiftName, setShiftName] = useState("");
  const [shiftStart, setShiftStart] = useState("08:00");
  const [shiftEnd, setShiftEnd] = useState("14:00");
  const [finalizeMonth, setFinalizeMonth] = useState(new Date().toISOString().slice(0, 7));
  const [confirmAction, setConfirmAction] = useState<{
    kind: "CORRECTION" | "FINALIZE" | "REOPEN";
    id?: string;
    decision?: "APPROVE" | "REJECT";
    label: string;
  } | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const correctionsQ = useQuery({
    queryKey: ["principal-att-corrections", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAttendance && tab === "CORRECTIONS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: CorrectionRow[]; corrections?: CorrectionRow[] }>(
        "/api/v1/school/attendance/corrections",
        { signal },
      ),
  });

  const periodsQ = useQuery({
    queryKey: ["principal-att-periods", schoolId, branchId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAttendance && tab === "CORRECTIONS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ periods?: LockPeriodRow[] }>("/api/v1/school/attendance/periods", { signal }),
  });

  const policiesQ = useQuery({
    queryKey: ["principal-att-policies", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAttendance && tab === "POLICIES",
    queryFn: ({ signal }) =>
      mobileApi.get<{ policies?: PolicyRow[] }>("/api/v1/school/attendance/policies", { signal }),
  });

  const shiftsQ = useQuery({
    queryKey: ["principal-att-shifts", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAttendance && tab === "POLICIES",
    queryFn: ({ signal }) =>
      mobileApi.get<{ shifts?: ShiftRow[] }>("/api/v1/school/attendance/shifts", { signal }),
  });

  const dashQ = useQuery({
    queryKey: ["principal-att-reports-summary", schoolId, branchId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAttendance && tab === "REPORTS",
    queryFn: ({ signal }) =>
      mobileApi.get<{
        targetDate?: string;
        studentAttendance?: { presentCount?: number; absentCount?: number; totalRecords?: number };
        staffAttendance?: { presentCount?: number; incompleteCheckoutCount?: number; totalRecords?: number };
      }>(buildQueryPath("/api/v1/school/attendance/dashboard", { branchId }), { signal }),
  });

  const decideM = useMutation({
    mutationFn: (action: NonNullable<typeof confirmAction>) => {
      if (action.kind === "CORRECTION" && action.id) {
        return mobileApi.post(`/api/v1/school/attendance/corrections/${action.id}/decide`, {
          decision: action.decision,
          remarks: `Decided by Principal (${action.decision})`,
        });
      }
      if (action.kind === "REOPEN" && action.id) {
        return mobileApi.post(`/api/v1/school/attendance/periods/${action.id}/reopen`, {
          reason: "Reopened by Principal for audit update",
        });
      }
      return mobileApi.post("/api/v1/school/attendance/finalize", {
        yearMonth: finalizeMonth,
        branchId,
      });
    },
    onSuccess: () => {
      setConfirmAction(null);
      setToast({ text: "Attendance operation saved.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-att-corrections"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-att-periods"] });
    },
    onError: (err) => {
      setConfirmAction(null);
      setToast({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const createShiftM = useMutation({
    mutationFn: () => {
      if (!shiftName.trim()) throw new Error("Enter shift name.");
      return mobileApi.post("/api/v1/school/attendance/shifts", {
        name: shiftName.trim(),
        startTime: shiftStart.trim(),
        endTime: shiftEnd.trim(),
      });
    },
    onSuccess: () => {
      setShiftSheetOpen(false);
      setShiftName("");
      setToast({ text: "Attendance shift created.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-att-shifts"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const exportCsvM = useMutation({
    mutationFn: async () => {
      const payload = await mobileApi.get<{ csv?: string } | string>(
        buildQueryPath("/api/v1/school/attendance/export", { yearMonth: finalizeMonth, branchId }),
      );
      const csv = typeof payload === "string" ? payload : payload?.csv ?? JSON.stringify(payload);
      await shareExportTextFile(`attendance-${finalizeMonth}.csv`, csv);
    },
    onSuccess: () => setToast({ text: "Attendance export shared.", tone: "success" }),
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  if (!caps.canViewAttendance) {
    return (
      <AppScreen header={<AppHeader title={t("Attendance")} showBack />}>
        <PermissionDeniedState />
      </AppScreen>
    );
  }

  const corrections = correctionsQ.data?.items ?? correctionsQ.data?.corrections ?? [];
  const periods = periodsQ.data?.periods ?? [];

  return (
    <AppScreen
      refreshing={correctionsQ.isRefetching || policiesQ.isRefetching || dashQ.isRefetching}
      onRefresh={() => {
        if (tab === "CORRECTIONS") {
          void correctionsQ.refetch();
          void periodsQ.refetch();
        } else if (tab === "POLICIES") {
          void policiesQ.refetch();
          void shiftsQ.refetch();
        } else {
          void dashQ.refetch();
        }
      }}
      header={<AppHeader title="Attendance Operations" subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "CORRECTIONS", label: t("Corrections & Locks") },
          { value: "POLICIES", label: t("Policies & Shifts") },
          { value: "REPORTS", label: t("Attendance Reports") },
        ]}
      />

      {tab === "CORRECTIONS" ? (
        <View style={{ gap: spacing.lg }}>
          <SectionHeader title="Correction Queue" />
          {correctionsQ.isLoading ? (
            <ListSkeleton rows={4} />
          ) : correctionsQ.isError ? (
            <ApiQueryErrorState
              error={correctionsQ.error}
              onRetry={() => void correctionsQ.refetch()}
              onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
            />
          ) : corrections.length === 0 ? (
            <EmptyState title="No pending attendance corrections" />
          ) : (
            <SurfaceGroup>
              {corrections.map((c, idx, arr) => (
                <ListRow
                  key={c.id}
                  title={`${c.targetDomain} → ${c.requestedStatus}`}
                  subtitle={`${String(c.attendanceDate).slice(0, 10)} • ${c.reason}`}
                  trailing={
                    c.status === "PENDING" && caps.canDecideAttendanceCorrections ? (
                      <View style={{ flexDirection: "row", gap: spacing.xs }}>
                        <AppButton
                          label="Approve"
                          variant="secondary"
                          compact
                          onPress={() =>
                            setConfirmAction({
                              kind: "CORRECTION",
                              id: c.id,
                              decision: "APPROVE",
                              label: "Approve correction request?",
                            })
                          }
                          icon={<Check size={13} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                        />
                        <AppButton
                          label="Reject"
                          variant="outline"
                          compact
                          onPress={() =>
                            setConfirmAction({
                              kind: "CORRECTION",
                              id: c.id,
                              decision: "REJECT",
                              label: "Reject correction request?",
                            })
                          }
                          icon={<X size={13} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
                        />
                      </View>
                    ) : (
                      <StatusIndicator
                        label={c.status}
                        tone={c.status === "APPROVED" ? "success" : "neutral"}
                        showIcon={false}
                      />
                    )
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}

          <SectionHeader title="Monthly Period Finalization" />
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.xs }}>
            <View style={{ flex: 1 }}>
              <TextInputField label="Year-Month (YYYY-MM)" value={finalizeMonth} onChangeText={setFinalizeMonth} />
            </View>
            {caps.canFinalizeAttendance ? (
              <AppButton
                label="Finalize"
                compact
                onPress={() =>
                  setConfirmAction({
                    kind: "FINALIZE",
                    label: `Finalize attendance period ${finalizeMonth}?`,
                  })
                }
                icon={<Lock size={14} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : null}
          </View>
          {periods.length > 0 ? (
            <SurfaceGroup>
              {periods.map((p, idx, arr) => (
                <ListRow
                  key={p.id}
                  title={p.periodLabel ?? p.yearMonth ?? p.id}
                  subtitle={p.status}
                  trailing={
                    p.status === "LOCKED" && caps.canFinalizeAttendance ? (
                      <AppButton
                        label="Reopen"
                        variant="outline"
                        compact
                        onPress={() =>
                          setConfirmAction({
                            kind: "REOPEN",
                            id: p.id,
                            label: "Reopen locked attendance period?",
                          })
                        }
                        icon={<Unlock size={13} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
                      />
                    ) : (
                      <StatusIndicator label={p.status} tone="info" showIcon={false} />
                    )
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          ) : null}
        </View>
      ) : null}

      {tab === "POLICIES" ? (
        <View style={{ gap: spacing.lg }}>
          <SectionHeader title="Attendance Policies" />
          {(policiesQ.data?.policies ?? []).length === 0 ? (
            <EmptyState title="No custom attendance policies" />
          ) : (
            <SurfaceGroup>
              {(policiesQ.data?.policies ?? []).map((p, idx, arr) => (
                <ListRow
                  key={p.id}
                  title={p.name}
                  subtitle={p.graceMinutes !== undefined ? `Grace window: ${p.graceMinutes} min` : undefined}
                  leading={<ShieldCheck size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={p.isDefault ? <StatusIndicator label="Default" tone="success" showIcon={false} /> : undefined}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}

          <SectionHeader
            title="Shifts"
            actionLabel={caps.canManageAttendancePolicies ? "Add Shift" : undefined}
            onActionPress={caps.canManageAttendancePolicies ? () => setShiftSheetOpen(true) : undefined}
          />
          {(shiftsQ.data?.shifts ?? []).length === 0 ? (
            <EmptyState title="No shifts configured" />
          ) : (
            <SurfaceGroup>
              {(shiftsQ.data?.shifts ?? []).map((sh, idx, arr) => (
                <ListRow
                  key={sh.id}
                  title={sh.name}
                  subtitle={`${sh.startTime} – ${sh.endTime}`}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "REPORTS" ? (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ flexGrow: 1, flexBasis: "46%" }}>
              <MetricTile
                label="Students Present"
                value={String(dashQ.data?.studentAttendance?.presentCount ?? 0)}
                tone="success"
              />
            </View>
            <View style={{ flexGrow: 1, flexBasis: "46%" }}>
              <MetricTile
                label="Students Absent"
                value={String(dashQ.data?.studentAttendance?.absentCount ?? 0)}
                tone="warning"
              />
            </View>
            <View style={{ flexGrow: 1, flexBasis: "46%" }}>
              <MetricTile
                label="Staff Present"
                value={String(dashQ.data?.staffAttendance?.presentCount ?? 0)}
                tone="accent"
              />
            </View>
            <View style={{ flexGrow: 1, flexBasis: "46%" }}>
              <MetricTile
                label="Incomplete Checkouts"
                value={String(dashQ.data?.staffAttendance?.incompleteCheckoutCount ?? 0)}
                tone="error"
              />
            </View>
          </View>
          <AppButton
            label="Export & Share Attendance CSV"
            loading={exportCsvM.isPending}
            onPress={() => exportCsvM.mutate()}
          />
        </View>
      ) : null}

      <BottomSheet visible={shiftSheetOpen} title="Add Attendance Shift" onClose={() => setShiftSheetOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField label="Shift Name" required value={shiftName} onChangeText={setShiftName} placeholder="Morning Shift" />
          <TextInputField label="Start Time" required value={shiftStart} onChangeText={setShiftStart} placeholder="08:00" />
          <TextInputField label="End Time" required value={shiftEnd} onChangeText={setShiftEnd} placeholder="14:00" />
          <AppButton
            label={t("Create")}
            loading={createShiftM.isPending}
            onPress={() => createShiftM.mutate()}
            icon={<Plus size={16} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmAction)}
        title="Confirm Attendance Action"
        message={confirmAction?.label ?? ""}
        busy={decideM.isPending}
        onConfirm={() => confirmAction && decideM.mutate(confirmAction)}
        onCancel={() => setConfirmAction(null)}
      />
    </AppScreen>
  );
}
