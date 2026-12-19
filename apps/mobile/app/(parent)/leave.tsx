import React, { useEffect, useState } from "react";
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
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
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
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const leaveQ = useParentLeaveOverview(activeChild?.id);
  const categories = leaveQ.data?.categories ?? leaveQ.data?.leaveTypes ?? [];
  const applications = leaveQ.data?.applications ?? [];

  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [unitDuration, setUnitDuration] = useState<"FULL_DAY" | "FIRST_HALF" | "SECOND_HALF">("FULL_DAY");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [withdrawTargetId, setWithdrawTargetId] = useState<string | null>(null);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === leaveTypeId)) {
      setLeaveTypeId(categories[0].id);
    }
  }, [categories, leaveTypeId]);

  const submitLeave = useSubmitParentLeave(activeChild?.id);
  const withdrawLeave = useWithdrawParentLeave(activeChild?.id);

  const selectedCategory = categories.find((c) => c.id === leaveTypeId);
  const allowHalfDay = Boolean(selectedCategory?.allowHalfDay);

  const handleSubmit = () => {
    setFormError(null);
    setToast(null);
    if (!leaveTypeId) {
      setFormError(t("No active student leave type is configured by this school."));
      return;
    }
    if (endDate < startDate) {
      setFormError(t("End date cannot be earlier than start date."));
      return;
    }
    if (reason.trim().length < 5) {
      setFormError(t("Enter a reason of at least 5 characters."));
      return;
    }
    submitLeave.mutate(
      {
        leaveTypeId,
        startDate,
        endDate,
        unitDuration: allowHalfDay ? unitDuration : "FULL_DAY",
        reason: reason.trim(),
      },
      {
        onSuccess: () => {
          setReason("");
          setToast(t("Leave request submitted."));
        },
        onError: (err) => setFormError(toConciseErrorMessage(err)),
      },
    );
  };

  return (
    <AppScreen
      refreshing={leaveQ.isRefetching}
      onRefresh={() => void leaveQ.refetch()}
      header={<ScreenHeader title={t("Leave Requests")} subtitle={activeChild?.fullName} showBack />}
    >
      {toast ? <Toast message={toast} tone="success" /> : null}

      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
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
                    onSelect={(val) => setLeaveTypeId(val)}
                  />
                  <DatePickerField label={t("Start date")} value={startDate} onChange={setStartDate} />
                  <DatePickerField label={t("End date")} value={endDate} onChange={setEndDate} />
                  {allowHalfDay ? (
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
                  <TextInputField
                    label={t("Reason")}
                    required
                    value={reason}
                    onChangeText={setReason}
                    placeholder={t("Explain the reason for absence")}
                    multiline
                    numberOfLines={3}
                  />
                  {formError ? (
                    <AppText variant="micro" color={colors.error} accessibilityLiveRegion="polite">
                      {formError}
                    </AppText>
                  ) : null}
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
            {applications.length === 0 ? (
              <EmptyState title={t("No leave requests yet")} />
            ) : (
              <SurfaceGroup>
                {applications.map((item, idx, arr) => {
                  const canWithdraw = item.status === "SUBMITTED" || item.status === "PENDING_APPROVAL";
                  return (
                    <ListRow
                      key={item.id}
                      title={`${item.leaveTypeName ? `${item.leaveTypeName} · ` : ""}${item.startDate} → ${item.endDate}`}
                      subtitle={[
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
          if (!withdrawTargetId) return;
          withdrawLeave.mutate(
            { applicationId: withdrawTargetId, action: "WITHDRAW" },
            {
              onSuccess: () => {
                setWithdrawTargetId(null);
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
