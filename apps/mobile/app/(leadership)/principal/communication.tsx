import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, Megaphone, MessageSquare, Plus, Send } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  BottomSheet,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface InboxThread {
  id: string;
  subject?: string;
  participantName?: string;
  channel?: string;
  status: string;
  unreadCount?: number;
  lastMessagePreview?: string;
}

interface CampaignRow {
  id: string;
  name: string;
  channel: string;
  status: string;
  recipientCount?: number;
}

export default function PrincipalCommunicationHubScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"INBOX" | "ANNOUNCEMENTS" | "CAMPAIGNS" | "GOVERNANCE">("INBOX");
  const [replyThread, setReplyThread] = useState<InboxThread | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [annOpen, setAnnOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const overviewQ = useQuery({
    queryKey: ["principal-comm-overview", schoolId, epoch],
    enabled: Boolean(schoolId) && (caps.canViewNotices || caps.canManageCommunication),
    queryFn: ({ signal }) =>
      mobileApi.get<{
        totalOutbound?: number;
        deliveredCount?: number;
        unreadInboxMessages?: number;
        openConversations?: number;
      }>("/api/v1/school/communication", { signal }),
  });

  const inboxQ = useQuery({
    queryKey: ["principal-comm-inbox", schoolId, epoch],
    enabled: Boolean(schoolId) && tab === "INBOX" && (caps.canViewCommInbox || caps.canManageCommunication),
    queryFn: ({ signal }) =>
      mobileApi.get<{ conversations?: InboxThread[]; items?: InboxThread[] } | InboxThread[]>(
        "/api/v1/school/communication/inbox",
        { signal },
      ),
  });

  const annQ = useQuery({
    queryKey: ["principal-comm-announcements", schoolId, epoch],
    enabled: Boolean(schoolId) && tab === "ANNOUNCEMENTS",
    queryFn: ({ signal }) =>
      mobileApi.get<Array<{ id: string; title: string; priority?: string; status?: string }>>(
        "/api/v1/school/communication/announcements",
        { signal },
      ),
  });

  const campaignsQ = useQuery({
    queryKey: ["principal-comm-campaigns", schoolId, epoch],
    enabled: Boolean(schoolId) && tab === "CAMPAIGNS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ campaigns?: CampaignRow[]; items?: CampaignRow[] } | CampaignRow[]>(
        "/api/v1/school/communication/campaigns",
        { signal },
      ),
  });

  const logsQ = useQuery({
    queryKey: ["principal-comm-logs", schoolId, epoch],
    enabled: Boolean(schoolId) && tab === "GOVERNANCE",
    queryFn: ({ signal }) =>
      mobileApi.get<{ logs?: Array<{ id: string; channel?: string; recipient?: string; status: string }> }>(
        "/api/v1/school/communication/logs",
        { signal },
      ),
  });

  const replyM = useMutation({
    mutationFn: () => {
      if (!replyThread || !replyBody.trim()) throw new Error("Enter reply message.");
      return mobileApi.post(`/api/v1/school/communication/inbox/${replyThread.id}`, {
        action: "REPLY",
        body: replyBody.trim(),
      });
    },
    onSuccess: () => {
      setReplyThread(null);
      setReplyBody("");
      setToast({ text: "Reply sent.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-comm-inbox"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const createAnnM = useMutation({
    mutationFn: () => {
      if (!annTitle.trim() || !annBody.trim()) throw new Error("Enter announcement title and message.");
      return mobileApi.post("/api/v1/school/communication/announcements", {
        title: annTitle.trim(),
        summary: annTitle.trim(),
        bodyMarkdown: annBody.trim(),
        priority: "NORMAL",
        requiresAcknowledgement: false,
        isEmergency: false,
        targetRoles: [],
        classIds: [],
      });
    },
    onSuccess: () => {
      setAnnOpen(false);
      setAnnTitle("");
      setAnnBody("");
      setToast({ text: "Announcement created.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-comm-announcements"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const campaignActionM = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "APPROVE" | "DISPATCH" }) =>
      mobileApi.post(`/api/v1/school/communication/campaigns/${id}`, { action }),
    onSuccess: () => {
      setToast({ text: "Campaign updated.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-comm-campaigns"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  if (!caps.canViewNotices && !caps.canManageCommunication) {
    return (
      <AppScreen header={<AppHeader title={t("Communication Hub")} showBack />}>
        <PermissionDeniedState />
      </AppScreen>
    );
  }

  const inboxRows = Array.isArray(inboxQ.data)
    ? inboxQ.data
    : inboxQ.data?.conversations ?? inboxQ.data?.items ?? [];

  const campaigns = Array.isArray(campaignsQ.data)
    ? campaignsQ.data
    : campaignsQ.data?.campaigns ?? campaignsQ.data?.items ?? [];

  return (
    <AppScreen
      refreshing={overviewQ.isRefetching || inboxQ.isRefetching || annQ.isRefetching}
      onRefresh={() => {
        void overviewQ.refetch();
        if (tab === "INBOX") void inboxQ.refetch();
        if (tab === "ANNOUNCEMENTS") void annQ.refetch();
        if (tab === "CAMPAIGNS") void campaignsQ.refetch();
        if (tab === "GOVERNANCE") void logsQ.refetch();
      }}
      header={<AppHeader title={t("Communication Hub")} subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <MetricTile label="Open Threads" value={String(overviewQ.data?.openConversations ?? 0)} />
        </View>
        <View style={{ flex: 1 }}>
          <MetricTile label="Delivered Messages" value={String(overviewQ.data?.deliveredCount ?? 0)} tone="success" />
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {[
          { k: "INBOX", label: "Messages & Inbox" },
          { k: "ANNOUNCEMENTS", label: "Announcements" },
          { k: "CAMPAIGNS", label: "Campaigns" },
          { k: "GOVERNANCE", label: "Logs & Settings" },
        ].map((item) => (
          <FilterChip
            key={item.k}
            label={item.label}
            selected={tab === item.k}
            onPress={() => setTab(item.k as typeof tab)}
          />
        ))}
      </ScrollView>

      {tab === "INBOX" ? (
        inboxQ.isLoading ? (
          <ListSkeleton rows={5} />
        ) : inboxQ.isError ? (
          <ApiQueryErrorState
            error={inboxQ.error}
            onRetry={() => void inboxQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : inboxRows.length === 0 ? (
          <EmptyState title="No messages in unified inbox" />
        ) : (
          <SurfaceGroup>
            {inboxRows.map((th, idx, arr) => (
              <ListRow
                key={th.id}
                title={th.subject ?? th.participantName ?? "Message Thread"}
                subtitle={[th.channel, th.lastMessagePreview].filter(Boolean).join(" • ")}
                leading={<MessageSquare size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={<StatusIndicator label={th.status} tone="info" showIcon={false} />}
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() => setReplyThread(th)}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "ANNOUNCEMENTS" ? (
        <View style={{ gap: spacing.md }}>
          <AppButton
            label="New Internal Announcement"
            onPress={() => setAnnOpen(true)}
            icon={<Plus size={16} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
          />
          <AppButton
            label="Public Notices & CMS"
            variant="secondary"
            onPress={() => router.push("/(leadership)/notices" as never)}
          />
          {(annQ.data ?? []).length === 0 ? (
            <EmptyState title="No internal announcements yet" />
          ) : (
            <SurfaceGroup>
              {(annQ.data ?? []).map((a, idx, arr) => (
                <ListRow
                  key={a.id}
                  title={a.title}
                  leading={<Megaphone size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={<StatusIndicator label={a.priority ?? a.status ?? "PUBLISHED"} tone="info" showIcon={false} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "CAMPAIGNS" ? (
        campaigns.length === 0 ? (
          <EmptyState title="No communication campaigns" />
        ) : (
          <SurfaceGroup>
            {campaigns.map((c, idx, arr) => (
              <ListRow
                key={c.id}
                title={c.name}
                subtitle={`${c.channel} • ${c.recipientCount ?? 0} recipients`}
                leading={<Mail size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  c.status === "PENDING_APPROVAL" ? (
                    <AppButton
                      label="Approve"
                      compact
                      onPress={() => campaignActionM.mutate({ id: c.id, action: "APPROVE" })}
                    />
                  ) : (
                    <StatusIndicator label={c.status} tone="info" showIcon={false} />
                  )
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "GOVERNANCE" ? (
        <View style={{ gap: spacing.md }}>
          <AppButton
            label="Notification Preferences"
            variant="secondary"
            onPress={() => router.push("/(shared)/notification-preferences" as never)}
          />
          <SectionHeader title="Delivery Logs" />
          {(logsQ.data?.logs ?? []).length === 0 ? (
            <EmptyState title="No recent outbound delivery logs" />
          ) : (
            <SurfaceGroup>
              {(logsQ.data?.logs ?? []).slice(0, 25).map((lg, idx, arr) => (
                <ListRow
                  key={lg.id}
                  title={lg.recipient ?? "Recipient"}
                  subtitle={lg.channel}
                  trailing={
                    <StatusIndicator
                      label={lg.status}
                      tone={lg.status === "DELIVERED" ? "success" : "warning"}
                      showIcon={false}
                    />
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      <BottomSheet
        visible={Boolean(replyThread)}
        title={replyThread?.subject ?? "Reply to Thread"}
        onClose={() => setReplyThread(null)}
      >
        <View style={{ gap: spacing.md }}>
          <TextInputField
            label="Reply"
            required
            value={replyBody}
            onChangeText={setReplyBody}
            placeholder="Type your official response"
          />
          <AppButton
            label="Send Reply"
            loading={replyM.isPending}
            onPress={() => replyM.mutate()}
            icon={<Send size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
      </BottomSheet>

      <BottomSheet visible={annOpen} title="Publish Internal Announcement" onClose={() => setAnnOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField label="Title" required value={annTitle} onChangeText={setAnnTitle} />
          <TextInputField label="Message" required value={annBody} onChangeText={setAnnBody} />
          <AppButton label={t("Publish")} loading={createAnnM.isPending} onPress={() => createAnnM.mutate()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
