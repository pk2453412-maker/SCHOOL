import React, { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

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
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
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
        throw new Error(`Marks cannot exceed maximum configured marks (${payload.maxMarks}).`);
      }
      return mobileApi.post(`/api/v1/school/lms/submissions/${payload.submissionId}/grade`, {
        action: payload.action,
        score: payload.score,
        feedback: payload.feedback,
      });
    },
    onSuccess: () => {
      setNotice("Submission review saved.");
      void queryClient.invalidateQueries({ queryKey: ["teacher-submissions"] });
    },
    onError: (err) => {
      setNotice(err instanceof MobileApiError || err instanceof Error ? err.message : "Could not grade submission.");
    },
  });

  const rows = query.data?.submissions ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title="Submission Review" showBack />}
    >
      {notice ? <Text style={{ fontSize: 13, fontWeight: "600", color: colors.accent }}>{notice}</Text> : null}

      {query.isLoading ? (
        <AppSkeleton lines={4} height={54} />
      ) : query.isError ? (
        <AppErrorState message="Could not load student submissions." onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <AppEmptyState
          title="No submissions to review"
          description="Submitted student answers and attachments for your classes appear here."
        />
      ) : (
        rows.map((sub) => {
          const maxLabel = sub.maxMarks ?? 100;
          return (
            <AppCard
              key={sub.id}
              title={sub.studentName ?? "Student Submission"}
              subtitle={`${sub.assignmentTitle ?? "Homework"} • ${sub.status}`}
            >
              {sub.responseText ? (
                <Text style={{ fontSize: 13, color: colors.text }}>{sub.responseText}</Text>
              ) : null}

              {(sub.attachments ?? []).map((att) => (
                <AppButton
                  key={att.fileAssetId}
                  label={`Preview: ${att.originalName}`}
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: "/(shared)/document-viewer",
                      params: {
                        title: att.originalName,
                        path: `/api/v1/school/lms/submissions/${sub.id}`,
                        mimeType: att.mimeType,
                        sensitive: "1",
                      },
                    })
                  }
                />
              ))}

              <AppInput
                label={`Score (Max ${maxLabel})`}
                value={marksById[sub.id] ?? (typeof sub.score === "number" ? String(sub.score) : "")}
                onChangeText={(txt) => setMarksById((prev) => ({ ...prev, [sub.id]: txt }))}
                keyboardType="numeric"
              />
              <AppInput
                label="Teacher Feedback"
                value={feedbackById[sub.id] ?? sub.feedback ?? ""}
                onChangeText={(txt) => setFeedbackById((prev) => ({ ...prev, [sub.id]: txt }))}
                placeholder="Constructive review notes"
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Return Revision"
                    variant="outline"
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
                  <AppButton
                    label="Publish Grade"
                    loading={gradeSubmission.isPending}
                    onPress={() => {
                      const raw = Number.parseFloat(marksById[sub.id] ?? String(sub.score ?? ""));
                      if (!Number.isFinite(raw) || raw < 0) {
                        setNotice("Enter a valid non-negative score before publishing.");
                        return;
                      }
                      gradeSubmission.mutate({
                        submissionId: sub.id,
                        action: "GRADE",
                        score: raw,
                        maxMarks: sub.maxMarks,
                        feedback: feedbackById[sub.id] ?? sub.feedback ?? undefined,
                      });
                    }}
                  />
                </View>
              </View>
            </AppCard>
          );
        })
      )}
    </AppScreen>
  );
}
