import React, { useState } from "react";
import { View } from "react-native";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ListRow,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  formatLeaveDays,
  useDecideAttendanceCorrection,
  useDecideHrLeave,
  useHrAttendanceCorrections,
  useHrLeaveApplications,
} from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";

export default function HrApprovalsScreen() {
  const { spacing } = useAppTheme();
  const { t } = useHrLocale();

  const [tab, setTab] = useState<"LEAVE" | "CORRECTIONS">("LEAVE");
  const [statusFilter, setStatusFilter] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL">("PENDING");
  const [comment, setComment] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [decision, setDecision] = useState<{
    kind: "LEAVE" | "CORRECTION";
    id: string;
    action: "APPROVE" | "REJECT";
    label: string;
  } | null>(null);

  const leaveQ = useHrLeaveApplications(statusFilter, tab === "LEAVE");
  const corrQ = useHrAttendanceCorrections(statusFilter, tab === "CORRECTIONS");
  const leaveM = useDecideHrLeave();
  const corrM = useDecideAttendanceCorrection();

  const busy = leaveM.isPending || corrM.isPending;

  const confirmDecision = () => {
    if (!decision) return;
    if (decision.kind === "LEAVE") {
      leaveM.mutate(
        { id: decision.id, action: decision.action, comments: comment },
        {
          onSuccess: () => {
            setDecision(null);
            setComment("");
            setToast({ text: "Leave decision recorded.", tone: "success" });
          },
          onError: (err) => {
            setDecision(null);
            setToast({ text: toConciseErrorMessage(err, "Leave decision failed."), tone: "error" });
          },
        },
      );
    } else {
      corrM.mutate(
        { id: decision.id, action: decision.action, comments: comment },
        {
          onSuccess: () => {
            setDecision(null);
            setComment("");
            setToast({ text: "Attendance correction decided.", tone: "success" });
          },
          onError: (err) => {
            setDecision(null);
            setToast({ text: toConciseErrorMessage(err, "Correction action failed."), tone: "error" });
          },
        },
      );
    }
  };

  return (
    <AppScreen
      refreshing={leaveQ.isRefetching || corrQ.isRefetching}
      onRefresh={() => {
        if (tab === "LEAVE") void leaveQ.refetch();
        else void corrQ.refetch();
      }}
      header={<AppHeader title={t("Approvals")} subtitle={t("Approval Center")} />}
    >
      {toast ? (
        <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} />
      ) : null}

      <View style={{ gap: spacing.md }}>
        <SegmentedControl
          options={[
            { value: "LEAVE", label: t("Leave Requests") },
            { value: "CORRECTIONS", label: t("Attendance Corrections") },
          ]}
          value={tab}
          onChange={(v) => setTab(v as "LEAVE" | "CORRECTIONS")}
        />

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          {(
            [
              ["PENDING", "Pending"],
              ["APPROVED", "Approved"],
              ["REJECTED", "Rejected"],
              ["ALL", "All"],
            ] as const
          ).map(([key, label]) => (
            <FilterChip
              key={key}
              label={t(label)}
              selected={statusFilter === key}
              onPress={() => setStatusFilter(key)}
            />
          ))}
        </View>

        {tab === "LEAVE" ? (
          leaveQ.isLoading ? (
            <DirectorySkeleton rows={4} />
          ) : leaveQ.isError ? (
            <ApiQueryErrorState error={leaveQ.error} onRetry={() => void leaveQ.refetch()} />
          ) : (leaveQ.data?.items ?? []).length === 0 ? (
            <EmptyState title={t("No pending leave requests")} />
          ) : (
            <SurfaceGroup>
              {(leaveQ.data?.items ?? []).map((item, idx, arr) => {
                const pending = item.status === "PENDING" || item.status === "SUBMITTED";
                const title = item.employee?.displayName ?? "Employee";
                const meta = [
                  item.leaveType?.name ?? item.leaveType?.code,
                  `${item.startDate?.slice(0, 10)} → ${item.endDate?.slice(0, 10)}`,
                  formatLeaveDays(item.totalDaysHundredths),
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <ListRow
                    key={item.id}
                    title={title}
                    subtitle={[meta, item.generalReason].filter(Boolean).join("\n")}
                    trailing={
                      pending ? (
                        <View style={{ flexDirection: "row", gap: 6 }}>
                          <AppButton
                            label={t("Approve")}
                            compact
                            onPress={() =>
                              setDecision({
                                kind: "LEAVE",
                                id: item.id,
                                action: "APPROVE",
                                label: `${title} (${item.leaveType?.code ?? "Leave"})`,
                              })
                            }
                          />
                          <AppButton
                            label={t("Reject")}
                            compact
                            variant="outline"
                            onPress={() =>
                              setDecision({
                                kind: "LEAVE",
                                id: item.id,
                                action: "REJECT",
                                label: `${title} (${item.leaveType?.code ?? "Leave"})`,
                              })
                            }
                          />
                        </View>
                      ) : (
                        <StatusIndicator
                          label={item.status}
                          tone={item.status === "APPROVED" ? "success" : item.status === "REJECTED" ? "error" : "info"}
                          showIcon={false}
                        />
                      )
                    }
                    showDivider={idx < arr.length - 1}
                  />
                );
              })}
            </SurfaceGroup>
          )
        ) : corrQ.isLoading ? (
          <DirectorySkeleton rows={4} />
        ) : corrQ.isError ? (
          <ApiQueryErrorState error={corrQ.error} onRetry={() => void corrQ.refetch()} />
        ) : (corrQ.data?.items ?? []).length === 0 ? (
          <EmptyState title={t("No attendance corrections found")} />
        ) : (
          <SurfaceGroup>
            {(corrQ.data?.items ?? []).map((item, idx, arr) => {
              const pending = item.status === "PENDING";
              const title = item.employee?.displayName ?? "Employee";
              return (
                <ListRow
                  key={item.id}
                  title={title}
                  subtitle={[
                    item.attendanceDate?.slice(0, 10),
                    `${item.currentStatus ?? "—"} → ${item.requestedStatus ?? "—"}`,
                    item.reason,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    pending ? (
                      <View style={{ flexDirection: "row", gap: 6 }}>
                        <AppButton
                          label={t("Approve")}
                          compact
                          onPress={() =>
                            setDecision({
                              kind: "CORRECTION",
                              id: item.id,
                              action: "APPROVE",
                              label: title,
                            })
                          }
                        />
                        <AppButton
                          label={t("Reject")}
                          compact
                          variant="outline"
                          onPress={() =>
                            setDecision({
                              kind: "CORRECTION",
                              id: item.id,
                              action: "REJECT",
                              label: title,
                            })
                          }
                        />
                      </View>
                    ) : (
                      <StatusIndicator
                        label={item.status}
                        tone={item.status === "APPROVED" ? "success" : "warning"}
                        showIcon={false}
                      />
                    )
                  }
                  showDivider={idx < arr.length - 1}
                />
              );
            })}
          </SurfaceGroup>
        )}
      </View>

      <BottomSheet
        visible={Boolean(decision)}
        title={decision ? `${decision.action === "APPROVE" ? t("Approve") : t("Reject")} ${decision.label}?` : ""}
        onClose={() => {
          setDecision(null);
          setComment("");
        }}
      >
        <View style={{ gap: spacing.md }}>
          <AppText variant="meta" tone="secondary">
            This records an audited HR decision.
          </AppText>
          <TextInputField
            label={t("Review Note (optional)")}
            value={comment}
            onChangeText={setComment}
            placeholder="Optional note for employee & audit log"
          />
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <AppButton
                label={t("Cancel")}
                variant="outline"
                disabled={busy}
                onPress={() => {
                  setDecision(null);
                  setComment("");
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppButton
                label={decision?.action === "REJECT" ? t("Reject") : t("Approve")}
                loading={busy}
                disabled={busy}
                onPress={confirmDecision}
              />
            </View>
          </View>
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
