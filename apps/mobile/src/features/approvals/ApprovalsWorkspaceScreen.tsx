import React, { useMemo, useState } from "react";
import { Platform, ScrollView, View } from "react-native";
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
import {
  PrincipalHeader,
  PrincipalPillTabs,
  PrincipalScreen,
  PrincipalSectionCard,
  PrincipalSectionHeader,
} from "@/features/principal/PrincipalUi";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { isPendingLeave, isPrincipalApprovalTask } from "@arclivo/portal-core";
import { useAuthStore } from "@/stores/auth.store";

interface LeaveAppRow {
  id: string;
  applicantKind?: string;
  applicantName?: string | null;
  leaveType?: { code?: string; name?: string } | null;
  employee?: { employeeCode?: string; displayName?: string } | null;
  student?: { admissionNumber?: string; preferredDisplayName?: string } | null;
  approvals?: Array<{ stepOrder: number; decision?: string | null; comments?: string | null }>;
  currentStep?: number;
  totalSteps?: number;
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

export function ApprovalsWorkspaceScreen({ mode }: { mode: "ADMIN" | "PRINCIPAL" | "VICE_PRINCIPAL" }) {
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
    action: "APPROVE" | "REJECT" | "REQUEST_CHANGES";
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
    stageLabel?: string;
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
        return mobileApi.post<{
          substituteRequirements?: Array<{ date: string; startTime: string; endTime: string }>;
        }>(`/api/v1/school/leave/applications/${target.id}/decide`, {
          action: target.action,
          ...(cleanRemarks ? { comments: cleanRemarks } : {}),
        });
      }
      return mobileApi.post<{ substituteRequirements?: never }>(
        `/api/v1/school/attendance/corrections/${target.id}/decide`,
        {
          action: target.action,
          ...(cleanRemarks ? { reviewNotes: cleanRemarks } : {}),
        },
      );
    },
    onSuccess: (res) => {
      const subsCount = Array.isArray(res?.substituteRequirements)
        ? res.substituteRequirements.length
        : 0;
      setNotice({
        text:
          subsCount > 0
            ? `Decision recorded. ${subsCount} timetable slot(s) need substitute coverage.`
            : "Decision recorded.",
        tone: "success",
      });
      setPendingConfirm(null);
      setSelectedDetail(null);
      setRemarksInput("");
      void queryClient.invalidateQueries({ queryKey: ["leadership-leaves"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-corrections"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-tasks-inbox"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["vp-dashboard"] });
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
      if (mode === "PRINCIPAL") return isPrincipalApprovalTask(item);
      if (item.category === "LEAVE_APPROVAL") return false;
      if (mode === "VICE_PRINCIPAL" && item.category === "SUBSCRIPTION_RENEWAL") {
        return false;
      }
      return true;
    });
  }, [tasksQ.data, mode]);

  const isPrincipal = mode === "PRINCIPAL";
  const ScreenWrapper = isPrincipal ? PrincipalScreen : AppScreen;
  const SectionHdr = isPrincipal ? PrincipalSectionHeader : SectionHeader;
  const CardGroup = isPrincipal ? PrincipalSectionCard : SurfaceGroup;
  const headerTitle = mode === "ADMIN" ? t("Tasks") : t("Approvals");

  if (!caps.canViewApprovals) {
    return (
      <ScreenWrapper
        header={
          isPrincipal ? <PrincipalHeader title={headerTitle} /> : <AppHeader title={headerTitle} />
        }
      >
        <PermissionDeniedState message={t("You don't have access.")} />
      </ScreenWrapper>
    );
  }

  const leaveList = leaveQ.data?.items ?? leaveQ.data?.applications ?? [];
  const correctionList = correctionsQ.data?.items ?? correctionsQ.data?.requests ?? [];

  const leaves =
    categoryFilter === "ATTENDANCE" || categoryFilter === "TASKS"
      ? []
      : leaveList.filter((a) =>
          statusTab === "PENDING"
            ? isPendingLeave(a.status)
            : !isPendingLeave(a.status),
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
    if (isPrincipal && task.category === "AUTOMATION_APPROVAL" && caps.canViewAutomation) {
      router.push("/(leadership)/principal/automation" as never);
      return;
    }
    if (isPrincipal && (task.category === "CMS_APPROVAL" || task.category === "WEBSITE_PUBLICATION") && caps.canViewWebsite) {
      router.push("/(leadership)/principal/website-cms" as never);
      return;
    }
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

  const pendingCount =
    leaveList.filter((a) => isPendingLeave(a.status)).length +
    correctionList.filter((c) => c.status === "PENDING").length +
    taskItems.length;

  return (
    <ScreenWrapper
      refreshing={leaveQ.isRefetching || correctionsQ.isRefetching || tasksQ.isRefetching}
      onRefresh={() => {
        if (caps.canViewLeaveApprovals) void leaveQ.refetch();
        if (caps.canViewAttendanceCorrections) void correctionsQ.refetch();
        void tasksQ.refetch();
      }}
      header={
        isPrincipal ? (
          <PrincipalHeader
            title={headerTitle}
            badgeText={pendingCount > 0 ? String(pendingCount) : undefined}
          />
        ) : (
          <AppHeader title={headerTitle} />
        )
      }
    >
      {isPrincipal ? (
        <PrincipalPillTabs
          tabs={[
            { key: "PENDING", label: "Pending", badge: pendingCount > 0 ? pendingCount : undefined },
            { key: "COMPLETED", label: "Completed" },
          ]}
          selected={statusTab}
          onSelect={setStatusTab}
        />
      ) : (
        <SegmentedControl
          value={statusTab}
          onChange={setStatusTab}
          options={[
            { value: "PENDING", label: "Pending" },
            { value: "COMPLETED", label: "Completed" },
          ]}
        />
      )}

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

          {leaves.map((l) => {
            const personName =
              l.applicantName ??
              l.employee?.displayName ??
              l.student?.preferredDisplayName ??
              `${l.applicantKind ?? "Member"} Leave`;
            const leaveTitle = l.leaveType?.name ? `${personName} • ${l.leaveType.name}` : personName;
            const stageLabel =
              typeof l.currentStep === "number" && typeof l.totalSteps === "number"
                ? `Step ${l.currentStep} of ${l.totalSteps}`
                : undefined;
            return (
              <ApprovalCard
                key={l.id}
                stacked={isPrincipal && Platform.OS === "android"}
                category={l.applicantKind === "STUDENT" ? "Student Leave" : "Employee Leave"}
                title={leaveTitle}
                requesterName={`${l.startDate.slice(0, 10)} – ${l.endDate.slice(0, 10)}`}
                submittedAt={stageLabel ? `${l.status} • ${stageLabel}` : l.status}
                summary={l.generalReason ?? ""}
                busy={executeDecision.isPending}
                onPress={() => {
                  setRemarksInput("");
                  setSelectedDetail({
                    kind: "LEAVE",
                    id: l.id,
                    category: l.applicantKind === "STUDENT" ? "Student Leave" : "Employee Leave",
                    title: leaveTitle,
                    requester: personName,
                    dateLabel: `${l.startDate.slice(0, 10)} to ${l.endDate.slice(0, 10)}`,
                    status: l.status,
                    stageLabel,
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
                          title: leaveTitle,
                          requester: personName,
                          dateLabel: `${l.startDate.slice(0, 10)} to ${l.endDate.slice(0, 10)}`,
                          status: l.status,
                          stageLabel,
                          summary: l.generalReason ?? "No extra remarks provided.",
                          canDecide: true,
                        });
                      }
                    : undefined
                }
              />
            );
          })}

          {corrections.map((c) => (
            <ApprovalCard
              key={c.id}
              stacked={isPrincipal && Platform.OS === "android"}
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
              <SectionHdr title={t("Tasks")} />
              <CardGroup>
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
              </CardGroup>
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
              <ListRow
                title="Period / Date"
                subtitle={selectedDetail.dateLabel}
                showDivider={Boolean(selectedDetail.stageLabel)}
              />
              {selectedDetail.stageLabel ? (
                <ListRow title="Approval Stage" subtitle={selectedDetail.stageLabel} showDivider={false} />
              ) : null}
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
                {selectedDetail.kind === "LEAVE" && mode === "VICE_PRINCIPAL" ? (
                  <AppButton
                    label="Request Revision"
                    variant="outline"
                    disabled={executeDecision.isPending}
                    onPress={() => {
                      if (!remarksInput.trim()) {
                        setNotice({ text: "Enter revision comments first.", tone: "error" });
                        return;
                      }
                      setPendingConfirm({
                        kind: "LEAVE",
                        id: selectedDetail.id,
                        action: "REQUEST_CHANGES",
                        label: `Return "${selectedDetail.title}" for revision?`,
                        remarks: remarksInput,
                      });
                    }}
                  />
                ) : null}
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
    </ScreenWrapper>
  );
}
