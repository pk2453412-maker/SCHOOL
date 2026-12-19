import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Calendar, MessageCircle, Megaphone } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentMessagesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const inboxQuery = useQuery({
    queryKey: ["parent-comm-inbox", epoch],
    queryFn: () =>
      mobileApi.get<{
        conversations?: Array<{
          id: string;
          subject?: string | null;
          channel?: string;
          status?: string;
          updatedAt?: string;
        }>;
      }>("/api/v1/school/communication/inbox"),
    enabled: caps.canViewCommInbox,
  });

  const announcementsQ = useQuery({
    queryKey: ["parent-announcements", epoch],
    queryFn: () =>
      mobileApi.get<Array<{ id: string; title: string; body?: string; content?: string; publishedAt?: string }>>(
        "/api/v1/school/communication/announcements",
      ),
    enabled: caps.canViewSchoolNotices,
  });

  const conversations = inboxQuery.data?.conversations ?? [];
  const announcements = Array.isArray(announcementsQ.data) ? announcementsQ.data : [];

  return (
    <AppScreen
      refreshing={inboxQuery.isRefetching || announcementsQ.isRefetching}
      onRefresh={() => {
        void inboxQuery.refetch();
        void announcementsQ.refetch();
      }}
      header={<ScreenHeader title={t("Updates")} />}
    >
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <PrimaryButton
            label="Book PTM"
            compact
            onPress={() => router.push("/(parent)/meetings")}
            icon={<Calendar size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label="School enquiry"
            compact
            onPress={() => router.push("/(shared)/requests")}
            icon={<MessageCircle size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Announcements" />
        {announcementsQ.isLoading ? (
          <ListSkeleton rows={3} />
        ) : announcementsQ.isError ? (
          <ApiQueryErrorState
            error={announcementsQ.error}
            onRetry={() => void announcementsQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : announcements.length === 0 ? (
          <EmptyState title="No announcements posted" />
        ) : (
          <SurfaceGroup>
            {announcements.slice(0, 8).map((a, idx, arr) => (
              <ListRow
                key={a.id}
                title={a.title}
                subtitle={a.content ?? a.body}
                leading={<Megaphone size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
      </View>

      {caps.canViewCommInbox ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Message threads" />
          {inboxQuery.isLoading ? (
            <ListSkeleton rows={3} />
          ) : inboxQuery.isError ? (
            <ApiQueryErrorState
              error={inboxQuery.error}
              onRetry={() => void inboxQuery.refetch()}
              onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
            />
          ) : conversations.length === 0 ? (
            <EmptyState title="No active threads" />
          ) : (
            <SurfaceGroup>
              {conversations.map((conv, idx) => (
                <ListRow
                  key={conv.id}
                  title={conv.subject ?? "School message"}
                  subtitle={`${conv.channel ?? "PORTAL"} · ${conv.updatedAt ? new Date(conv.updatedAt).toLocaleDateString() : "–"}`}
                  trailing={<StatusIndicator label={conv.status ?? "OPEN"} tone="info" showIcon={false} />}
                  showDivider={idx < conversations.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}
    </AppScreen>
  );
}
