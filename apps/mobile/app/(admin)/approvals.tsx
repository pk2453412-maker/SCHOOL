import React, { useState } from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { ApprovalCard } from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppModal, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface LeaveAppRow {
  id: string;
  applicantName?: string;
  startDate: string;
  endDate: string;
  generalReason?: string;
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

export default function AdminApprovalsScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [pendingConfirm, setPendingConfirm] = useState<{
    kind: "LEAVE" | "ATTENDANCE_CORRECTION";
    id: string;
    action: "APPROVE" | "REJECT";
    label: string;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const leaveQ = useQuery({
    queryKey: ["admin-pending-leaves", epoch],
    queryFn: () =>
      mobileApi.get<{ applications?: LeaveAppRow[] }>("/api/v1/school/leave/applications"),
  });

  const correctionsQ = useQuery({
    queryKey: ["admin-pending-corrections", epoch],
    queryFn: () =>
      mobileApi.get<{ requests?: CorrectionRow[] }>("/api/v1/school/attendance/corrections"),
  });

  const executeDecision = useMutation({
    mutationFn: async (target: NonNullable<typeof pendingConfirm>) => {
      if (target.kind === "LEAVE") {
        return mobileApi.post(`/api/v1/school/leave/applications/${target.id}/decide`, {
          action: target.action,
        });
      }
      return mobileApi.post(`/api/v1/school/attendance/corrections/${target.id}/decide`, {
        action: target.action,
      });
    },
    onSuccess: () => {
      setNotice("Approval decision recorded in audit log.");
      setPendingConfirm(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-pending-leaves"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-pending-corrections"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err) => {
      setNotice(err instanceof MobileApiError ? err.message : "Could not process approval.");
      setPendingConfirm(null);
    },
  });

  const leaves = (leaveQ.data?.applications ?? []).filter((a) => a.status === "PENDING");
  const corrections = (correctionsQ.data?.requests ?? []).filter((c) => c.status === "PENDING");

  return (
    <AppScreen
      refreshing={leaveQ.isRefetching || correctionsQ.isRefetching}
      onRefresh={() => {
        void leaveQ.refetch();
        void correctionsQ.refetch();
      }}
      header={<AppHeader title={t("Approvals")} subtitle="Server-audited school workflows" />}
    >
      {notice ? <Text style={{ fontSize: 13, fontWeight: "600", color: colors.accent }}>{notice}</Text> : null}

      {leaveQ.isLoading || correctionsQ.isLoading ? (
        <AppSkeleton lines={5} height={54} />
      ) : leaveQ.isError && correctionsQ.isError ? (
        <AppErrorState message="Could not load pending approvals." />
      ) : leaves.length === 0 && corrections.length === 0 ? (
        <AppEmptyState
          title="Approval queue is clear"
          description="Pending leave applications and attendance correction requests requiring your permission will appear here."
        />
      ) : (
        <View style={{ gap: 12 }}>
          {leaves.map((l) => (
            <ApprovalCard
              key={l.id}
              category="Leave Application"
              title={l.applicantName ?? "Applicant Leave"}
              requesterName={`${l.startDate.slice(0, 10)} to ${l.endDate.slice(0, 10)}`}
              submittedAt={l.status}
              summary={l.generalReason ?? "Leave approval request"}
              busy={executeDecision.isPending}
              onApprove={() =>
                setPendingConfirm({
                  kind: "LEAVE",
                  id: l.id,
                  action: "APPROVE",
                  label: `Approve leave for ${l.applicantName ?? "applicant"}`,
                })
              }
              onReject={() =>
                setPendingConfirm({
                  kind: "LEAVE",
                  id: l.id,
                  action: "REJECT",
                  label: `Reject leave for ${l.applicantName ?? "applicant"}`,
                })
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
              onApprove={() =>
                setPendingConfirm({
                  kind: "ATTENDANCE_CORRECTION",
                  id: c.id,
                  action: "APPROVE",
                  label: `Approve attendance change to ${c.requestedStatus}`,
                })
              }
              onReject={() =>
                setPendingConfirm({
                  kind: "ATTENDANCE_CORRECTION",
                  id: c.id,
                  action: "REJECT",
                  label: `Reject attendance change request`,
                })
              }
            />
          ))}
        </View>
      )}

      <AppModal
        visible={Boolean(pendingConfirm)}
        title="Confirm Workflow Decision"
        onClose={() => setPendingConfirm(null)}
      >
        <Text style={{ fontSize: 14, color: colors.text }}>{pendingConfirm?.label}</Text>
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          Decisions are logged permanently with your staff identity and active school permissions. No approval bypasses are allowed.
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <AppButton label="Cancel" variant="outline" onPress={() => setPendingConfirm(null)} />
          </View>
          <View style={{ flex: 1 }}>
            <AppButton
              label="Confirm"
              loading={executeDecision.isPending}
              onPress={() => {
                if (pendingConfirm) executeDecision.mutate(pendingConfirm);
              }}
            />
          </View>
        </View>
      </AppModal>
    </AppScreen>
  );
}
