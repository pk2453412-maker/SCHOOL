import { schoolDateTime } from "@arclivo/portal-core";
import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Bell, Calendar, MessageCircle } from "lucide-react-native";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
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
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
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

  const canMessage = Boolean(activeChild?.can_access_academics);
  const canRead = Boolean(caps.canViewSchoolNotices && activeChild?.can_receive_notices);
  const [pendingOnly, setPendingOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"UPDATES" | "TEACHERS">(canRead ? "UPDATES" : "TEACHERS");
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [subject, setSubject] = useState("");
  const [messageText, setMessageText] = useState("");
  const [composeErr, setComposeErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const announcementsQ = useQuery({
    queryKey: ["parent-announcements", activeChild?.id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<
        Array<{
          id: string;
          title: string;
          body?: string;
          content?: string;
          publishedAt?: string;
          createdAt?: string;
          category?: string;
          priority?: string;
          requiresAcknowledgement?: boolean;
          acknowledgedByMe?: boolean;
        }>
      >(buildQueryPath(MOBILE_ENDPOINTS.commAnnouncements, { studentId: activeChild!.id }), {
        signal,
      }),
    enabled: canRead,
  });

  const acknowledge = useMutation({
    mutationFn: (announcementId: string) =>
      mobileApi.patch(MOBILE_ENDPOINTS.commAnnouncements, {
        announcementId,
        studentId: activeChild!.id,
      }),
    onSuccess: async () => {
      await announcementsQ.refetch();
    },
  });
  const notificationsQ = useQuery({
    queryKey: ["me-notifications", epoch, "all"],
    enabled: canRead,
    queryFn: ({ signal }) =>
      mobileApi.get<{
        unreadCount?: number;
        items?: Array<{
          id: string;
          title: string;
          body?: string;
          readAt?: string | null;
          createdAt?: string;
        }>;
      }>(MOBILE_ENDPOINTS.notificationsMe, { signal }),
  });

  const teacherMsgQ = useParentMessagesOverview(activeChild?.id, canMessage);
  const sendMutation = useSendParentTeacherMessage();

  const teachers = teacherMsgQ.data?.teachers ?? [];
  const threads = teacherMsgQ.data?.threads ?? [];
  const announcements = (announcementsQ.data ?? []).filter(
    (n) =>
      (!pendingOnly || (n.requiresAcknowledgement && !n.acknowledgedByMe)) &&
      [n.title, n.body, n.content, n.category]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const notifItems = notificationsQ.data?.items ?? [];

  const handleOpenCompose = (teacherEmployeeId?: string) => {
    setSelectedTeacherId(teacherEmployeeId ?? teachers[0]?.employeeId ?? "");
    setSubject("");
    setMessageText("");
    setComposeErr(null);
    setComposerOpen(true);
  };

  const handleSendNewThread = () => {
    if (sendMutation.isPending || !canMessage) return;
    if (subject.trim().length === 1) {
      setComposeErr(t("Enter at least two characters for the subject."));
      return;
    }
    if (!activeChild || !selectedTeacherId) {
      setComposeErr(t("Select an assigned teacher first."));
      return;
    }
    if (!messageText.trim()) {
      setComposeErr(t("Enter your message before sending."));
      return;
    }
    sendMutation.mutate(
      {
        studentId: activeChild.id,
        teacherEmployeeId: selectedTeacherId,
        subject: subject.trim() || `${activeChild.fullName} · Academic enquiry`,
        bodyText: messageText.trim(),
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
      refreshing={
        announcementsQ.isRefetching || teacherMsgQ.isRefetching || notificationsQ.isRefetching
      }
      onRefresh={() => {
        if (canRead) {
          void announcementsQ.refetch();
          void notificationsQ.refetch();
        }
        if (canMessage) void teacherMsgQ.refetch();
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
            disabled={!canMessage}
            label={t("Book PTM")}
            compact
            onPress={() => router.push("/(parent)/meetings")}
            icon={
              <Calendar size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />
            }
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

      {tab === "UPDATES" && !canRead ? (
        <EmptyState title={t("Announcements unavailable for this profile")} />
      ) : tab === "UPDATES" ? (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Account notifications")}
              actionLabel={t("Open Inbox")}
              onActionPress={() => router.push("/(shared)/notifications")}
            />
            {notificationsQ.isLoading ? (
              <ListSkeleton rows={2} />
            ) : notificationsQ.isError ? (
              <ApiQueryErrorState
                error={notificationsQ.error}
                onRetry={() => void notificationsQ.refetch()}
              />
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
            <SegmentedControl
              value={pendingOnly ? "PENDING" : "ALL"}
              options={[
                { value: "ALL", label: t("All notices") },
                { value: "PENDING", label: t("Needs action") },
              ]}
              onChange={(v) => setPendingOnly(v === "PENDING")}
            />
            <TextInputField label={t("Search notices")} value={search} onChangeText={setSearch} />
            {acknowledge.isError ? (
              <AppText tone="error">{toConciseErrorMessage(acknowledge.error)}</AppText>
            ) : null}
            {announcementsQ.isLoading ? (
              <ListSkeleton rows={3} />
            ) : announcementsQ.isError ? (
              <ApiQueryErrorState
                error={announcementsQ.error}
                onRetry={() => void announcementsQ.refetch()}
              />
            ) : !announcements.length ? (
              <EmptyState title={t("No school announcements")} />
            ) : (
              announcements.map((ann) => (
                <SurfaceGroup key={ann.id} style={{ padding: spacing.md, gap: spacing.sm }}>
                  <AppText variant="bodyMedium">{ann.title}</AppText>
                  <AppText variant="micro" tone="secondary">
                    {[
                      ann.category,
                      ann.publishedAt || ann.createdAt
                        ? schoolDateTime(
                            ann.publishedAt ?? ann.createdAt ?? "",
                            bootstrap?.school.timezone ?? "Asia/Kolkata",
                          )
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </AppText>
                  {ann.priority && ann.priority !== "NORMAL" ? (
                    <StatusIndicator label={ann.priority} tone="warning" />
                  ) : null}
                  <AppText variant="meta">{ann.content ?? ann.body}</AppText>
                  {ann.requiresAcknowledgement ? (
                    ann.acknowledgedByMe ? (
                      <StatusIndicator label={t("Acknowledged")} tone="success" />
                    ) : (
                      <SecondaryButton
                        compact
                        label={t("Acknowledge")}
                        disabled={acknowledge.isPending}
                        onPress={() => acknowledge.mutate(ann.id)}
                      />
                    )
                  ) : null}
                </SurfaceGroup>
              ))
            )}
          </View>
        </View>
      ) : !canMessage ? (
        <EmptyState title={t("Teacher messaging requires academic access")} />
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
                description={t(
                  "Messages sent here go through official school communication channels.",
                )}
              />
            ) : (
              <SurfaceGroup>
                {threads.map((th, idx, arr) => (
                  <ListRow
                    key={th.id}
                    title={th.subject || th.teacherName}
                    subtitle={`${th.teacherName} · ${th.lastMessagePreview || t("Open conversation")}`}
                    trailing={
                      th.lastFromSchool ? (
                        <StatusIndicator label={t("School reply")} tone="accent" showIcon={false} />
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
                    leading={
                      <MessageCircle
                        size={17}
                        color={colors.accent}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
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
          maxLength={180}
          value={subject}
          onChangeText={setSubject}
          placeholder={t("Topic (e.g., Homework question)")}
        />
        <TextInputField
          label={t("Message")}
          required
          maxLength={2000}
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
