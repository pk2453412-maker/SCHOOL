import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Settings } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { NotificationList } from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppHeader, AppScreen } from "@/components/ui/primitives";
import { parseAndValidateDeepLink } from "@/security/deep-link";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface NotificationsPayload {
  items: Array<{
    id: string;
    title: string;
    body: string;
    createdAt: string;
    readAt?: string | null;
    actionPath?: string | null;
  }>;
  unreadCount: number;
}

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["me-notifications", epoch],
    queryFn: () => mobileApi.get<NotificationsPayload>(MOBILE_ENDPOINTS.notificationsMe),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => mobileApi.post(`/api/v1/school/notifications/${id}/read`, {}),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["me-notifications"] }),
  });

  const markAllRead = useMutation({
    mutationFn: () => mobileApi.post("/api/v1/school/notifications/read-all", {}),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["me-notifications"] }),
  });

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <AppHeader
          title="Notifications"
          subtitle={query.data ? `${query.data.unreadCount} unread` : undefined}
          showBack
          rightAction={
            <AppButton
              label="Prefs"
              variant="secondary"
              onPress={() => router.push("/(shared)/notification-preferences")}
              icon={<Settings size={14} color={colors.text} />}
            />
          }
        />
      }
    >
      {query.data && query.data.unreadCount > 0 ? (
        <AppButton
          label={markAllRead.isPending ? "Updating..." : "Mark all notifications read"}
          variant="outline"
          onPress={() => markAllRead.mutate()}
          loading={markAllRead.isPending}
        />
      ) : null}

      {query.isLoading ? (
        <AppSkeleton lines={5} height={54} />
      ) : query.isError ? (
        <AppErrorState
          message={query.error instanceof Error ? query.error.message : "Failed to load notifications."}
          onRetry={() => void query.refetch()}
        />
      ) : !query.data?.items?.length ? (
        <AppEmptyState
          title="No notifications"
          description="School alerts, homework reminders, and approval updates will appear here."
        />
      ) : (
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            Push notifications intentionally hide sensitive marks, salary, and fee balances on lock screens. Access is revalidated when opened.
          </Text>
          <NotificationList
            items={query.data.items}
            onPressItem={(item) => {
              markRead.mutate(item.id);
              if (item.actionPath) {
                const parsed = parseAndValidateDeepLink(`arclivoschool://${item.actionPath.replace(/^\//, "")}`);
                if (parsed.accepted && parsed.targetPath) {
                  router.push(parsed.targetPath as never);
                }
              }
            }}
          />
        </View>
      )}
    </AppScreen>
  );
}
