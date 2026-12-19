import React from "react";
import { useRouter } from "expo-router";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
} from "@/design-system";
import { useTeacherMessagesInbox } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherMessagesInboxScreen() {
  const router = useRouter();
  const { t } = useAppLocale();
  const msgQ = useTeacherMessagesInbox();
  const threads = msgQ.data?.threads ?? [];

  return (
    <AppScreen
      refreshing={msgQ.isRefetching}
      onRefresh={() => void msgQ.refetch()}
      header={<ScreenHeader title={t("Parent Messages")} showBack />}
    >
      {msgQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : msgQ.isError ? (
        <ApiQueryErrorState error={msgQ.error} onRetry={() => void msgQ.refetch()} />
      ) : threads.length === 0 ? (
        <EmptyState
          title={t("No messages yet")}
          description={t("Official moderated parent enquiries appear here.")}
        />
      ) : (
        <SurfaceGroup>
          {threads.map((th, idx, arr) => (
            <ListRow
              key={th.id}
              title={th.subject || th.parentName}
              subtitle={[th.studentName, th.parentName, th.lastMessagePreview]
                .filter(Boolean)
                .join(" · ")}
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
                  pathname: "/(teacher)/conversations/[id]",
                  params: { id: th.id },
                })
              }
            />
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
