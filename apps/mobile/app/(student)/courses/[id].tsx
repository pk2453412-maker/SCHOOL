import { useStudentQueryKey } from "@/features/student/student-queries";
import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { CheckCircle2, MessageSquare } from "lucide-react-native";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  NetworkStatusBanner,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  PrimaryButton,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useStudentAcademics } from "@/features/student/student-queries";
import { MessageComposer, MessageThread } from "@/components/forms/learning-attendance-widgets";

export default function StudentCourseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const caps = useMobileCapabilities();
  const qc = useQueryClient();

  const [tab, setTab] = useState<"LESSONS" | "DISCUSSIONS">("LESSONS");
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [formErr, setFormErr] = useState<string | null>(null);

  const academics = useStudentAcademics();
  const course = useMemo(
    () => academics.data?.courses.find((c) => c.id === id) ?? null,
    [academics.data?.courses, id],
  );

  const discussions = useQuery({
    queryKey: useStudentQueryKey(["student", "discussions", id]),
    enabled: Boolean(course),
    queryFn: ({ signal }) =>
      mobileApi
        .get<{
          discussions: Array<{
            id: string;
            classroomId: string;
            title: string;
            isLocked: boolean;
            updatedAt: string;
            messages: Array<{
              id: string;
              authorUserId: string;
              authorRoleHint: string;
              messageBody: string;
              createdAt: string;
            }>;
          }>;
        }>(MOBILE_ENDPOINTS.studentDiscussions, { signal })
        .then((r) => r.discussions),
  });

  const postReply = useMutation({
    mutationFn: ({ threadId, messageBody }: { threadId: string; messageBody: string }) =>
      mobileApi.post(`/api/v1/school/lms/discussions/${encodeURIComponent(threadId)}/reply`, {
        messageBody,
      }),
    onSuccess: (_d, vars) => {
      setReplyText((prev) => ({ ...prev, [vars.threadId]: "" }));
      void qc.invalidateQueries({ queryKey: ["student", "discussions", id] });
    },
    onError: (e) => setFormErr(toConciseErrorMessage(e)),
  });

  return (
    <AppScreen
      refreshing={academics.isRefetching || discussions.isRefetching}
      onRefresh={() => {
        void academics.refetch();
        void discussions.refetch();
      }}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          title={course?.title ?? t("Lessons")}
          subtitle={course ? `${course.subject.name} · ${course.code}` : undefined}
          showBack
        />
      }
    >
      <View style={{ flexDirection: "row", gap: spacing.xs }}>
        <FilterChip label={t("Lessons")} selected={tab === "LESSONS"} onPress={() => setTab("LESSONS")} />
        <FilterChip
          label="Discussions"
          selected={tab === "DISCUSSIONS"}
          onPress={() => setTab("DISCUSSIONS")}
        />
      </View>

      {academics.isLoading ? (
        <ListSkeleton rows={5} rowHeight={58} />
      ) : academics.error ? (
        <ErrorState message={toConciseErrorMessage(academics.error)} onRetry={() => void academics.refetch()} />
      ) : !course ? (
        <EmptyState title="Published course not found" />
      ) : tab === "LESSONS" ? (
        <View style={{ gap: spacing.md }}>
          {course.description ? (
            <SurfaceGroup style={{ padding: spacing.lg }}>
              <AppText variant="body" tone="secondary">
                {course.description}
              </AppText>
            </SurfaceGroup>
          ) : null}

          <SectionHeader title={t("Lessons")} />
          {course.lessons.length > 0 ? (
            <SurfaceGroup>
              {course.lessons.map((l, idx, arr) => (
                <ListRow
                  key={l.id}
                  title={`${l.displayOrder}. ${l.title}`}
                  subtitle={l.summary ?? undefined}
                  leading={
                    <CheckCircle2
                      size={18}
                      color={l.completed ? colors.success : colors.textMuted}
                      strokeWidth={ICON_STROKE_WIDTH}
                    />
                  }
                  trailing={
                    <StatusIndicator
                      label={l.completed ? t("Completed") : l.opened ? "Opened" : "New"}
                      tone={l.completed ? "success" : l.opened ? "info" : "neutral"}
                    />
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => router.push(`/(student)/lessons/${l.id}`)}
                />
              ))}
            </SurfaceGroup>
          ) : (
            <EmptyState title="No published lessons in this course yet" />
          )}
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          {formErr ? (
            <AppText variant="micro" color={colors.error}>
              {formErr}
            </AppText>
          ) : null}

          {discussions.isLoading ? (
            <ListSkeleton rows={4} rowHeight={54} />
          ) : discussions.error ? (
            <ErrorState message={toConciseErrorMessage(discussions.error)} onRetry={() => void discussions.refetch()} />
          ) : (discussions.data?.length ?? 0) > 0 ? (
            discussions.data!.map((thread) => (
              <SurfaceGroup key={thread.id} style={{ padding: spacing.lg, gap: spacing.md }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <MessageSquare size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                  <AppText variant="rowTitle" style={{ flex: 1 }}>
                    {thread.title}
                  </AppText>
                  {thread.isLocked ? <StatusIndicator label="Locked" tone="warning" /> : null}
                </View>
                <MessageThread
                  messages={thread.messages.map((m) => ({
                    id: m.id,
                    senderLabel: m.authorRoleHint,
                    body: m.messageBody,
                    sentAt: m.createdAt,
                    isOwn: m.authorRoleHint === "STUDENT",
                  }))}
                />
                {!thread.isLocked && caps.canParticipateOwnDiscussions ? (
                  <MessageComposer
                    value={replyText[thread.id] ?? ""}
                    onChangeText={(txt) => setReplyText((prev) => ({ ...prev, [thread.id]: txt }))}
                    sending={postReply.isPending}
                    placeholder="Ask a question or reply..."
                    onSend={() => {
                      const clean = (replyText[thread.id] ?? "").trim();
                      if (!clean) return;
                      postReply.mutate({ threadId: thread.id, messageBody: clean });
                    }}
                  />
                ) : null}
              </SurfaceGroup>
            ))
          ) : (
            <EmptyState title="No classroom discussions yet" description="Academic threads posted by teachers appear here." />
          )}

          {/* Moderated question shortcut when no discussion exists yet */}
          {caps.canParticipateOwnDiscussions ? (
            <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.sm }}>
              <AppText variant="rowTitle">Academic question</AppText>
              <TextInputField
                label="Topic"
                value={newTitle}
                onChangeText={setNewTitle}
                placeholder="Question topic"
              />
              <TextInputField
                label="Message"
                value={newBody}
                onChangeText={setNewBody}
                placeholder="Ask your subject teacher..."
                multiline
                numberOfLines={3}
              />
              <PrimaryButton
                label="Send to Teacher Support"
                onPress={() => {
                  if (!newTitle.trim() || !newBody.trim()) {
                    setFormErr("Enter a topic and question.");
                    return;
                  }
                  setFormErr(null);
                  router.push("/(shared)/requests");
                }}
              />
            </SurfaceGroup>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
