import { studentSchoolDate, parentLeaveError, canWithdrawLeave } from "@arclivo/portal-core";
import React, { useState } from "react";
import { View } from "react-native";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  ConfirmationDialog,
  DatePickerField,
  EmptyState,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import {
  useParentLeaveOverview,
  useSubmitParentLeave,
  useSwitchParentChild,
  useWithdrawParentLeave,
} from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentLeaveScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const canAccess = Boolean(activeChild?.can_access_attendance);
  const leaveQ = useParentLeaveOverview(canAccess ? activeChild?.id : null);
  const categories = leaveQ.data?.categories ?? leaveQ.data?.leaveTypes ?? [];
  const [history, setHistory] = useState("ALL");
  const all = leaveQ.data?.applications ?? [];
  const pending = all.filter((item) => canWithdrawLeave(item.status));
  const applications = history === "ALL" ? all : pending;

  const [chosenType, setLeaveTypeId] = useState("");
  const [startDate, setStartDate] = useState(
    studentSchoolDate(new Date(), bootstrap?.school.timezone),
  );
  const [endDate, setEndDate] = useState(studentSchoolDate(new Date(), bootstrap?.school.timezone));
  const [unitDuration, setUnitDuration] = useState<"FULL_DAY" | "FIRST_HALF" | "SECOND_HALF">(
    "FULL_DAY",
  );
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [withdrawTargetId, setWithdrawTargetId] = useState<string | null>(null);

  const submitLeave = useSubmitParentLeave(activeChild?.id);
  const withdrawLeave = useWithdrawParentLeave(activeChild?.id);

  const selectedCategory = categories.find((c) => c.id === chosenType) ?? categories[0];
  const leaveTypeId = selectedCategory?.id ?? "";
  const allowHalfDay = Boolean(selectedCategory?.allowHalfDay);

  const handleSubmit = () => {
    setFormError(null);
    setToast(null);
    if (!canAccess || submitLeave.isPending) return;
    if (!selectedCategory) {
      setFormError(t("No active student leave type is configured by this school."));
      return;
    }
    const message = parentLeaveError(startDate, endDate, unitDuration, reason, allowHalfDay);
    if (message) {
      setFormError(t(message));
      return;
    }
    submitLeave.mutate(
      {
        leaveTypeId,
        startDate,
        endDate,
        unitDuration: allowHalfDay ? unitDuration : "FULL_DAY",
        generalReason: reason.trim(),
      },
      {
        onSuccess: () => {
          setReason("");
          setUnitDuration("FULL_DAY");
          setToast(t("Leave request submitted."));
        },
        onError: (err) => setFormError(toConciseErrorMessage(err)),
      },
    );
  };

  return (
    <AppScreen
      refreshing={leaveQ.isRefetching}
      onRefresh={canAccess ? () => void leaveQ.refetch() : undefined}
      header={
        <ScreenHeader title={t("Leave Requests")} subtitle={activeChild?.fullName} showBack />
      }
    >
      {formError && (
        <AppText variant="meta" color={colors.error} accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      )}
      {toast ? <Toast message={toast} tone="success" /> : null}

      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : !canAccess ? (
        <PermissionDeniedState message={t("Attendance access is disabled for this child.")} />
      ) : leaveQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : leaveQ.isError ? (
        <ApiQueryErrorState error={leaveQ.error} onRetry={() => void leaveQ.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("New Leave Request")} />
            <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
              {categories.length === 0 ? (
                <EmptyState
                  title={t("Student leave categories unavailable")}
                  description={t("Ask the school administrator to configure student leave types.")}
                />
              ) : (
                <>
                  <SelectInput
                    label={t("Leave Type")}
                    value={leaveTypeId}
                    options={categories.map((c) => ({ label: c.name, value: c.id }))}
                    onSelect={(val) => {
                      setLeaveTypeId(val);
                      setUnitDuration("FULL_DAY");
                    }}
                  />
                  <DatePickerField
                    label={t("Start date")}
                    value={startDate}
                    onChange={(value) => {
                      setStartDate(value);
                      if (value > endDate || unitDuration !== "FULL_DAY") setEndDate(value);
                    }}
                  />
                  <DatePickerField
                    label={t("End date")}
                    value={endDate}
                    onChange={(value) => {
                      setEndDate(value);
                      if (value !== startDate) setUnitDuration("FULL_DAY");
                    }}
                  />
                  {allowHalfDay && startDate === endDate ? (
                    <SelectInput
                      label={t("Session Duration")}
                      value={unitDuration}
                      options={[
                        { label: t("Full Day"), value: "FULL_DAY" },
                        { label: t("First Half"), value: "FIRST_HALF" },
                        { label: t("Second Half"), value: "SECOND_HALF" },
                      ]}
                      onSelect={(v) =>
                        setUnitDuration(v as "FULL_DAY" | "FIRST_HALF" | "SECOND_HALF")
                      }
                    />
                  ) : null}
                  <TextInputField
                    label={t("Reason")}
                    required
                    value={reason}
                    onChangeText={setReason}
                    placeholder={t("Explain the reason for absence")}
                    multiline
                    maxLength={500}
                    numberOfLines={3}
                  />

                  <PrimaryButton
                    label={submitLeave.isPending ? t("Submitting...") : t("Submit Leave")}
                    loading={submitLeave.isPending}
                    disabled={submitLeave.isPending}
                    onPress={handleSubmit}
                  />
                </>
              )}
            </SurfaceGroup>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Request History")} />
            <SegmentedControl
              value={history}
              onChange={setHistory}
              options={[
                { label: t("All") + " · " + all.length, value: "ALL" },
                { label: t("Pending") + " · " + pending.length, value: "PENDING" },
              ]}
            />
            {applications.length === 0 ? (
              <EmptyState title={t("No leave requests yet")} />
            ) : (
              <SurfaceGroup>
                {applications.map((item, idx, arr) => {
                  const canWithdraw = canWithdrawLeave(item.status);
                  return (
                    <ListRow
                      key={item.id}
                      title={`${item.leaveType ? `${item.leaveType} · ` : ""}${item.startDate} → ${item.endDate}`}
                      subtitle={[
                        item.calculatedDays != null
                          ? String(item.calculatedDays) + " " + t("days")
                          : null,
                        item.reason,
                        item.schoolResponse ? `${t("School note")}: ${item.schoolResponse}` : null,
                      ]
                        .filter(Boolean)
                        .join("\n")}
                      trailing={
                        <View style={{ alignItems: "flex-end", gap: 6 }}>
                          <StatusIndicator
                            label={item.status.replace(/_/g, " ")}
                            tone={
                              item.status === "APPROVED"
                                ? "success"
                                : item.status === "REJECTED" || item.status === "CANCELLED"
                                  ? "error"
                                  : "info"
                            }
                            showIcon={false}
                          />
                          {canWithdraw ? (
                            <SecondaryButton
                              label={t("Withdraw")}
                              compact
                              onPress={() => setWithdrawTargetId(item.id)}
                            />
                          ) : null}
                        </View>
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  );
                })}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}

      <ConfirmationDialog
        visible={Boolean(withdrawTargetId)}
        title={t("Withdraw leave request?")}
        message={t("The pending request will be cancelled and removed from review.")}
        confirmLabel={t("Withdraw")}
        destructive
        busy={withdrawLeave.isPending}
        onCancel={() => setWithdrawTargetId(null)}
        onConfirm={() => {
          if (!canAccess || withdrawLeave.isPending || !withdrawTargetId) return;
          withdrawLeave.mutate(
            { applicationId: withdrawTargetId, action: "WITHDRAW" },
            {
              onSuccess: () => {
                setWithdrawTargetId(null);
                setFormError(null);
                setToast(t("Leave request withdrawn."));
              },
              onError: (err) => {
                setWithdrawTargetId(null);
                setFormError(toConciseErrorMessage(err));
              },
            },
          );
        }}
      />
    </AppScreen>
  );
}
