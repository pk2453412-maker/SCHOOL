import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeaveRequestForm } from "@/components/forms/learning-attendance-widgets";
import {
  ApiQueryErrorState,
  AppScreen,
  ConfirmationDialog,
  EmptyState,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

export default function EmployeeLeaveScreen() {
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [unitDuration, setUnitDuration] = useState<"FULL_DAY" | "FIRST_HALF" | "SECOND_HALF">("FULL_DAY");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [withdrawId, setWithdrawId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["employee-leave", epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{
        leaveTypes: Array<{ id: string; name: string; allowHalfDay?: boolean }>;
        applications: Array<{
          id: string;
          leaveType?: string;
          startDate: string;
          endDate: string;
          status: string;
          reason?: string | null;
          generalReason?: string | null;
          schoolResponse?: string | null;
        }>;
      }>("/api/v1/school/self-service/employee/leave", { signal }),
  });

  const types = query.data?.leaveTypes ?? [];
  const effectiveTypeId = selectedTypeId || types[0]?.id || "";
  const selectedType = types.find((tp) => tp.id === effectiveTypeId);

  const submitLeave = useMutation({
    mutationFn: () => {
      if (!effectiveTypeId) {
        throw new Error(t("Select a leave category."));
      }
      return mobileApi.post("/api/v1/school/self-service/employee/leave", {
        leaveTypeId: effectiveTypeId,
        startDate,
        endDate,
        unitDuration: selectedType?.allowHalfDay ? unitDuration : "FULL_DAY",
        generalReason: reason.trim(),
      });
    },
    onSuccess: () => {
      setReason("");
      setFormError(null);
      setToast(t("Leave request submitted."));
      void queryClient.invalidateQueries({ queryKey: ["employee-leave"] });
      void queryClient.invalidateQueries({ queryKey: ["employee-dashboard"] });
    },
    onError: (err) => setFormError(toConciseErrorMessage(err)),
  });

  const withdrawMutation = useMutation({
    mutationFn: (applicationId: string) =>
      mobileApi.patch("/api/v1/school/self-service/employee/leave", {
        applicationId,
        action: "WITHDRAW",
      }),
    onSuccess: () => {
      setWithdrawId(null);
      setToast(t("Leave request withdrawn."));
      void queryClient.invalidateQueries({ queryKey: ["employee-leave"] });
    },
    onError: (err) => {
      setWithdrawId(null);
      setFormError(toConciseErrorMessage(err));
    },
  });

  const applications = query.data?.applications ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Leave Management")} showBack />}
    >
      {toast ? <Toast message={toast} tone="success" onDismiss={() => setToast(null)} /> : null}

      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {selectedType?.allowHalfDay ? (
            <SelectInput
              label={t("Session Duration")}
              value={unitDuration}
              options={[
                { label: t("Full Day"), value: "FULL_DAY" },
                { label: t("First Half"), value: "FIRST_HALF" },
                { label: t("Second Half"), value: "SECOND_HALF" },
              ]}
              onSelect={(v) => setUnitDuration(v as "FULL_DAY" | "FIRST_HALF" | "SECOND_HALF")}
            />
          ) : null}

          <LeaveRequestForm
            categories={types}
            selectedCategoryId={effectiveTypeId}
            onSelectCategory={setSelectedTypeId}
            startDate={startDate}
            onChangeStartDate={setStartDate}
            endDate={endDate}
            onChangeEndDate={setEndDate}
            reason={reason}
            onChangeReason={setReason}
            onSubmit={() => {
              if (!reason.trim()) {
                setFormError(t("Enter a reason before submitting."));
                return;
              }
              submitLeave.mutate();
            }}
            submitting={submitLeave.isPending}
            error={formError}
          />

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Request History")} />
            {applications.length === 0 ? (
              <EmptyState title={t("No leave requests")} />
            ) : (
              <SurfaceGroup>
                {applications.map((app, idx) => {
                  const canWithdraw =
                    app.status === "SUBMITTED" || app.status === "PENDING_APPROVAL";
                  return (
                    <ListRow
                      key={app.id}
                      title={`${app.leaveType ? `${app.leaveType} · ` : ""}${app.startDate.slice(0, 10)} – ${app.endDate.slice(0, 10)}`}
                      subtitle={[
                        app.reason ?? app.generalReason ?? "",
                        app.schoolResponse ? `${t("HR note")}: ${app.schoolResponse}` : null,
                      ]
                        .filter(Boolean)
                        .join("\n")}
                      trailing={
                        <View style={{ alignItems: "flex-end", gap: 6 }}>
                          <StatusIndicator
                            label={app.status.replace(/_/g, " ")}
                            tone={
                              app.status === "APPROVED"
                                ? "success"
                                : app.status === "REJECTED" || app.status === "CANCELLED"
                                  ? "error"
                                  : "warning"
                            }
                            showIcon={false}
                          />
                          {canWithdraw ? (
                            <SecondaryButton
                              label={t("Withdraw")}
                              compact
                              onPress={() => setWithdrawId(app.id)}
                            />
                          ) : null}
                        </View>
                      }
                      showDivider={idx < applications.length - 1}
                    />
                  );
                })}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}

      <ConfirmationDialog
        visible={Boolean(withdrawId)}
        title={t("Withdraw leave request?")}
        message={t("Your pending leave request will be cancelled.")}
        confirmLabel={t("Withdraw")}
        destructive
        busy={withdrawMutation.isPending}
        onCancel={() => setWithdrawId(null)}
        onConfirm={() => {
          if (withdrawId) withdrawMutation.mutate(withdrawId);
        }}
      />
    </AppScreen>
  );
}
