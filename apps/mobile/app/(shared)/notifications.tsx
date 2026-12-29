import React from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, Settings } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  IconButton,
  NotificationRow,
  NotificationSkeleton,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useLibraryLocale } from "@/features/librarian/library-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { parseAndValidateDeepLink } from "@/security/deep-link";
import { useAuthStore } from "@/stores/auth.store";
import { isLibrarianBootstrap } from "@/features/workspace/role-routes";

interface NotificationsPayload {
  items: Array<{
    id: string;
    title: string;
    body: string;
    createdAt: string;
    readAt?: string | null;
    actionPath?: string | null;
    actionHref?: string | null;
  }>;
  total?: number;
  unreadCount: number;
}

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { t } = useLibraryLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const activeRole = useAuthStore((s) => s.activeRole);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const { category } = useLocalSearchParams<{ category?: string }>();
  const librarian = activeRole === "EMPLOYEE" && isLibrarianBootstrap(bootstrap) &&
    bootstrap?.capabilities.permissions.includes("library.view");
  const libraryOnly = librarian && category === "library";

  const [page,setPage]=React.useState(0);
  const query = useQuery({
    queryKey: ["me-notifications", epoch, libraryOnly ? "library" : "all",libraryOnly?page:0],
    queryFn: ({ signal }) => mobileApi.get<NotificationsPayload>(
      MOBILE_ENDPOINTS.notificationsMe + (libraryOnly ? "?category=library"+(page?"&page="+page:"") : ""), { signal },
    ),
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
          title={t(libraryOnly ? "Library notifications" : "Notifications")}
          subtitle={query.data && query.data.unreadCount > 0 ? `${query.data.unreadCount} unread` : undefined}
          showBack
          rightAction={
            <IconButton
              accessibilityLabel="Notification preferences"
              icon={<Settings size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
              onPress={() => router.push("/(shared)/notification-preferences")}
            />
          }
        />
      }
    >
      {libraryOnly ? <AppButton label={t("All notifications")} variant="outline" onPress={() => router.setParams({ category: "all" })} /> : null}
      {!libraryOnly && query.data && query.data.unreadCount > 0 ? (
        <View style={{ alignItems: "flex-end" }}>
          <AppButton
            label={markAllRead.isPending ? t("Loading") : "Mark all read"}
            variant="secondary"
            compact
            onPress={() => markAllRead.mutate()}
            loading={markAllRead.isPending}
            icon={<CheckCheck size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
      ) : null}

      {query.isLoading ? (
        <NotificationSkeleton />
      ) : query.isError ? (
        <ApiQueryErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : !query.data?.items?.length ? (
        <EmptyState title={t("No new notifications")} />
      ) : (
        <SurfaceGroup>
          {query.data.items.map((item, idx, arr) => (
            <NotificationRow
              key={item.id}
              title={item.title}
              body={item.body}
              timestamp={new Date(item.createdAt).toLocaleDateString()}
              unread={!item.readAt}
              showDivider={idx < arr.length - 1}
              onPress={() => {
                markRead.mutate(item.id);
                const rawTarget = item.actionHref ?? item.actionPath;
                if (librarian && rawTarget === "/portal/library/reservations") {
                  router.push({ pathname: "/(librarian)/loans", params: { filter: "reservations" } } as never);
                  return;
                }
                if (rawTarget) {
                  const candidate =
                    rawTarget.startsWith("https://") || rawTarget.startsWith("arclivoschool://")
                      ? rawTarget
                      : `arclivoschool://${rawTarget.replace(/^\//, "")}`;
                  const parsed = parseAndValidateDeepLink(
                    candidate,
                    undefined,
                    activeRole ?? undefined,
                  );
                  if (parsed.accepted && parsed.targetPath) {
                    router.push(parsed.targetPath as never);
                  }
                }
              }}
            />
          ))}
        </SurfaceGroup>
      )}
      {libraryOnly&&page>0?<AppButton label={t("Previous")} onPress={()=>setPage(page-1)}/>:null}
      {libraryOnly&&(page+1)*20<(query.data?.total??0)?<AppButton label={t("Next")} onPress={()=>setPage(page+1)}/>:null}
    </AppScreen>
  );
}
