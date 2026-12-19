import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  useSaveClassTeacherRemark,
  useTeacherClassTeacherOverview,
} from "@/features/teacher/teacher-queries";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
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
import { useAppLocale } from "@/localization/i18n";

export default function TeacherClassTeacherScreen() {
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const ctQ = useTeacherClassTeacherOverview();
  const remarkMutation = useSaveClassTeacherRemark();

  const [remarkStudent, setRemarkStudent] = useState<{ id: string; name: string; latest: string } | null>(null);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [remarkText, setRemarkText] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const decideLeave = useMutation({
    mutationFn: ({ leaveId, decision }: { leaveId: string; decision: "APPROVE" | "REJECT" }) =>
      mobileApi.post(`/api/v1/school/attendance/leave/${leaveId}/decision`, {
        decision,
        comments: decision === "APPROVE" ? "Approved by class teacher" : "Rejected by class teacher",
      }),
    onSuccess: () => {
      setToast({ text: t("Student leave decision recorded."), tone: "success" });
      void qc.invalidateQueries({ queryKey: ["teacher-class-teacher"] });
      void qc.invalidateQueries({ queryKey: ["teacher-tasks"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const data = ctQ.data;

  return (
    <AppScreen
      refreshing={ctQ.isRefetching}
      onRefresh={() => void ctQ.refetch()}
      header={<ScreenHeader title={t("Class Teacher Workspace")} showBack />}
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} /> : null}

      {ctQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : ctQ.isError ? (
        (ctQ.error as { status?: number })?.status === 403 ? (
          <PermissionDeniedState message={t("This workspace is restricted to assigned Class Teachers.")} />
        ) : (
          <ApiQueryErrorState error={ctQ.error} onRetry={() => void ctQ.refetch()} />
        )
      ) : !data ? null : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Homeroom Attendance")} />
            <SurfaceGroup>
              {data.homeroomSections.map((h, idx, arr) => (
                <ListRow
                  key={`${h.academicClassId}:${h.sectionId ?? "all"}`}
                  title={`${h.className}${h.sectionName ? ` · ${h.sectionName}` : ""}`}
                  subtitle={
                    h.todaySession
                      ? `${h.todaySession.markedCount}/${h.todaySession.totalEligible} ${t("marked")}`
                      : t("Attendance register not started today")
                  }
                  trailing={
                    <StatusIndicator
                      label={h.todaySession?.submissionState ?? "PENDING"}
                      tone={h.todaySession?.submissionState === "SUBMITTED" || h.todaySession?.submissionState === "FINALIZED" ? "success" : "warning"}
                      showIcon={false}
                    />
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Pending Student Leave Requests")} />
            {data.pendingLeaveRequests.length === 0 ? (
              <EmptyState title={t("No pending student leave requests")} />
            ) : (
              <SurfaceGroup>
                {data.pendingLeaveRequests.map((lv, idx, arr) => (
                  <View key={lv.id}>
                    <ListRow
                      title={`${lv.studentName} · ${lv.leaveType}`}
                      subtitle={`${lv.startDate} → ${lv.endDate} (${lv.calculatedDays}d)\n${lv.reason ?? ""}`}
                      showDivider={false}
                    />
                    <View style={{ flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: idx < arr.length - 1 ? 1 : 0 }}>
                      <View style={{ flex: 1 }}>
                        <PrimaryButton
                          label={t("Approve")}
                          compact
                          disabled={decideLeave.isPending}
                          onPress={() => decideLeave.mutate({ leaveId: lv.id, decision: "APPROVE" })}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <SecondaryButton
                          label={t("Reject")}
                          compact
                          disabled={decideLeave.isPending}
                          onPress={() => decideLeave.mutate({ leaveId: lv.id, decision: "REJECT" })}
                        />
                      </View>
                    </View>
                  </View>
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Students & Report Card Remarks")} />
            <SurfaceGroup>
              {data.students.map((st, idx, arr) => (
                <ListRow
                  key={st.id}
                  title={st.name}
                  subtitle={[
                    st.rollNumber ? `${t("Roll")} ${st.rollNumber}` : st.admissionNumber,
                    st.promotionStatus ? `${t("Promotion")}: ${st.promotionStatus}` : null,
                    st.latestRemark ? `${t("Remark")}: ${st.latestRemark}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    data.examinations.length > 0 ? (
                      <SecondaryButton
                        label={t("Remark")}
                        compact
                        onPress={() => {
                          setRemarkStudent({ id: st.id, name: st.name, latest: st.latestRemark ?? "" });
                          setRemarkText(st.latestRemark ?? "");
                          setSelectedExamId(data.examinations[0]?.id ?? "");
                        }}
                      />
                    ) : undefined
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          </View>
        </View>
      )}

      <BottomSheet
        visible={Boolean(remarkStudent)}
        title={remarkStudent?.name ?? t("Report Card Remark")}
        onClose={() => setRemarkStudent(null)}
      >
        <SelectInput
          label={t("Examination")}
          value={selectedExamId}
          options={(data?.examinations ?? []).map((e) => ({ label: e.name, value: e.id }))}
          onSelect={setSelectedExamId}
        />
        <TextInputField
          label={t("Class Teacher Remark")}
          required
          value={remarkText}
          onChangeText={setRemarkText}
          multiline
          numberOfLines={3}
        />
        <AppText variant="micro" tone="secondary">
          {t("Draft remarks remain private until approved/published.")}
        </AppText>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <SecondaryButton
              label={t("Save Draft")}
              disabled={remarkMutation.isPending || remarkText.trim().length < 2}
              onPress={() =>
                remarkMutation.mutate(
                  {
                    studentId: remarkStudent!.id,
                    examinationId: selectedExamId,
                    remarkText: remarkText.trim(),
                    publishImmediately: false,
                  },
                  {
                    onSuccess: () => {
                      setRemarkStudent(null);
                      setToast({ text: t("Remark saved as draft."), tone: "success" });
                    },
                    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
                  },
                )
              }
            />
          </View>
          <View style={{ flex: 1 }}>
            <PrimaryButton
              label={t("Publish")}
              loading={remarkMutation.isPending}
              disabled={remarkMutation.isPending || remarkText.trim().length < 2}
              onPress={() =>
                remarkMutation.mutate(
                  {
                    studentId: remarkStudent!.id,
                    examinationId: selectedExamId,
                    remarkText: remarkText.trim(),
                    publishImmediately: true,
                  },
                  {
                    onSuccess: () => {
                      setRemarkStudent(null);
                      setToast({ text: t("Remark published."), tone: "success" });
                    },
                    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
                  },
                )
              }
            />
          </View>
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
