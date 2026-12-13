import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Calendar, MessageCircle } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function ParentMessagesScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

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
  });

  const announcementsQ = useQuery({
    queryKey: ["parent-announcements", epoch],
    queryFn: () =>
      mobileApi.get<Array<{ id: string; title: string; body?: string; publishedAt?: string }>>(
        "/api/v1/school/communication/announcements",
      ),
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
      header={<AppHeader title={t("Messages")} subtitle="Authorized school communication only" />}
    >
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <AppButton
            label="Book PTM Meeting"
            onPress={() => router.push("/(parent)/meetings")}
            icon={<Calendar size={15} color={colors.accentForeground} />}
          />
        </View>
        <View style={{ flex: 1 }}>
          <AppButton
            label="Fee / Academic Enquiry"
            variant="secondary"
            onPress={() => router.push("/(shared)/requests")}
            icon={<MessageCircle size={15} color={colors.text} />}
          />
        </View>
      </View>

      <AppCard title="School Announcements">
        {announcementsQ.isLoading ? (
          <AppSkeleton lines={3} height={28} />
        ) : announcements.length === 0 ? (
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>No announcements posted.</Text>
        ) : (
          announcements.slice(0, 8).map((a) => (
            <View key={a.id} style={{ paddingVertical: 5 }}>
              <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>{a.title}</Text>
              {a.body ? (
                <Text numberOfLines={2} style={{ fontSize: 12, color: colors.textSecondary }}>
                  {a.body}
                </Text>
              ) : null}
            </View>
          ))
        )}
      </AppCard>

      <AppCard
        title="School Message Threads"
        subtitle="Employee private phone numbers are always shielded."
      >
        {inboxQuery.isLoading ? (
          <AppSkeleton lines={3} height={34} />
        ) : inboxQuery.isError ? (
          <AppErrorState message="Could not load school messages." onRetry={() => void inboxQuery.refetch()} />
        ) : conversations.length === 0 ? (
          <AppEmptyState
            title="No active threads"
            description="Submit a school enquiry or PTM request above to communicate safely with teachers or office staff."
          />
        ) : (
          conversations.map((conv) => (
            <AppCard
              key={conv.id}
              title={conv.subject ?? "School Conversation"}
              subtitle={`${conv.channel ?? "PORTAL"} • ${conv.status ?? "OPEN"}`}
            >
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                Updated {conv.updatedAt ? new Date(conv.updatedAt).toLocaleString() : "-"}
              </Text>
            </AppCard>
          ))
        )}
      </AppCard>
    </AppScreen>
  );
}
