import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { ApprovalCard } from "@/components/cards/domain-cards";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface LeaveAppRow {
  id: string;
  applicantKind?: string;
  applicantName?: string | null;
  startDate: string;
  endDate: string;
  generalReason?: string | null;
  status: string;
}

interface CorrectionRow {
  id: string;
  targetDomain: string;
  attendanceDate: string;
  requestedStatus: string;
  reason: string;
  status: string;
}

interface PendingTaskRow {
  id: string;
  category: string;
  title: string;
  description: string;
  priority: "HIGH" | "NORMAL" | string;
  actionHref: string;
  actionLabel: string;
  createdAt: string | null;
}

const PENDING_LEAVE_STATUSES = new Set(["PENDING_APPROVAL", "SUBMITTED", "PENDING"]);

export function ApprovalsWorkspaceScreen({ mode }: { mode: "ADMIN" | "PRINCIPAL" }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const caps = useMobileCapabilities();

  const [statusTab, setStatusTab] = useState<"PENDING" | "COMPLETED">("PENDING");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "LEAVE" | "ATTENDANCE" | "TASKS">("ALL");
  const [pendingConfirm, setPendingConfirm] = useState<{
    kind: "LEAVE" | "ATTENDANCE_CORRECTION";
    id: string;
    action: "APPROVE" | "REJECT";
    label: string;
    remarks?: string;
  } | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<{
    kind: "LEAVE" | "ATTENDANCE_CORRECTION";
    id: string;
    category: string;
    title: string;
    requester: string;
    dateLabel: string;
    status: string;
    summary: string;
    canDecide: boolean;
  } | null>(null);
  const [remarksInput, setRemarksInput] = useState("");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const leaveQ = useQuery({
    queryKey: ["leadership-leaves", schoolId, branchId, epoch],
    queryFn: () =>
      mobileApi.get<{ items?: LeaveAppRow[]; applications?: LeaveAppRow[] }>(
        "/api/v1/school/leave/applications",
      ),
    enabled: caps.canViewLeaveApprovals,
  });

  const correctionsQ = useQuery({
    queryKey: ["leadership-corrections", schoolId, branchId, epoch],
    queryFn: () =>
      mobileApi.get<{ items?: CorrectionRow[]; requests?: CorrectionRow[] }>(
        "/api/v1/school/attendance/corrections",
      ),
    enabled: caps.canViewAttendanceCorrections,
  });

  const tasksQ = useQuery({
    queryKey: ["leadership-tasks-inbox", schoolId, branchId, epoch],
    queryFn: () =>
      mobileApi.get<{ items?: PendingTaskRow[] }>("/api/v1/school/tasks"),
    enabled: caps.canViewApprovals,
  });

  const executeDecision = useMutation({
    mutationFn: async (target: NonNullable<typeof pendingConfirm>) => {
      const cleanRemarks = target.remarks?.trim();
      if (target.kind === "LEAVE") {
        return mobileApi.post(`/api/v1/school/leave/applications/${target.id}/decide`, {
          action: target.action,
          ...(cleanRemarks ? { comments: cleanRemarks } : {}),
        });
      }
      return mobileApi.post(`/api/v1/school/attendance/corrections/${target.id}/decide`, {
        action: target.action,
        ...(cleanRemarks ? { reviewNotes: cleanRemarks } : {}),
      });
    },
    onSuccess: () => {
      setNotice({ text: "Decision recorded.", tone: "success" });
      setPendingConfirm(null);
      setSelectedDetail(null);
      setRemarksInput("");
      void queryClient.invalidateQueries({ queryKey: ["leadership-leaves"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-corrections"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-tasks-inbox"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-dashboard"] });
    },
    onError: (err) => {
      setNotice({ text: t(toConciseErrorMessage(err, "Could not process approval.")), tone: "error" });
      setPendingConfirm(null);
    },
  });

  const taskItems = useMemo(() => {
    const raw = tasksQ.data?.items ?? [];
    // Filter out raw leave/correction duplicates shown with inline decision buttons above, and hide subscription tasks from Principal
    return raw.filter((item) => {
      if (item.category === "LEAVE_APPROVAL") return false;
      if (mode === "PRINCIPAL" && item.category === "SUBSCRIPTION_RENEWAL") return false;
      return true;
    });
  }, [tasksQ.data, mode]);

  if (!caps.canViewApprovals) {
    return (
      <AppScreen header={<AppHeader title={mode === "ADMIN" ? t("Tasks") : t("Approvals")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const leaveList = leaveQ.data?.items ?? leaveQ.data?.applications ?? [];
  const correctionList = correctionsQ.data?.items ?? correctionsQ.data?.requests ?? [];

  const leaves =
    categoryFilter === "ATTENDANCE" || categoryFilter === "TASKS"
      ? []
      : leaveList.filter((a) =>
          statusTab === "PENDING"
            ? PENDING_LEAVE_STATUSES.has(a.status)
            : !PENDING_LEAVE_STATUSES.has(a.status),
        );
  const corrections =
    categoryFilter === "LEAVE" || categoryFilter === "TASKS"
      ? []
      : correctionList.filter((c) =>
          statusTab === "PENDING" ? c.status === "PENDING" : c.status !== "PENDING",
        );
  const otherTasks =
    statusTab === "COMPLETED" || categoryFilter === "LEAVE" || categoryFilter === "ATTENDANCE"
      ? []
      : taskItems;

  const isLoading =
    (caps.canViewLeaveApprovals && leaveQ.isLoading) ||
    (caps.canViewAttendanceCorrections && correctionsQ.isLoading);
  const allAuthorizedErrored =
    (!caps.canViewLeaveApprovals || leaveQ.isError) &&
    (!caps.canViewAttendanceCorrections || correctionsQ.isError) &&
    tasksQ.isError;
  const primaryError = leaveQ.error ?? correctionsQ.error ?? tasksQ.error;

  const navigateForTask = (task: PendingTaskRow) => {
    if (task.category === "ADMISSION_REVIEW" && task.id.startsWith("admission:")) {
      const admissionId = task.id.replace("admission:", "");
      router.push({ pathname: "/(leadership)/admissions/[id]", params: { id: admissionId } } as never);
      return;
    }
    if (task.id.startsWith("placement:") && caps.canViewStudents) {
      const studentId = task.id.replace("placement:", "");
      router.push({ pathname: "/(leadership)/students/[id]", params: { id: studentId } } as never);
      return;
    }
    if (task.category === "ATTENDANCE_SUBMISSION" && caps.canViewAttendance) {
      router.push("/(leadership)/attendance" as never);
      return;
    }
    if (task.category === "SUPPORT_RESPONSE" && caps.canViewSupport) {
      router.push("/(leadership)/support" as never);
    }
  };

  return (
    <AppScreen
      refreshing={leaveQ.isRefetching || correctionsQ.isRefetching || tasksQ.isRefetching}
      onRefresh={() => {
        if (caps.canViewLeaveApprovals) void leaveQ.refetch();
        if (caps.canViewAttendanceCorrections) void correctionsQ.refetch();
        void tasksQ.refetch();
      }}
      header={<AppHeader title={mode === "ADMIN" ? t("Tasks") : t("Approvals")} />}
    >
      <SegmentedControl
        value={statusTab}
        onChange={setStatusTab}
        options={[
          { value: "PENDING", label: "Pending" },
          { value: "COMPLETED", label: "Completed" },
        ]}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {[
          { key: "ALL" as const, label: t("All") },
          { key: "LEAVE" as const, label: t("Leave") },
          { key: "ATTENDANCE" as const, label: t("Attendance") },
          ...(statusTab === "PENDING" ? [{ key: "TASKS" as const, label: t("Tasks") }] : []),
        ].map((chip) => (
          <FilterChip
            key={chip.key}
            label={chip.label}
            selected={categoryFilter === chip.key}
            onPress={() => setCategoryFilter(chip.key)}
          />
        ))}
      </ScrollView>

      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      {isLoading ? (
        <ListSkeleton rows={5} rowHeight={64} />
      ) : allAuthorizedErrored ? (
        <ApiQueryErrorState
          error={primaryError}
          onRetry={() => {
            if (caps.canViewLeaveApprovals) void leaveQ.refetch();
            if (caps.canViewAttendanceCorrections) void correctionsQ.refetch();
            void tasksQ.refetch();
          }}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : leaves.length === 0 && corrections.length === 0 && otherTasks.length === 0 ? (
        <EmptyState title={statusTab === "PENDING" ? t("No pending approvals") : "No completed history yet"} />
      ) : (
        <View style={{ gap: spacing.md }}>
          {leaveQ.isError ? (
            <Toast message={t(toConciseErrorMessage(leaveQ.error))} tone="warning" />
          ) : null}
          {correctionsQ.isError ? (
            <Toast message={t(toConciseErrorMessage(correctionsQ.error))} tone="warning" />
          ) : null}

          {leaves.map((l) => (
            <ApprovalCard
              key={l.id}
              category={l.applicantKind === "STUDENT" ? "Student Leave" : "Employee Leave"}
              title={l.applicantName ?? `${l.applicantKind ?? "Member"} Leave`}
              requesterName={`${l.startDate.slice(0, 10)} – ${l.endDate.slice(0, 10)}`}
              submittedAt={l.status}
              summary={l.generalReason ?? ""}
              busy={executeDecision.isPending}
              onPress={() => {
                setRemarksInput("");
                setSelectedDetail({
                  kind: "LEAVE",
                  id: l.id,
                  category: l.applicantKind === "STUDENT" ? "Student Leave" : "Employee Leave",
                  title: l.applicantName ?? `${l.applicantKind ?? "Member"} Leave`,
                  requester: l.applicantName ?? l.applicantKind ?? "Member",
                  dateLabel: `${l.startDate.slice(0, 10)} to ${l.endDate.slice(0, 10)}`,
                  status: l.status,
                  summary: l.generalReason ?? "No extra remarks provided.",
                  canDecide: statusTab === "PENDING" && caps.canDecideLeave,
                });
              }}
              onApprove={
                statusTab === "PENDING" && caps.canDecideLeave
                  ? () =>
                      setPendingConfirm({
                        kind: "LEAVE",
                        id: l.id,
                        action: "APPROVE",
                        label: `Approve leave for ${l.startDate.slice(0, 10)} to ${l.endDate.slice(0, 10)}?`,
                      })
                  : undefined
              }
              onReject={
                statusTab === "PENDING" && caps.canDecideLeave
                  ? () => {
                      setRemarksInput("");
                      setSelectedDetail({
                        kind: "LEAVE",
                        id: l.id,
                        category: l.applicantKind === "STUDENT" ? "Student Leave" : "Employee Leave",
                        title: l.applicantName ?? `${l.applicantKind ?? "Member"} Leave`,
                        requester: l.applicantName ?? l.applicantKind ?? "Member",
                        dateLabel: `${l.startDate.slice(0, 10)} to ${l.endDate.slice(0, 10)}`,
                        status: l.status,
                        summary: l.generalReason ?? "No extra remarks provided.",
                        canDecide: true,
                      });
                    }
                  : undefined
              }
            />
          ))}

          {corrections.map((c) => (
            <ApprovalCard
              key={c.id}
              category="Attendance Correction"
              title={`${c.targetDomain} (${c.attendanceDate.slice(0, 10)})`}
              requesterName={`Requested: ${c.requestedStatus}`}
              submittedAt={c.status}
              summary={c.reason}
              busy={executeDecision.isPending}
              onPress={() => {
                setRemarksInput("");
                setSelectedDetail({
                  kind: "ATTENDANCE_CORRECTION",
                  id: c.id,
                  category: "Attendance Correction",
                  title: `${c.targetDomain} (${c.attendanceDate.slice(0, 10)})`,
                  requester: `Requested status: ${c.requestedStatus}`,
                  dateLabel: c.attendanceDate.slice(0, 10),
                  status: c.status,
                  summary: c.reason,
                  canDecide: statusTab === "PENDING" && caps.canDecideAttendanceCorrections,
                });
              }}
              onApprove={
                statusTab === "PENDING" && caps.canDecideAttendanceCorrections
                  ? () =>
                      setPendingConfirm({
                        kind: "ATTENDANCE_CORRECTION",
                        id: c.id,
                        action: "APPROVE",
                        label: `Approve attendance change to ${c.requestedStatus}?`,
                      })
                  : undefined
              }
              onReject={
                statusTab === "PENDING" && caps.canDecideAttendanceCorrections
                  ? () => {
                      setRemarksInput("");
                      setSelectedDetail({
                        kind: "ATTENDANCE_CORRECTION",
                        id: c.id,
                        category: "Attendance Correction",
                        title: `${c.targetDomain} (${c.attendanceDate.slice(0, 10)})`,
                        requester: `Requested status: ${c.requestedStatus}`,
                        dateLabel: c.attendanceDate.slice(0, 10),
                        status: c.status,
                        summary: c.reason,
                        canDecide: true,
                      });
                    }
                  : undefined
              }
            />
          ))}

          {otherTasks.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <SectionHeader title={t("Tasks")} />
              <SurfaceGroup>
                {otherTasks.map((task, idx, arr) => (
                  <ListRow
                    key={task.id}
                    title={task.title}
                    subtitle={task.description}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => navigateForTask(task)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}

      <BottomSheet
        visible={Boolean(selectedDetail)}
        title={selectedDetail?.category ?? "Request Details"}
        onClose={() => setSelectedDetail(null)}
      >
        {selectedDetail ? (
          <View style={{ gap: spacing.md }}>
            <View style={{ gap: spacing.xs }}>
              <AppText variant="sectionTitle">{selectedDetail.title}</AppText>
              <StatusIndicator label={selectedDetail.status.replace(/_/g, " ")} tone="accent" />
            </View>
            <SurfaceGroup>
              <ListRow title="Requester" subtitle={selectedDetail.requester} showDivider />
              <ListRow title="Period / Date" subtitle={selectedDetail.dateLabel} />
            </SurfaceGroup>
            <View style={{ gap: spacing.xs }}>
              <AppText variant="meta" tone="secondary">
                {selectedDetail.summary}
              </AppText>
            </View>
            {selectedDetail.canDecide ? (
              <View style={{ gap: spacing.sm }}>
                <TextInputField
                  label="Review remarks"
                  value={remarksInput}
                  onChangeText={setRemarksInput}
                  placeholder="Optional on approval; recommended if rejecting"
                  multiline
                />
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={t("Reject")}
                      variant="danger"
                      disabled={executeDecision.isPending}
                      onPress={() => {
                        if (!remarksInput.trim()) {
                          setNotice({ text: "Please enter remarks before rejecting.", tone: "error" });
                          return;
                        }
                        setPendingConfirm({
                          kind: selectedDetail.kind,
                          id: selectedDetail.id,
                          action: "REJECT",
                          label: `Reject "${selectedDetail.title}"?`,
                          remarks: remarksInput,
                        });
                      }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={t("Approve")}
                      loading={executeDecision.isPending}
                      disabled={executeDecision.isPending}
                      onPress={() =>
                        setPendingConfirm({
                          kind: selectedDetail.kind,
                          id: selectedDetail.id,
                          action: "APPROVE",
                          label: `Approve "${selectedDetail.title}"?`,
                          remarks: remarksInput,
                        })
                      }
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(pendingConfirm)}
        title={pendingConfirm?.action === "REJECT" ? "Reject Request" : "Approve Request"}
        message={pendingConfirm?.label ?? ""}
        confirmLabel={pendingConfirm?.action === "REJECT" ? t("Reject") : t("Approve")}
        cancelLabel={t("Cancel")}
        destructive={pendingConfirm?.action === "REJECT"}
        busy={executeDecision.isPending}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          if (pendingConfirm && !executeDecision.isPending) {
            executeDecision.mutate(pendingConfirm);
          }
        }}
      />
    </AppScreen>
  );
}
