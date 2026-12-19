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
import { useAppLocale } from "@/localization/i18n";
import {
  useParentThreadDetail,
  useSendParentTeacherMessage,
} from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentConversationThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const childrenList = useAuthStore((s) => s.bootstrap?.workspaces.identities.children ?? []);
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const threadQ = useParentThreadDetail(activeChild?.id, id);
  const sendMutation = useSendParentTeacherMessage();

  const [replyText, setReplyText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSend = () => {
    if (!activeChild || !id || !replyText.trim() || sendMutation.isPending) return;
    setErrorMsg(null);
    sendMutation.mutate(
      {
        studentId: activeChild.id,
        conversationId: id,
        message: replyText.trim(),
      },
      {
        onSuccess: () => setReplyText(""),
        onError: (err) => setErrorMsg(toConciseErrorMessage(err)),
      },
    );
  };

  return (
    <AppScreen
      refreshing={threadQ.isRefetching}
      onRefresh={() => void threadQ.refetch()}
      header={
        <ScreenHeader
          title={threadQ.data?.conversation.subject ?? t("Teacher Conversation")}
          subtitle={activeChild?.fullName}
          showBack
        />
      }
    >
      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : threadQ.isError ? (
        <ApiQueryErrorState error={threadQ.error} onRetry={() => void threadQ.refetch()} />
      ) : !threadQ.data ? (
        <EmptyState title={t("Loading conversation...")} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <AppText variant="micro" tone="secondary">
              {t("Official moderated school conversation")}
            </AppText>
            <StatusIndicator label={threadQ.data.conversation.status} tone="info" showIcon={false} />
          </View>

          {threadQ.data.messages.length === 0 ? (
            <EmptyState title={t("No messages in this thread yet")} />
          ) : (
            <View style={{ gap: spacing.sm }}>
              {threadQ.data.messages.map((msg) => {
                const isParent = msg.direction === "INBOUND";
                return (
                  <View
                    key={msg.id}
                    style={{
                      alignSelf: isParent ? "flex-end" : "flex-start",
                      maxWidth: "88%",
                      backgroundColor: isParent ? colors.accentSoft : colors.surface,
                      borderColor: isParent ? colors.accentBorder : colors.border,
                      borderWidth: 1,
                      borderRadius: radius.md,
                      padding: spacing.md,
                      gap: 4,
                    }}
                  >
                    <AppText variant="micro" tone="secondary">
                      {isParent ? t("Parent") : t("Teacher / School")} · {msg.sentAt.slice(0, 16).replace("T", " ")}
                    </AppText>
                    <AppText variant="body">{msg.text}</AppText>
                  </View>
                );
              })}
            </View>
          )}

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
