import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { LeaveRequestForm } from "@/components/forms/learning-attendance-widgets";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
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
import { useAuthStore } from "@/stores/auth.store";

export default function ParentLeaveScreen() {
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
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
  const [toast, setToast] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["parent-child-leave", selectedChildId, epoch],
    queryFn: ({ signal }) =>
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
        { signal },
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
      setToast("Leave request submitted.");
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

  const apps = query.data?.applications ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title="Leave requests" subtitle={activeChild?.fullName} showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      <Toast message={toast} tone="success" onDismiss={() => setToast(null)} />

      {!activeChild ? (
        <EmptyState title="Select a student above" />
      ) : (
        <View style={{ gap: spacing.lg }}>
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
                setFormError("Enter a reason for review.");
                return;
              }
              submitLeave.mutate();
            }}
            submitting={submitLeave.isPending}
            error={formError}
          />

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="History" />
            {query.isLoading ? (
              <ListSkeleton rows={3} />
            ) : query.isError ? (
              <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
            ) : apps.length === 0 ? (
              <EmptyState title="No leave requests submitted" />
            ) : (
              <SurfaceGroup>
                {apps.map((app, idx) => (
                  <ListRow
                    key={app.id}
                    title={`${app.startDate.slice(0, 10)} – ${app.endDate.slice(0, 10)}`}
                    subtitle={app.reason}
                    trailing={
                      <StatusIndicator
                        label={app.status}
                        tone={app.status === "APPROVED" ? "success" : app.status === "REJECTED" ? "error" : "warning"}
                        showIcon={false}
                      />
                    }
                    showDivider={idx < apps.length - 1}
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
