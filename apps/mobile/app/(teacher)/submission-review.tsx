import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { validateMarkInput } from "@/features/academics/marks-validation";
import { useTeacherSubmissions } from "@/features/teacher/teacher-queries";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  DocumentRow,
  EmptyState,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherSubmissionReviewScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const { assignmentId } = useLocalSearchParams<{ assignmentId?: string }>();

  const [marksById, setMarksById] = useState<Record<string, string>>({});
  const [feedbackById, setFeedbackById] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const query = useTeacherSubmissions(assignmentId);
  const rows = query.data ?? [];

  const gradeMutation = useMutation({
    mutationFn: (payload: {
      submissionId: string;
      action: "MARK_REVIEWED" | "RETURN_FOR_CORRECTION" | "GRADE_DRAFT" | "PUBLISH_FEEDBACK";
      obtainedMarks?: number | null;
      feedbackText?: string;
      maxMarks?: number | null;
    }) => {
      if (
        typeof payload.obtainedMarks === "number" &&
        typeof payload.maxMarks === "number" &&
        payload.maxMarks > 0 &&
        payload.obtainedMarks > payload.maxMarks
      ) {
        throw new Error(`Marks cannot exceed ${payload.maxMarks}.`);
      }
      return mobileApi.post(`/api/v1/school/lms/submissions/${payload.submissionId}/grade`, {
        action: payload.action,
        obtainedMarks: payload.obtainedMarks,
        feedbackText: payload.feedbackText,
      });
    },
    onSuccess: (_res, vars) => {
      setNotice({
        text:
          vars.action === "PUBLISH_FEEDBACK"
            ? t("Evaluation & feedback published.")
            : vars.action === "RETURN_FOR_CORRECTION"
              ? t("Returned to student for revision.")
              : t("Evaluation draft saved."),
        tone: "success",
      });
      void qc.invalidateQueries({ queryKey: ["teacher-submissions"] });
      void qc.invalidateQueries({ queryKey: ["teacher-dashboard"] });
      void qc.invalidateQueries({ queryKey: ["teacher-tasks"] });
    },
    onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const handleEvaluate = (
    rowId: string,
    action: "GRADE_DRAFT" | "PUBLISH_FEEDBACK" | "RETURN_FOR_CORRECTION",
    maxMarksRaw: number | string | null | undefined,
    existingMarks: number | string | null | undefined,
    existingFeedback: string,
  ) => {
    const maxMarks = maxMarksRaw !== null && maxMarksRaw !== undefined ? Number(maxMarksRaw) : 1000;
    const rawMark = marksById[rowId];
    let numeric: number | null =
      existingMarks !== null && existingMarks !== undefined ? Number(existingMarks) : null;
    if (rawMark !== undefined && rawMark.trim() !== "") {
      const check = validateMarkInput(rawMark, maxMarks > 0 ? maxMarks : 1000);
      if (!check.valid) {
        setNotice({ text: check.message, tone: "error" });
        return;
      }
      numeric = check.value;
    }
    const fb = (feedbackById[rowId] ?? existingFeedback).trim();
    gradeMutation.mutate({
      submissionId: rowId,
      action,
      obtainedMarks: action === "RETURN_FOR_CORRECTION" ? null : numeric,
      feedbackText: fb || undefined,
      maxMarks,
    });
  };

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Submission Review")} showBack />}
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} /> : null}

      {query.isLoading ? (
        <ListSkeleton rows={5} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title={t("No submissions awaiting review")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {rows.map((row) => {
            const studentName =
              [row.student?.firstName, row.student?.lastName].filter(Boolean).join(" ") ||
              row.student?.admissionNumber ||
              t("Student");
            const latestFb = row.feedbacks?.[0]?.feedbackText ?? "";
            const maxMarks =
              row.assignment?.maxMarks !== null && row.assignment?.maxMarks !== undefined
                ? Number(row.assignment.maxMarks)
                : null;
            return (
              <SurfaceGroup key={row.id} style={{ padding: spacing.lg, gap: spacing.md }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText variant="rowTitle" numberOfLines={1}>
                      {studentName}
                    </AppText>
                    <AppText variant="micro" tone="secondary" numberOfLines={1}>
                      {[row.assignment?.title, row.submittedAt?.slice(0, 16).replace("T", " ")]
                        .filter(Boolean)
                        .join(" · ")}
                    </AppText>
                  </View>
                  <StatusIndicator
                    label={row.isLate ? t("Late") : row.status.replace(/_/g, " ")}
                    tone={row.status === "GRADED" ? "success" : row.isLate ? "warning" : "info"}
                    showIcon={false}
                  />
                </View>

                {row.textResponse ? (
                  <AppText variant="body" style={{ lineHeight: 20 }}>
                    {row.textResponse}
                  </AppText>
                ) : null}

                {(row.attachments?.length ?? 0) > 0 ? (
                  <View style={{ gap: 4 }}>
                    {row.attachments!.map((att) => (
                      <DocumentRow
                        key={att.fileAssetId}
                        title={att.fileAsset?.originalFilename ?? t("Attachment")}
                        subtitle={att.fileAsset?.mimeType ?? ""}
                        actionLabel={t("Open")}
                        showDivider={false}
                        onPress={() =>
                          router.push({
                            pathname: "/(shared)/document-viewer",
                            params: {
                              title: att.fileAsset?.originalFilename ?? "Submission",
                              path: `/api/v1/school/lms/materials/${encodeURIComponent(att.fileAssetId)}/stream`,
                              mimeType: att.fileAsset?.mimeType ?? "application/pdf",
                              sensitive: "1",
                            },
                          })
                        }
                      />
                    ))}
                  </View>
                ) : null}

                <TextInputField
                  label={`${t("Marks")}${maxMarks ? ` (max ${maxMarks})` : ""}`}
                  keyboardType="decimal-pad"
                  value={
                    marksById[row.id] ??
                    (row.grade?.obtainedMarks !== null && row.grade?.obtainedMarks !== undefined
                      ? String(row.grade.obtainedMarks)
                      : "")
                  }
                  onChangeText={(v) => setMarksById((prev) => ({ ...prev, [row.id]: v }))}
                />

                <TextInputField
                  label={t("Teacher Feedback")}
                  value={feedbackById[row.id] ?? latestFb}
                  onChangeText={(v) => setFeedbackById((prev) => ({ ...prev, [row.id]: v }))}
                  placeholder={t("Constructive feedback for the student")}
                  multiline
                  numberOfLines={2}
                />

                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                  <View style={{ flex: 1, minWidth: 96 }}>
                    <SecondaryButton
                      label={t("Save Draft")}
                      compact
                      disabled={gradeMutation.isPending}
                      onPress={() =>
                        handleEvaluate(
                          row.id,
                          "GRADE_DRAFT",
                          row.assignment?.maxMarks,
                          row.grade?.obtainedMarks,
                          latestFb,
                        )
                      }
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 96 }}>
                    <SecondaryButton
                      label={t("Return")}
                      compact
                      disabled={gradeMutation.isPending}
                      onPress={() =>
                        handleEvaluate(
                          row.id,
                          "RETURN_FOR_CORRECTION",
                          row.assignment?.maxMarks,
                          row.grade?.obtainedMarks,
                          latestFb,
                        )
                      }
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 112 }}>
                    <PrimaryButton
                      label={t("Publish")}
                      compact
                      loading={gradeMutation.isPending}
                      onPress={() =>
                        handleEvaluate(
                          row.id,
                          "PUBLISH_FEEDBACK",
                          row.assignment?.maxMarks,
                          row.grade?.obtainedMarks,
                          latestFb,
                        )
                      }
                    />
                  </View>
                </View>
              </SurfaceGroup>
            );
          })}
        </View>
      )}
    </AppScreen>
  );
}
