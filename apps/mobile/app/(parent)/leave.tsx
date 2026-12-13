import React, { useState } from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { LeaveRequestForm } from "@/components/forms/learning-attendance-widgets";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import { AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function ParentLeaveScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? null;

  const [categoryId, setCategoryId] = useState("MEDICAL");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["parent-child-leave", selectedChildId, epoch],
    queryFn: () =>
      mobileApi.get<{
        categories?: Array<{ id: string; name: string }>;
        applications?: Array<{
          id: string;
          reason: string;
          startDate: string;
          endDate: string;
          status: string;
        }>;
      }>(
        buildQueryPath("/api/v1/school/self-service/parent/leave", { studentId: selectedChildId }),
      ),
    enabled: Boolean(selectedChildId),
  });

  const submitLeave = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/self-service/parent/leave", {
        studentId: selectedChildId,
        leaveTypeId: categoryId,
        startDate,
        endDate,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      setReason("");
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["parent-child-leave"] });
    },
    onError: (err) => {
      setFormError(err instanceof MobileApiError ? err.message : "Could not submit leave request.");
    },
  });

  const categories = query.data?.categories?.length
    ? query.data.categories
    : [
        { id: "MEDICAL", name: "Medical Leave" },
        { id: "FAMILY", name: "Family Event" },
        { id: "OTHER", name: "Other" },
      ];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title="Student Leave Requests" subtitle={activeChild?.fullName} showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      {!activeChild ? (
        <AppEmptyState
          title="No verified child selected"
          description="Select a verified child above to view or submit school leave applications."
        />
      ) : (
        <View style={{ gap: 14 }}>
          <LeaveRequestForm
            categories={categories}
            selectedCategoryId={categoryId}
            onSelectCategory={setCategoryId}
            startDate={startDate}
            onChangeStartDate={setStartDate}
            endDate={endDate}
            onChangeEndDate={setEndDate}
            reason={reason}
            onChangeReason={setReason}
            onSubmit={() => {
              if (!reason.trim()) {
                setFormError("Provide a reason for review.");
                return;
              }
              submitLeave.mutate();
            }}
            submitting={submitLeave.isPending}
            error={formError}
          />

          <AppCard title="Leave Request History" subtitle="Decisions require teacher/admin approval">
            {query.isLoading ? (
              <AppSkeleton lines={3} height={36} />
            ) : query.isError ? (
              <AppErrorState message="Could not load leave applications." />
            ) : !(query.data?.applications?.length ?? 0) ? (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                No leave requests submitted for this student yet.
              </Text>
            ) : (
              <View style={{ gap: 8 }}>
                {query.data!.applications!.map((app) => (
                  <AppCard
                    key={app.id}
                    title={`${app.startDate.slice(0, 10)} to ${app.endDate.slice(0, 10)}`}
                    subtitle={`Status: ${app.status}`}
                  >
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>{app.reason}</Text>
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
