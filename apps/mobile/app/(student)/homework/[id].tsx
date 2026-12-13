import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CloudOff, Send } from "lucide-react-native";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AssignmentUpload } from "@/components/forms/media-security-widgets";
import { AppButton, AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { useAppTheme } from "@/theme/ThemeProvider";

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
  const { colors } = useAppTheme();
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
      setNotice(
        submitNow
          ? "Confirmed submitted on server."
          : "Draft saved on server.",
      );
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
        setNotice("Saved locally as offline draft (not marked submitted until confirmed online).");
      } else {
        setNotice(err instanceof Error ? err.message : "Homework action failed.");
      }
    },
  });

  return (
    <AppScreen header={<AppHeader title={assignment?.title ?? "Homework"} showBack />}>
      {query.isLoading ? (
        <AppSkeleton lines={4} height={42} />
      ) : query.isError ? (
        <AppErrorState message="Could not load homework details." onRetry={() => void query.refetch()} />
      ) : !assignment ? (
        <AppErrorState message="Assignment was not found in your active courses." onRetry={() => router.back()} />
      ) : (
        <View style={{ gap: 14 }}>
          <AppCard
            title={assignment.title}
            subtitle={[
              assignment.subjectName,
              assignment.dueAt ? `Due ${assignment.dueAt.slice(0, 10)}` : null,
              `Status: ${existingSub?.status ?? "NOT_SUBMITTED"}`,
            ]
              .filter(Boolean)
              .join(" • ")}
          >
            <Text style={{ fontSize: 13, color: colors.text, lineHeight: 20 }}>
              {assignment.instructions || "Follow teacher instructions and attach your completed work."}
            </Text>
            {typeof existingSub?.score === "number" ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                <CheckCircle2 size={16} color={colors.success} />
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.success }}>
                  Published Score: {existingSub.score}
                  {assignment.maxMarks ? ` / ${assignment.maxMarks}` : ""}
                </Text>
              </View>
            ) : null}
            {existingSub?.feedback ? (
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                Teacher feedback: {existingSub.feedback}
              </Text>
            ) : null}
          </AppCard>

          <AppCard title="Your Answer & Draft">
            <AppInput
              label="Written Response"
              value={responseText}
              onChangeText={setResponseText}
              multiline
              numberOfLines={4}
              placeholder="Write your homework response here..."
            />
            {attachmentNames.length > 0 ? (
              <Text style={{ fontSize: 12, color: colors.success, fontWeight: "600" }}>
                Uploaded attachments: {attachmentNames.join(", ")}
              </Text>
            ) : null}
          </AppCard>

          <AssignmentUpload
            uploadPath={`/api/v1/mobile/student/homework/${id}/upload`}
            onUploaded={(file) => {
              setAttachmentIds((prev) => [...prev, file.fileAssetId]);
              setAttachmentNames((prev) => [...prev, file.originalName]);
              setNotice(`Uploaded ${file.originalName} safely.`);
            }}
          />

          {notice ? (
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.accent }}>{notice}</Text>
          ) : null}

          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <AppButton
                label="Save Draft"
                variant="secondary"
                disabled={submitMutation.isPending}
                onPress={() => submitMutation.mutate(false)}
                icon={<CloudOff size={15} color={colors.text} />}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppButton
                label="Submit Final"
                loading={submitMutation.isPending}
                onPress={() => submitMutation.mutate(true)}
                icon={<Send size={15} color={colors.accentForeground} />}
              />
            </View>
          </View>
        </View>
      )}
    </AppScreen>
  );
}
