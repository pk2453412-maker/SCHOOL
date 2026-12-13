import React, { useState } from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { LeaveRequestForm } from "@/components/forms/learning-attendance-widgets";
import { AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function EmployeeLeaveScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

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
      void queryClient.invalidateQueries({ queryKey: ["employee-leave"] });
      void queryClient.invalidateQueries({ queryKey: ["employee-dashboard"] });
    },
    onError: (err) => {
      setFormError(err instanceof MobileApiError || err instanceof Error ? err.message : "Could not submit leave.");
    },
  });

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title={t("Leave")} subtitle="Leave balances & applications" />}
    >
      {query.isLoading ? (
        <AppSkeleton lines={4} height={42} />
      ) : query.isError ? (
        <AppErrorState message="Could not load employee leave overview." onRetry={() => void query.refetch()} />
      ) : (
        <View style={{ gap: 14 }}>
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
                setFormError("Provide a reason before submitting.");
                return;
              }
              submitLeave.mutate();
            }}
            submitting={submitLeave.isPending}
            error={formError}
          />

          <AppCard title="Submitted Leave Applications">
            {(query.data?.applications ?? []).length === 0 ? (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>No leave requests found.</Text>
            ) : (
              <View style={{ gap: 8 }}>
                {query.data!.applications.map((app) => (
                  <AppCard
                    key={app.id}
                    title={`${app.startDate.slice(0, 10)} to ${app.endDate.slice(0, 10)}`}
                    subtitle={`Status: ${app.status}`}
                  >
                    {app.generalReason ? (
                      <Text style={{ fontSize: 12, color: colors.textSecondary }}>{app.generalReason}</Text>
                    ) : null}
                  </AppCard>
                ))}
              </View>
            )}
          </AppCard>
        </View>
      )}
    </AppScreen>
  );
}
