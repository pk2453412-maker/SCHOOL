import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Send } from "lucide-react-native";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  EmptyState,
  ICON_STROKE_WIDTH,
  PrimaryButton,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import {
  useSendTeacherReply,
  useTeacherThreadDetail,
} from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherConversationThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const threadQ = useTeacherThreadDetail(id);
  const sendMutation = useSendTeacherReply(id);
  const [replyText, setReplyText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSend = () => {
    if (!replyText.trim() || sendMutation.isPending) return;
    setErrorMsg(null);
    sendMutation.mutate(replyText.trim(), {
      onSuccess: () => setReplyText(""),
      onError: (err) => setErrorMsg(toConciseErrorMessage(err)),
    });
  };

  return (
    <AppScreen
      refreshing={threadQ.isRefetching}
      onRefresh={() => void threadQ.refetch()}
      header={
        <ScreenHeader
          title={threadQ.data?.subject ?? t("Conversation")}
          subtitle={threadQ.data?.parentName}
          showBack
        />
      }
    >
      {threadQ.isError ? (
        <ApiQueryErrorState error={threadQ.error} onRetry={() => void threadQ.refetch()} />
      ) : !threadQ.data ? (
        <EmptyState title={t("Loading conversation...")} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <AppText variant="micro" tone="secondary">
              {t("Official moderated school conversation")}
            </AppText>
            <StatusIndicator label={threadQ.data.status} tone="info" showIcon={false} />
          </View>

          {threadQ.data.messages.map((msg) => {
            const isTeacher = msg.senderKind === "TEACHER";
            return (
              <View
                key={msg.id}
                style={{
                  alignSelf: isTeacher ? "flex-end" : "flex-start",
                  maxWidth: "88%",
                  backgroundColor: isTeacher ? colors.accentSoft : colors.surface,
                  borderColor: isTeacher ? colors.accentBorder : colors.border,
                  borderWidth: 1,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  gap: 4,
                }}
              >
                <AppText variant="micro" tone="secondary">
                  {msg.senderLabel} · {msg.sentAt.slice(0, 16).replace("T", " ")}
                </AppText>
                <AppText variant="body">{msg.body}</AppText>
              </View>
            );
          })}

          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
            <TextInputField
              label={t("Reply")}
              value={replyText}
              onChangeText={setReplyText}
              placeholder={t("Write a reply...")}
              multiline
              numberOfLines={2}
            />
            {errorMsg ? (
              <AppText variant="micro" color={colors.error}>
                {errorMsg}
              </AppText>
            ) : null}
            <PrimaryButton
              label={sendMutation.isPending ? t("Sending...") : t("Send")}
              loading={sendMutation.isPending}
              disabled={sendMutation.isPending || !replyText.trim()}
              onPress={handleSend}
              icon={<Send size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
