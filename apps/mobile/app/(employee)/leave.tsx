import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { LeaveRequestForm } from "@/components/forms/learning-attendance-widgets";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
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
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["employee-leave", epoch],
    queryFn: () =>
      mobileApi.get<{
        leaveTypes: Array<{ id: string; name: string }>;
        applications: Array<{
          id: string;
          startDate: string;
          endDate: string;
          status: string;
          generalReason?: string;
        }>;
      }>("/api/v1/school/self-service/employee/leave"),
  });

  const types = query.data?.leaveTypes ?? [];
  const effectiveTypeId = selectedTypeId || types[0]?.id || "";

  const submitLeave = useMutation({
    mutationFn: () => {
      const branchId = bootstrap?.branch.currentBranch?.id ?? bootstrap?.branch.authorizedBranches?.[0]?.id;
      const employeeId = bootstrap?.workspaces.identities.employee?.id;
      if (!branchId || !employeeId || !effectiveTypeId) {
        throw new Error("Branch, leave category, and verified employee profile are required.");
      }
      return mobileApi.post("/api/v1/school/self-service/employee/leave", {
        branchId,
        applicantKind: "EMPLOYEE",
        employeeId,
        leaveTypeId: effectiveTypeId,
        startDate,
        endDate,
        unitDuration: "FULL_DAY",
        generalReason: reason.trim(),
      });
    },
    onSuccess: () => {
      setReason("");
      setFormError(null);
      setToast("Leave request submitted.");
      void queryClient.invalidateQueries({ queryKey: ["employee-leave"] });
      void queryClient.invalidateQueries({ queryKey: ["employee-dashboard"] });
    },
    onError: (err) => {
      setFormError(err instanceof MobileApiError || err instanceof Error ? err.message : "Could not submit leave.");
    },
  });

  const applications = query.data?.applications ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Requests")} />}
    >
      <Toast message={toast} tone="success" onDismiss={() => setToast(null)} />

      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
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
                setFormError("Enter a reason before submitting.");
                return;
              }
              submitLeave.mutate();
            }}
            submitting={submitLeave.isPending}
            error={formError}
          />

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="History" />
            {applications.length === 0 ? (
              <EmptyState title="No leave requests" />
            ) : (
              <SurfaceGroup>
                {applications.map((app, idx) => (
                  <ListRow
                    key={app.id}
                    title={`${app.startDate.slice(0, 10)} – ${app.endDate.slice(0, 10)}`}
                    subtitle={app.generalReason}
                    trailing={
                      <StatusIndicator
                        label={app.status}
                        tone={app.status === "APPROVED" ? "success" : app.status === "REJECTED" ? "error" : "warning"}
                        showIcon={false}
                      />
                    }
                    showDivider={idx < applications.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
