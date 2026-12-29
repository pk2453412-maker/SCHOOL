import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  assessTeacherMark,
  teacherMarkStatuses,
  teacherMarksLocked,
  type TeacherMarkStatus,
} from "@arclivo/portal-core";
import { useTeacherMarksExams, useTeacherMarksWorkspace } from "@/features/teacher/teacher-queries";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ListSkeleton,
  MetricTile,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherMarksEntryScreen() {
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ examId?: string }>();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();

  const [selectedExamId, setSelectedExamId] = useState<string | null>(params.examId ?? null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [selectedScopeKey, setSelectedScopeKey] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [attendance, setAttendance] = useState<Record<string, TeacherMarkStatus>>({});
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const examsQ = useTeacherMarksExams();
  const exams = examsQ.data ?? [];
  const activeExamId = selectedExamId ?? exams[0]?.id ?? null;

  const wsQ = useTeacherMarksWorkspace(activeExamId, selectedComponentId, selectedScopeKey);
  const ws = wsQ.data;

  const componentOptions = useMemo(() => {
    const out: Array<{
      id: string;
      label: string;
      maxMarks: number;
      academicClassId: string;
    }> = [];
    for (const sub of ws?.subjects ?? []) {
      const clsName = sub.academicClass?.name ?? sub.className ?? "";
      const subName = sub.subject?.name ?? sub.subjectName ?? "Subject";
      for (const comp of sub.components ?? []) {
        out.push({
          id: comp.id,
          label: `${subName} · ${comp.name}${clsName ? ` (${clsName})` : ""}`,
          maxMarks: Number(comp.maxMarks),
          academicClassId: sub.academicClassId,
        });
      }
    }
    return out;
  }, [ws?.subjects]);

  const activeComp =
    componentOptions.find((c) => c.id === (ws?.activeComponentId ?? selectedComponentId)) ??
    componentOptions[0] ??
    null;

  const activeScope =
    ws?.submissionScopes.find((s) => s.key === (ws.activeSubmissionScope ?? selectedScopeKey)) ??
    ws?.submissionScopes[0] ??
    null;

  const roster = ws?.roster ?? [];
  const isLocked = teacherMarksLocked(ws?.submissionStatus);

  const stats = useMemo(() => {
    let completed = 0;
    let lockedCount = 0;
    for (const row of roster) {
      if (row.isLocked) {
        lockedCount += 1;
        continue;
      }
      const att = attendance[row.studentId] ?? row.attendanceStatus;
      const raw = scores[row.studentId] ?? String(row.obtainedMarks ?? "");
      if (assessTeacherMark(att, raw, activeComp?.maxMarks ?? NaN).complete) {
        completed += 1;
      }
    }
    return {
      total: roster.length,
      completed,
      pending: Math.max(0, roster.length - lockedCount - completed),
      lockedCount,
    };
  }, [roster, scores, attendance, activeComp]);

  const saveMutation = useMutation({
    mutationFn: (submitForReview: boolean) => {
      if (!activeExamId || !activeComp || !activeScope || isLocked) {
        throw new Error("Select an examination and assessment component first.");
      }
      const maxMarks = activeComp.maxMarks;
      const entries = roster
        .filter((row) => !row.isLocked)
        .map((row) => {
          const att = attendance[row.studentId] ?? row.attendanceStatus;
          const raw = scores[row.studentId] ?? String(row.obtainedMarks ?? "");
          const mark = assessTeacherMark(att, raw, maxMarks);
          if (mark.invalid || (submitForReview && !mark.complete)) {
            throw new Error(row.studentName + ": " + t("Check marks and attendance"));
          }
          return {
            studentId: row.studentId,
            obtainedMarks: mark.value,
            graceMarks: row.graceMarks ?? 0,
            attendanceStatus: att,
            remarks: row.remarks ?? undefined,
          };
        });

      return mobileApi.post(MOBILE_ENDPOINTS.teacherMarksBulk(activeExamId), {
        componentId: activeComp.id,
        academicClassId: activeComp.academicClassId,
        classSectionId: activeScope?.classSectionId ?? null,
        teachingGroupId: activeScope?.teachingGroupId ?? null,
        submitForReview,
        entries,
      });
    },
    onSuccess: (_res, submitForReview) => {
      setConfirmSubmitOpen(false);
      setNotice({
        text: submitForReview
          ? t("Marks submitted for examination controller review.")
          : t("Marks draft saved."),
        tone: "success",
      });
      void qc.invalidateQueries({ queryKey: ["teacher-marks-workspace"] });
      void qc.invalidateQueries({ queryKey: ["teacher-dashboard"] });
      void qc.invalidateQueries({ queryKey: ["teacher-tasks"] });
    },
    onError: (err) => {
      setConfirmSubmitOpen(false);
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  return (
    <AppScreen
      refreshing={wsQ.isRefetching}
      onRefresh={() => void wsQ.refetch()}
      header={<ScreenHeader title={t("Marks Entry")} showBack />}
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} /> : null}

      {examsQ.isLoading ? (
        <ListSkeleton rows={4} />
      ) : examsQ.isError ? (
        <ApiQueryErrorState error={examsQ.error} onRetry={() => void examsQ.refetch()} />
      ) : exams.length === 0 ? (
        <EmptyState title={t("No examinations assigned for marks entry")} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.sm }}
          >
            {exams.map((ex) => (
              <FilterChip
                key={ex.id}
                label={ex.name}
                selected={ex.id === activeExamId}
                onPress={() => {
                  setSelectedExamId(ex.id);
                  setSelectedComponentId(null);
                  setSelectedScopeKey(null);
                  setScores({});
                  setAttendance({});
                }}
              />
            ))}
          </ScrollView>

          {wsQ.isLoading ? (
            <ListSkeleton rows={5} />
          ) : wsQ.isError ? (
            <ApiQueryErrorState error={wsQ.error} onRetry={() => void wsQ.refetch()} />
          ) : ws ? (
            <View style={{ gap: spacing.md }}>
              {componentOptions.length > 0 ? (
                <SelectInput
                  label={t("Subject & Component")}
                  value={activeComp?.id ?? ""}
                  options={componentOptions.map((c) => ({
                    label: `${c.label} (Max ${c.maxMarks})`,
                    value: c.id,
                  }))}
                  onSelect={(val) => {
                    setSelectedComponentId(val);
                    setSelectedScopeKey(null);
                    setAttendance({});
                    setScores({});
                  }}
                />
              ) : null}

              {ws.submissionScopes.length > 1 ? (
                <SelectInput
                  label={t("Section / Group Scope")}
                  value={activeScope?.key ?? ""}
                  options={ws.submissionScopes.map((sc) => ({
                    label:
                      [sc.sectionName, sc.teachingGroupName].filter(Boolean).join(" · ") || sc.key,
                    value: sc.key,
                  }))}
                  onSelect={(val) => {
                    setSelectedScopeKey(val);
                    setAttendance({});
                    setScores({});
                  }}
                />
              ) : null}

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <View style={{ flex: 1, minWidth: 80 }}>
                  <MetricTile label={t("Total")} value={stats.total} tone="primary" />
                </View>
                <View style={{ flex: 1, minWidth: 80 }}>
                  <MetricTile
                    label={t("Entered")}
                    value={stats.completed + stats.lockedCount}
                    tone="success"
                  />
                </View>
                <View style={{ flex: 1, minWidth: 80 }}>
                  <MetricTile
                    label={t("Pending")}
                    value={stats.pending}
                    tone={stats.pending > 0 ? "warning" : "primary"}
                  />
                </View>
              </View>

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <AppText variant="micro" tone="secondary">
                  {t("Official grades are calculated by the examination server.")}
                </AppText>
                <StatusIndicator
                  label={ws.submissionStatus}
                  tone={isLocked ? "success" : "info"}
                  showIcon={false}
                />
              </View>

              {roster.length === 0 ? (
                <EmptyState title={t("No eligible candidates found in this scope")} />
              ) : (
                <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
                  {roster.map((row) => {
                    const att = attendance[row.studentId] ?? row.attendanceStatus;
                    const disabled = isLocked || row.isLocked || saveMutation.isPending;
                    return (
                      <View key={row.studentId} style={{ gap: 6 }}>
                        <View
                          style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <AppText variant="bodyMedium" numberOfLines={1}>
                              {row.examRollNumber ? `${row.examRollNumber} · ` : ""}
                              {row.studentName}
                            </AppText>
                            <AppText variant="micro" tone="secondary" tabular>
                              {row.admissionNumber}
                            </AppText>
                          </View>
                        </View>
                        {disabled ? (
                          <AppText variant="meta">{t(teacherMarkStatuses[att])}</AppText>
                        ) : (
                          <SelectInput
                            label={t("Attendance")}
                            value={att}
                            options={Object.entries(teacherMarkStatuses).map(([value, label]) => ({
                              value,
                              label: t(label),
                            }))}
                            onSelect={(value) =>
                              setAttendance((prev) => ({
                                ...prev,
                                [row.studentId]: value as TeacherMarkStatus,
                              }))
                            }
                          />
                        )}
                        {att === "PRESENT" ? (
                          <TextInputField
                            label={`${t("Marks")} (max ${activeComp?.maxMarks ?? 100})`}
                            keyboardType="decimal-pad"
                            editable={!disabled}
                            value={
                              scores[row.studentId] ??
                              (row.obtainedMarks !== null && row.obtainedMarks !== undefined
                                ? String(row.obtainedMarks)
                                : "")
                            }
                            onChangeText={(v) =>
                              setScores((prev) => ({ ...prev, [row.studentId]: v }))
                            }
                          />
                        ) : null}
                      </View>
                    );
                  })}
                </SurfaceGroup>
              )}

              {!isLocked && activeScope && roster.length > stats.lockedCount ? (
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <SecondaryButton
                      label={t("Save Draft")}
                      disabled={saveMutation.isPending}
                      onPress={() => saveMutation.mutate(false)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton
                      label={t("Submit Marks")}
                      disabled={saveMutation.isPending || stats.pending > 0}
                      onPress={() => setConfirmSubmitOpen(true)}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      )}

      <ConfirmationDialog
        visible={confirmSubmitOpen}
        title={t("Submit marks for review?")}
        message={`${t("Entered")}: ${stats.completed}/${stats.total} · ${t("Pending")}: ${stats.pending}`}
        confirmLabel={t("Submit")}
        busy={saveMutation.isPending}
        onCancel={() => setConfirmSubmitOpen(false)}
        onConfirm={() => saveMutation.mutate(true)}
      />
    </AppScreen>
  );
}
