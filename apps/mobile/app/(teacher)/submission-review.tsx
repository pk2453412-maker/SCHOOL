import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  PENDING_TEACHER_REVIEW_STATUSES,
  formatZonedDateTimeLabel,
  validateTeacherEvaluationMarks,
} from "@arclivo/portal-core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CheckCircle2, ClipboardCheck, Eye, RotateCcw, Send } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  AppScreen,
  AppText,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import {
  useInvalidateTeacherLms,
  useTeacherSubmissions,
} from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

type ReviewFilter = "ALL" | "PENDING" | "RETURNED" | "GRADED";

function subTone(status: string): "success" | "warning" | "error" | "neutral" | "accent" {
  switch (status) {
    case "GRADED":
      return "success";
    case "SUBMITTED":
    case "RESUBMITTED":
      return "accent";
    case "SUBMITTED_LATE":
    case "RETURNED":
      return "warning";
    default:
      return "neutral";
  }
}

export default function TeacherSubmissionReviewScreen() {
  const { colors, spacing } = useAppTheme();
  const { t, deviceLocaleTag } = useAppLocale();
  const router = useRouter();
  const params = useLocalSearchParams<{ assignmentId?: string }>();
  const schoolTz = useAuthStore((s) => s.bootstrap?.school.timezone ?? "Asia/Kolkata");

  const subsQ = useTeacherSubmissions(params.assignmentId);
  const invalidateLms = useInvalidateTeacherLms();

  const [filter, setFilter] = useState<ReviewFilter>("ALL");
  const [marksMap, setMarksMap] = useState<Record<string, string>>({});
  const [rubricScoresMap, setRubricScoresMap] = useState<
    Record<string, Record<string, string>>
  >({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmPublishRow, setConfirmPublishRow] = useState<{
    id: string;
    studentName: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submissions = subsQ.data ?? [];

  const filtered = useMemo(() => {
    return submissions.filter((row) => {
      if (filter === "PENDING") {
        return (PENDING_TEACHER_REVIEW_STATUSES as readonly string[]).includes(row.status);
      }
      if (filter === "RETURNED") return row.status === "RETURNED";
      if (filter === "GRADED") return row.status === "GRADED";
      return true;
    });
  }, [submissions, filter]);

  async function evaluateRow(
    submissionId: string,
    action: "MARK_REVIEWED" | "RETURN_FOR_CORRECTION" | "GRADE_DRAFT" | "PUBLISH_FEEDBACK",
  ) {
    if (busyKey) return;
    setErrorMsg(null);
    setNotice(null);

    const row = submissions.find((r) => r.id === submissionId);
    if (!row) return;

    const maxMarks =
      row.assignment?.maxMarks !== null && row.assignment?.maxMarks !== undefined
        ? Number(row.assignment.maxMarks)
        : null;
    const isUngraded = maxMarks !== null && maxMarks <= 0;

    const feedbackText = (
      feedbackMap[submissionId] ??
      row.feedbacks?.[0]?.feedbackText ??
      ""
    ).trim();

    if (action === "RETURN_FOR_CORRECTION" && feedbackText.length < 2) {
      setErrorMsg("Enter feedback explaining what the student should revise before returning.");
      return;
    }

    const rubricCriteria = row.assignment?.rubric?.criteria ?? [];
    let criterionScores:
      | Array<{ criterionId: string; marks: number }>
      | undefined;

    if (rubricCriteria.length > 0 && !isUngraded && action !== "RETURN_FOR_CORRECTION") {
      const entry = rubricScoresMap[submissionId] ?? {};
      const hasAny = rubricCriteria.some((c) => (entry[c.id] ?? "").trim() !== "");
      if (hasAny) {
        criterionScores = [];
        for (const c of rubricCriteria) {
          const parsed = validateTeacherEvaluationMarks(entry[c.id] ?? "0", Number(c.maxMarks));
          if (!parsed.valid) {
            setErrorMsg(`${c.title}: ${parsed.message}`);
            return;
          }
          criterionScores.push({ criterionId: c.id, marks: parsed.value ?? 0 });
        }
      }
    }

    let obtainedMarks: number | null = null;
    if (!isUngraded && action !== "RETURN_FOR_CORRECTION") {
      if (criterionScores && criterionScores.length > 0) {
        obtainedMarks = Number(
          criterionScores.reduce((acc, item) => acc + item.marks, 0).toFixed(2),
        );
      } else {
        const rawMark =
          marksMap[submissionId] ??
          (row.grade?.obtainedMarks !== null && row.grade?.obtainedMarks !== undefined
            ? String(row.grade.obtainedMarks)
            : "");
        const check = validateTeacherEvaluationMarks(rawMark, maxMarks);
        if (!check.valid) {
          setErrorMsg(check.message);
          return;
        }
        obtainedMarks = check.value;
      }
    } else if (isUngraded) {
      const rawMark = marksMap[submissionId] ?? "";
      if (rawMark.trim()) {
        const check = validateTeacherEvaluationMarks(rawMark, maxMarks);
        if (!check.valid) {
          setErrorMsg(check.message);
          return;
        }
      }
    }

    setBusyKey(`${submissionId}:${action}`);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.lmsSubmissionGrade(submissionId), {
        action,
        obtainedMarks,
        feedbackText: feedbackText || undefined,
        criterionScores,
      });
      setConfirmPublishRow(null);
      setNotice(
        action === "PUBLISH_FEEDBACK"
          ? "Feedback and grade published to student."
          : action === "GRADE_DRAFT"
            ? "Draft grade saved (not yet visible to student)."
            : action === "RETURN_FOR_CORRECTION"
              ? "Returned to student for correction."
              : "Submission marked as reviewed.",
      );
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save evaluation.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <AppScreen
      refreshing={subsQ.isRefetching}
      onRefresh={() => void subsQ.refetch()}
      header={
        <ScreenHeader
          title={t("Submission Review")}
          subtitle={`${submissions.length} submissions`}
          showBack
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        {notice ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.success }}>
            <AppText variant="bodyMedium" color={colors.success}>
              {notice}
            </AppText>
          </SurfaceGroup>
        ) : null}

        {errorMsg ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.error }}>
            <AppText variant="bodyMedium" color={colors.error}>
              {errorMsg}
            </AppText>
          </SurfaceGroup>
        ) : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          {(
            [
              { key: "ALL", label: "All" },
              { key: "PENDING", label: t("Pending Review") },
              { key: "RETURNED", label: "Returned" },
              { key: "GRADED", label: "Graded" },
            ] as const
          ).map((f) => (
            <FilterChip
              key={f.key}
              label={f.label}
              selected={filter === f.key}
              onPress={() => setFilter(f.key)}
            />
          ))}
        </View>

        {subsQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : subsQ.isError ? (
          <ErrorState message={subsQ.error?.message} onRetry={() => void subsQ.refetch()} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            title="No submissions in this queue"
            description="Student responses will appear here as soon as they submit."
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {filtered.map((row) => {
              const studentName = `${row.student?.firstName ?? "Student"} ${row.student?.lastName ?? ""}`.trim();
              const maxMarks =
                row.assignment?.maxMarks !== null && row.assignment?.maxMarks !== undefined
                  ? Number(row.assignment.maxMarks)
                  : null;
              const isUngraded = maxMarks !== null && maxMarks <= 0;
              const rubricCriteria = row.assignment?.rubric?.criteria ?? [];
              const currentFeedback =
                feedbackMap[row.id] ?? row.feedbacks?.[0]?.feedbackText ?? "";
              const currentMark =
                marksMap[row.id] ??
                (row.grade?.obtainedMarks !== null && row.grade?.obtainedMarks !== undefined
                  ? String(row.grade.obtainedMarks)
                  : "");

              // Merge live attachments with latest revision fallback
              const attachments =
                row.attachments && row.attachments.length > 0
                  ? row.attachments
                  : (() => {
                      const rawIds = row.revisions?.[0]?.attachmentIds;
                      if (!Array.isArray(rawIds)) return [];
                      return rawIds
                        .filter((fid): fid is string => typeof fid === "string")
                        .map((fid, idx) => ({
                          id: `${fid}-${idx}`,
                          fileAssetId: fid,
                          label: `Attachment ${idx + 1}`,
                          fileAsset: null,
                        }));
                    })();

              return (
                <SurfaceGroup key={row.id} style={{ padding: spacing.md, gap: spacing.sm }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: spacing.sm,
                    }}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="rowTitle">{studentName}</AppText>
                      <AppText variant="micro" tone="secondary">
                        {[
                          row.student?.admissionNumber,
                          row.assignment?.title,
                          `Rev ${row.revisionNumber ?? 1}`,
                          row.isLate ? t("Submitted Late") : null,
                          row.submittedAt
                            ? formatZonedDateTimeLabel(
                                row.submittedAt,
                                schoolTz,
                                deviceLocaleTag,
                              )
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </AppText>
                    </View>
                    <StatusIndicator label={row.status} tone={subTone(row.status)} />
                  </View>

                  {row.textResponse ? (
                    <SurfaceGroup style={{ padding: spacing.sm, backgroundColor: colors.surfaceMuted }}>
                      <AppText variant="body">{row.textResponse}</AppText>
                    </SurfaceGroup>
                  ) : null}

                  {row.externalRefUrl ? (
                    <AppText variant="micro" color={colors.accent}>
                      External link: {row.externalRefUrl}
                    </AppText>
                  ) : null}

                  {/* P0-12: Stream student submission attachments from authorized /api/v1/school/lms/files/[fileAssetId] */}
                  {attachments.length > 0 ? (
                    <View style={{ gap: spacing.xs }}>
                      <SectionHeader title="Submitted Attachments" />
                      {attachments.map((att) => (
                        <SecondaryButton
                          key={att.fileAssetId}
                          label={att.fileAsset?.originalFilename ?? att.label ?? "View Submission File"}
                          compact
                          icon={<Eye size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                          onPress={() =>
                            router.push({
                              pathname: "/(shared)/document-viewer",
                              params: {
                                title: att.fileAsset?.originalFilename ?? "Student Submission",
                                path: MOBILE_ENDPOINTS.lmsFileStream(att.fileAssetId),
                                mimeType: att.fileAsset?.mimeType ?? "application/pdf",
                                sensitive: "1",
                              },
                            })
                          }
                        />
                      ))}
                    </View>
                  ) : null}

                  {/* Revision History summary */}
                  {(row.revisions?.length ?? 0) > 1 ? (
                    <AppText variant="micro" tone="secondary">
                      Revision history: {row.revisions!.length} revisions recorded
                    </AppText>
                  ) : null}

                  {/* Evaluation & P0-08 accurate maxMarks / ungraded handling */}
                  {isUngraded ? (
                    <AppText variant="micro" color={colors.accent}>
                      Ungraded assignment (0 max marks) — evaluation via review & qualitative feedback.
                    </AppText>
                  ) : rubricCriteria.length > 0 ? (
                    <View style={{ gap: spacing.xs }}>
                      <SectionHeader title="Rubric Scores" />
                      {rubricCriteria.map((c) => {
                        const val = rubricScoresMap[row.id]?.[c.id] ?? "";
                        return (
                          <TextInputField
                            key={c.id}
                            label={`${c.title} (max ${Number(c.maxMarks)})`}
                            value={val}
                            onChangeText={(txt) =>
                              setRubricScoresMap((prev) => ({
                                ...prev,
                                [row.id]: { ...(prev[row.id] ?? {}), [c.id]: txt },
                              }))
                            }
                            keyboardType="numeric"
                            placeholder={`0 - ${Number(c.maxMarks)}`}
                          />
                        );
                      })}
                    </View>
                  ) : (
                    <TextInputField
                      label={`${t("Marks Obtained")}${maxMarks !== null ? ` (Max ${maxMarks})` : ""}`}
                      value={currentMark}
                      onChangeText={(txt) => setMarksMap((prev) => ({ ...prev, [row.id]: txt }))}
                      keyboardType="numeric"
                      placeholder={maxMarks !== null ? `0 - ${maxMarks}` : "Marks"}
                    />
                  )}

                  <TextInputField
                    label={t("Feedback")}
                    value={currentFeedback}
                    onChangeText={(txt) => setFeedbackMap((prev) => ({ ...prev, [row.id]: txt }))}
                    placeholder="Enter constructive comments or correction guidance..."
                    multiline
                    numberOfLines={2}
                  />

                  {row.grade && !row.grade.isFeedbackPublished ? (
                    <AppText variant="micro" color={colors.warningText}>
                      Draft evaluation saved — student cannot see marks/feedback until published.
                    </AppText>
                  ) : null}

                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                    <SecondaryButton
                      label="Reviewed"
                      compact
                      loading={busyKey === `${row.id}:MARK_REVIEWED`}
                      icon={<CheckCircle2 size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                      onPress={() => void evaluateRow(row.id, "MARK_REVIEWED")}
                    />
                    <SecondaryButton
                      label="Save Draft"
                      compact
                      loading={busyKey === `${row.id}:GRADE_DRAFT`}
                      onPress={() => void evaluateRow(row.id, "GRADE_DRAFT")}
                    />
                    {row.assignment?.allowResubmission !== false ? (
                      <SecondaryButton
                        label={t("Return")}
                        compact
                        loading={busyKey === `${row.id}:RETURN_FOR_CORRECTION`}
                        icon={<RotateCcw size={13} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />}
                        onPress={() => void evaluateRow(row.id, "RETURN_FOR_CORRECTION")}
                      />
                    ) : null}
                    <PrimaryButton
                      label={t("Publish Feedback")}
                      compact
                      loading={busyKey === `${row.id}:PUBLISH_FEEDBACK`}
                      icon={<Send size={13} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                      onPress={() => setConfirmPublishRow({ id: row.id, studentName })}
                    />
                  </View>
                </SurfaceGroup>
              );
            })}
          </View>
        )}
      </View>

      <ConfirmationDialog
        visible={Boolean(confirmPublishRow)}
        title="Publish Evaluation"
        message={`Release marks and feedback for ${confirmPublishRow?.studentName ?? "student"} to Student & Parent Portals?`}
        confirmLabel={t("Publish Feedback")}
        busy={Boolean(busyKey)}
        onCancel={() => setConfirmPublishRow(null)}
        onConfirm={() =>
          confirmPublishRow
            ? void evaluateRow(confirmPublishRow.id, "PUBLISH_FEEDBACK")
            : undefined
        }
      />
    </AppScreen>
  );
}
