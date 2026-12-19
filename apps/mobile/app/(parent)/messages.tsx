import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Bell, Calendar, MessageCircle } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import {
  useParentMessagesOverview,
  useSendParentTeacherMessage,
  useSwitchParentChild,
} from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentUpdatesAndMessagesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const caps = useMobileCapabilities();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const [tab, setTab] = useState<"UPDATES" | "TEACHERS">("UPDATES");
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [subject, setSubject] = useState("");
  const [messageText, setMessageText] = useState("");
  const [composeErr, setComposeErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const announcementsQ = useQuery({
    queryKey: ["parent-announcements", epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<
        Array<{ id: string; title: string; body?: string; content?: string; publishedAt?: string; priority?: string }>
      >(MOBILE_ENDPOINTS.commAnnouncements, { signal }),
    enabled: caps.canViewSchoolNotices,
  });

  const notificationsQ = useQuery({
    queryKey: ["parent-notif-summary", epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{
        unreadCount?: number;
        items?: Array<{ id: string; title: string; body?: string; readAt?: string | null; createdAt?: string }>;
      }>(MOBILE_ENDPOINTS.notificationsMe, { signal }),
  });

  const teacherMsgQ = useParentMessagesOverview(activeChild?.id, Boolean(activeChild));
  const sendMutation = useSendParentTeacherMessage();

  const teachers = teacherMsgQ.data?.teachers ?? [];
  const threads = teacherMsgQ.data?.threads ?? [];
  const announcements = Array.isArray(announcementsQ.data) ? announcementsQ.data : [];
  const notifItems = notificationsQ.data?.items ?? [];

  const handleOpenCompose = (teacherEmployeeId?: string) => {
    setSelectedTeacherId(teacherEmployeeId ?? teachers[0]?.employeeId ?? "");
    setSubject("");
    setMessageText("");
    setComposeErr(null);
    setComposerOpen(true);
  };

  const handleSendNewThread = () => {
    if (!activeChild || !selectedTeacherId) {
      setComposeErr(t("Select an assigned teacher first."));
      return;
    }
    if (messageText.trim().length < 2) {
      setComposeErr(t("Enter your message before sending."));
      return;
    }
    sendMutation.mutate(
      {
        studentId: activeChild.id,
        teacherEmployeeId: selectedTeacherId,
        subject: subject.trim() || `${activeChild.fullName} · Academic enquiry`,
        message: messageText.trim(),
      },
      {
        onSuccess: (res) => {
          setComposerOpen(false);
          setToast(t("Message sent via moderated school channel."));
          router.push({
            pathname: "/(parent)/conversations/[id]",
            params: { id: res.conversationId },
          });
        },
        onError: (err) => setComposeErr(toConciseErrorMessage(err)),
      },
    );
  };

  return (
    <AppScreen
      refreshing={announcementsQ.isRefetching || teacherMsgQ.isRefetching || notificationsQ.isRefetching}
      onRefresh={() => {
        if (caps.canViewSchoolNotices) void announcementsQ.refetch();
        void notificationsQ.refetch();
        if (activeChild) void teacherMsgQ.refetch();
      }}
      header={<ScreenHeader title={t("Updates")} subtitle={activeChild?.fullName} />}
    >
      {toast ? <Toast message={toast} tone="success" /> : null}

      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <PrimaryButton
            label={t("Book PTM")}
            compact
            onPress={() => router.push("/(parent)/meetings")}
            icon={<Calendar size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label={t("School Calendar")}
            compact
            onPress={() => router.push("/(parent)/calendar")}
            icon={<Bell size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
      </View>

      <SegmentedControl
        value={tab}
        onChange={(v) => setTab(v as "UPDATES" | "TEACHERS")}
        options={[
          { label: t("Notices & Inbox"), value: "UPDATES" },
          { label: t("Teachers"), value: "TEACHERS" },
        ]}
      />

      {tab === "UPDATES" ? (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Notifications")}
              actionLabel={t("Open Inbox")}
              onActionPress={() => router.push("/(shared)/notifications")}
            />
            {notificationsQ.isLoading ? (
              <ListSkeleton rows={2} />
            ) : notifItems.length === 0 ? (
              <EmptyState title={t("All caught up")} />
            ) : (
              <SurfaceGroup>
                {notifItems.slice(0, 4).map((n, idx, arr) => (
                  <ListRow
                    key={n.id}
                    title={n.title}
                    subtitle={n.body}
                    trailing={
                      !n.readAt ? (
                        <StatusIndicator label={t("Unread")} tone="accent" showIcon={false} />
                      ) : undefined
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push("/(shared)/notifications")}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("School & Class Announcements")} />
            {!caps.canViewSchoolNotices ? (
              <EmptyState title={t("Announcements unavailable for this profile")} />
            ) : announcementsQ.isLoading ? (
              <ListSkeleton rows={3} />
            ) : announcementsQ.isError ? (
              <ApiQueryErrorState error={announcementsQ.error} onRetry={() => void announcementsQ.refetch()} />
            ) : announcements.length === 0 ? (
              <EmptyState title={t("No school announcements")} />
            ) : (
              <SurfaceGroup>
                {announcements.slice(0, 12).map((ann, idx, arr) => (
                  <ListRow
                    key={ann.id}
                    title={ann.title}
                    subtitle={ann.content ?? ann.body ?? ""}
                    trailing={
                      ann.priority ? (
                        <StatusIndicator
                          label={ann.priority}
                          tone={ann.priority === "EMERGENCY" ? "error" : "info"}
                          showIcon={false}
                        />
                      ) : undefined
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      ) : !activeChild ? (
        <EmptyState title={t("Select a child to contact assigned teachers")} />
      ) : teacherMsgQ.isLoading ? (
        <ListSkeleton rows={4} />
      ) : teacherMsgQ.isError ? (
        <ApiQueryErrorState error={teacherMsgQ.error} onRetry={() => void teacherMsgQ.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Teacher Conversations")}
              actionLabel={teachers.length > 0 ? t("New Message") : undefined}
              onActionPress={() => handleOpenCompose()}
            />
            {threads.length === 0 ? (
              <EmptyState
                title={t("No teacher conversations yet")}
                description={t("Messages sent here go through official school communication channels.")}
              />
            ) : (
              <SurfaceGroup>
                {threads.map((th, idx, arr) => (
                  <ListRow
                    key={th.id}
                    title={th.subject || th.teacherName}
                    subtitle={`${th.teacherName} · ${th.lastMessagePreview || t("Open conversation")}`}
                    trailing={
                      th.unreadCount > 0 ? (
                        <StatusIndicator label={String(th.unreadCount)} tone="accent" showIcon={false} />
                      ) : (
                        <StatusIndicator label={th.status} tone="neutral" showIcon={false} />
                      )
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(parent)/conversations/[id]",
                        params: { id: th.id },
                      })
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Assigned Teachers")} />
            {teachers.length === 0 ? (
              <EmptyState title={t("No assigned teachers found for current enrollment")} />
            ) : (
              <SurfaceGroup>
                {teachers.map((tch, idx, arr) => (
                  <ListRow
                    key={tch.employeeId}
                    leading={<MessageCircle size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    title={tch.name}
                    subtitle={[
                      tch.roleLabel,
                      tch.subjects.length ? tch.subjects.join(", ") : null,
                      tch.officialEmail,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <SecondaryButton
                        label={t("Message")}
                        compact
                        onPress={() => handleOpenCompose(tch.employeeId)}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}

      <BottomSheet
        visible={composerOpen}
        title={t("Message Assigned Teacher")}
        onClose={() => setComposerOpen(false)}
      >
        <SelectInput
          label={t("Teacher")}
          value={selectedTeacherId}
          options={teachers.map((tch) => ({
            label: `${tch.name} (${tch.subjects[0] || tch.roleLabel})`,
            value: tch.employeeId,
          }))}
          onSelect={setSelectedTeacherId}
        />
        <TextInputField
          label={t("Subject")}
          value={subject}
          onChangeText={setSubject}
          placeholder={t("Topic (e.g., Homework question)")}
        />
        <TextInputField
          label={t("Message")}
          required
          value={messageText}
          onChangeText={setMessageText}
          placeholder={t("Write a concise academic question")}
          multiline
          numberOfLines={3}
        />
        <AppText variant="micro" tone="secondary">
          {t("Safeguarded school channel — private contact numbers are never shared.")}
        </AppText>
        {composeErr ? (
          <AppText variant="micro" color={colors.error}>
            {composeErr}
          </AppText>
        ) : null}
        <PrimaryButton
          label={sendMutation.isPending ? t("Sending...") : t("Send Message")}
          loading={sendMutation.isPending}
          disabled={sendMutation.isPending || !messageText.trim() || !selectedTeacherId}
          onPress={handleSendNewThread}
        />
      </BottomSheet>
    </AppScreen>
  );
}
