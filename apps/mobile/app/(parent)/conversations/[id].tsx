import { schoolDateTime } from "@arclivo/portal-core";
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
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const childrenList = useAuthStore((s) => s.bootstrap?.workspaces.identities.children ?? []);
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const zone = useAuthStore((s) => s.bootstrap?.school.timezone) ?? "Asia/Kolkata";
  const canAccess = Boolean(activeChild?.can_access_academics && id);
  const threadQ = useParentThreadDetail(canAccess ? activeChild?.id : null, id);
  const sendMutation = useSendParentTeacherMessage();

  const [replyText, setReplyText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSend = () => {
    if (!activeChild || !canAccess || !id || !replyText.trim() || sendMutation.isPending) return;
    setErrorMsg(null);
    sendMutation.mutate(
      {
        studentId: activeChild.id,
        conversationId: id,
        bodyText: replyText.trim(),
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
      onRefresh={canAccess ? () => void threadQ.refetch() : undefined}
      header={
        <ScreenHeader
          title={threadQ.data?.subject ?? t("Teacher Conversation")}
          subtitle={activeChild?.fullName}
          showBack
        />
      }
    >
      {!canAccess ? (
        <EmptyState title={t("Teacher messaging requires academic access")} />
      ) : threadQ.isError ? (
        <ApiQueryErrorState error={threadQ.error} onRetry={() => void threadQ.refetch()} />
      ) : !threadQ.data ? (
        <EmptyState title={t("Loading conversation...")} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <View
            style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
          >
            <AppText variant="micro" tone="secondary">
              {t("Official moderated school conversation")}
            </AppText>
            <StatusIndicator label={threadQ.data.status} tone="info" showIcon={false} />
          </View>

          {threadQ.data.messages.length === 0 ? (
            <EmptyState title={t("No messages in this thread yet")} />
          ) : (
            <View style={{ gap: spacing.sm }}>
              {threadQ.data.messages.map((msg) => {
                const isParent = msg.senderKind === "PARENT";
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
                      {isParent ? t("Parent") : t("Teacher / School")} ·{" "}
                      {schoolDateTime(msg.sentAt, zone)}
                    </AppText>
                    <AppText variant="body">{msg.body}</AppText>
                  </View>
                );
              })}
            </View>
          )}

          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
            <TextInputField
              label={t("Reply")}
              maxLength={2000}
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
              icon={
                <Send size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />
              }
            />
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
