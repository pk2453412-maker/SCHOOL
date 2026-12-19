import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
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
import { useAuthStore } from "@/stores/auth.store";
import { validateMarkInput } from "@/features/academics/marks-validation";

interface SubmissionRow {
  id: string;
  studentName?: string;
  assignmentTitle?: string;
  maxMarks?: number | null;
  status: string;
  responseText?: string | null;
  score?: number | null;
  feedback?: string | null;
  attachments?: Array<{ fileAssetId: string; originalName: string; mimeType: string }>;
}

export default function TeacherSubmissionReviewScreen() {
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { assignmentId } = useLocalSearchParams<{ assignmentId?: string }>();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [marksById, setMarksById] = useState<Record<string, string>>({});
  const [feedbackById, setFeedbackById] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["teacher-submissions", assignmentId, epoch],
    queryFn: () =>
      mobileApi.get<{ submissions: SubmissionRow[] }>(
        buildQueryPath("/api/v1/school/lms/submissions", { assignmentId }),
      ),
  });

  const gradeSubmission = useMutation({
    mutationFn: (payload: {
      submissionId: string;
      score?: number;
      feedback?: string;
      action: "GRADE" | "RETURN_FOR_REVISION";
      maxMarks?: number | null;
    }) => {
      if (
        payload.action === "GRADE" &&
        typeof payload.score === "number" &&
        typeof payload.maxMarks === "number" &&
        payload.score > payload.maxMarks
      ) {
        throw new Error(`Marks cannot exceed ${payload.maxMarks}.`);
      }
      return mobileApi.post(`/api/v1/school/lms/submissions/${payload.submissionId}/grade`, {
        action: payload.action,
        score: payload.score,
        feedback: payload.feedback,
      });
    },
    onSuccess: () => {
      setNotice("Submission saved.");
      void queryClient.invalidateQueries({ queryKey: ["teacher-submissions"] });
    },
    onError: (err) => {
      setNotice(err instanceof MobileApiError || err instanceof Error ? err.message : "Failed to save grade.");
    },
  });

  const rows = query.data?.submissions ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title="Submissions" showBack />}
    >
      <Toast message={notice} tone="info" onDismiss={() => setNotice(null)} />

      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No submissions to review" />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {rows.map((sub) => {
            const maxLabel = sub.maxMarks ?? 100;
            return (
              <SurfaceGroup key={sub.id} style={{ padding: spacing.lg, gap: spacing.md }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <AppText variant="rowTitle">{sub.studentName ?? "Student"}</AppText>
                    <AppText variant="micro" tone="secondary">
                      {sub.assignmentTitle ?? "Homework"}
                    </AppText>
                  </View>
                  <StatusIndicator
                    label={sub.status}
                    tone={sub.status === "GRADED" ? "success" : "info"}
                    showIcon={false}
                  />
                </View>

                {sub.responseText ? <AppText variant="body">{sub.responseText}</AppText> : null}

                {(sub.attachments ?? []).map((att) => (
                  <AppText key={att.fileAssetId} variant="micro" tone="secondary">
                    Attachment: {att.originalName}
                  </AppText>
                ))}

                <TextInputField
                  label={`Score (Max ${maxLabel})`}
                  value={marksById[sub.id] ?? (typeof sub.score === "number" ? String(sub.score) : "")}
                  onChangeText={(txt) => setMarksById((prev) => ({ ...prev, [sub.id]: txt }))}
                  keyboardType="numeric"
                />
                <TextInputField
                  label="Feedback"
                  value={feedbackById[sub.id] ?? sub.feedback ?? ""}
                  onChangeText={(txt) => setFeedbackById((prev) => ({ ...prev, [sub.id]: txt }))}
                  placeholder="Review comments"
                />
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <SecondaryButton
                      label="Return"
                      compact
                      onPress={() =>
                        gradeSubmission.mutate({
                          submissionId: sub.id,
                          action: "RETURN_FOR_REVISION",
                          feedback: feedbackById[sub.id] ?? sub.feedback ?? undefined,
                        })
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton
                      label="Publish grade"
                      compact
                      loading={gradeSubmission.isPending}
                      onPress={() => {
                          const maxMarks = sub.maxMarks ?? 100;
                          const validation = validateMarkInput(
                            marksById[sub.id] ?? String(sub.score ?? ""),
                            maxMarks,
                            "Score",
                          );
                          if (!validation.valid) {
                            setNotice(validation.message);
                          return;
                        }
                        gradeSubmission.mutate({
                          submissionId: sub.id,
                          action: "GRADE",
                            score: validation.value,
                          maxMarks: sub.maxMarks,
                          feedback: feedbackById[sub.id] ?? sub.feedback ?? undefined,
                        });
                      }}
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
