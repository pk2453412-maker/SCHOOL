import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CloudOff, Send } from "lucide-react-native";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AssignmentUpload } from "@/components/forms/media-security-widgets";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  DetailHeader,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListSkeleton,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";

interface HomeworkItemDetail {
  id: string;
  title: string;
  subjectName?: string | null;
  instructions?: string | null;
  dueAt?: string | null;
  maxMarks?: number | null;
  submissions?: Array<{
    id?: string;
    status: string;
    responseText?: string | null;
    score?: number | null;
    feedback?: string | null;
    version?: number;
  }>;
}

export default function StudentHomeworkDetailScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const upsertDraftOperation = useOfflineQueueStore((s) => s.upsertDraftOperation);

  const query = useQuery({
    queryKey: ["student-homework-detail", epoch],
    queryFn: () =>
      mobileApi.get<{ assignments?: HomeworkItemDetail[]; items?: HomeworkItemDetail[] }>(
        "/api/v1/school/self-service/student/homework",
      ),
  });

  const assignment = (query.data?.assignments ?? query.data?.items ?? []).find((a) => a.id === id);
  const existingSub = assignment?.submissions?.[0];

  const [responseText, setResponseText] = useState("");
  const [attachmentIds, setAttachmentIds] = useState<string[]>([]);
  const [attachmentNames, setAttachmentNames] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (existingSub?.responseText && !responseText) {
      setResponseText(existingSub.responseText);
    }
  }, [existingSub?.responseText, responseText]);

  const submitMutation = useMutation({
    mutationFn: (submitNow: boolean) =>
      mobileApi.post(`/api/v1/school/lms/assignments/${id}/submit`, {
        responseText: responseText.trim() || undefined,
        attachmentAssetIds: attachmentIds,
        submitNow,
      }),
    onSuccess: (_res, submitNow) => {
      setNotice(submitNow ? "Submitted." : "Draft saved.");
      void queryClient.invalidateQueries({ queryKey: ["student-homework-detail"] });
      void queryClient.invalidateQueries({ queryKey: ["student-homework-list"] });
      void queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    },
    onError: (err, submitNow) => {
      if (
        !submitNow &&
        err instanceof MobileApiError &&
        err.code === "NETWORK_UNREACHABLE" &&
        bootstrap
      ) {
        upsertDraftOperation({
          userId: bootstrap.user.id,
          schoolId: bootstrap.school.id,
          operationType: "HOMEWORK_DRAFT",
          resourceId: String(id),
          expectedVersion: existingSub?.version ?? 1,
          readyToSync: true,
          payload: {
            responseText: responseText.trim(),
            attachmentAssetIds: attachmentIds,
          },
        });
        setNotice("Saved offline. Will sync once online.");
      } else {
        setNotice(err instanceof Error ? err.message : "Could not save homework.");
      }
    },
  });

  return (
    <AppScreen header={<DetailHeader title={assignment?.title ?? "Homework"} />}>
      <Toast message={notice} tone="info" onDismiss={() => setNotice(null)} />

      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !assignment ? (
        <EmptyState
          title="Assignment not found"
          actionLabel="Go back"
          onAction={() => router.back()}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
              <AppText variant="meta" tone="secondary">
                {[assignment.subjectName, assignment.dueAt ? `Due ${assignment.dueAt.slice(0, 10)}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </AppText>
              <StatusIndicator
                label={existingSub?.status ?? "PENDING"}
                tone={
                  existingSub?.status === "SUBMITTED" || existingSub?.status === "GRADED"
                    ? "success"
                    : "warning"
                }
                showIcon={false}
              />
            </View>
            <AppText variant="body">
              {assignment.instructions || "Follow classroom instructions and upload your completed work."}
            </AppText>
            {typeof existingSub?.score === "number" ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, marginTop: spacing.xs }}>
                <CheckCircle2 size={16} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="bodyMedium" color={colors.success} tabular>
                  Score: {existingSub.score}
                  {assignment.maxMarks ? ` / ${assignment.maxMarks}` : ""}
                </AppText>
              </View>
            ) : null}
            {existingSub?.feedback ? (
              <AppText variant="meta" tone="secondary">
                Feedback: {existingSub.feedback}
              </AppText>
            ) : null}
          </SurfaceGroup>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Your submission" />
            <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.sm }}>
              <TextInputField
                label="Written answer"
                value={responseText}
                onChangeText={setResponseText}
                multiline
                numberOfLines={4}
                placeholder="Write your response..."
              />
              {attachmentNames.length > 0 ? (
                <AppText variant="micro" color={colors.success}>
                  Attached: {attachmentNames.join(", ")}
                </AppText>
              ) : null}
            </SurfaceGroup>
          </View>

          <AssignmentUpload
            uploadPath={`/api/v1/mobile/student/homework/${id}/upload`}
            onUploaded={(file) => {
              setAttachmentIds((prev) => [...prev, file.fileAssetId]);
              setAttachmentNames((prev) => [...prev, file.originalName]);
              setNotice(`Uploaded ${file.originalName}`);
            }}
          />

          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label="Save draft"
                disabled={submitMutation.isPending}
                onPress={() => submitMutation.mutate(false)}
                icon={<CloudOff size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            </View>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                label="Submit"
                loading={submitMutation.isPending}
                onPress={() => submitMutation.mutate(true)}
                icon={<Send size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            </View>
          </View>
        </View>
      )}
    </AppScreen>
  );
}
