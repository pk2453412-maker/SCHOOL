import { useStudentQueryKey } from "@/features/student/student-queries";
import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  EmptyState,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface Discussion {
  id: string;
  title: string;
  isAnnouncement: boolean;
  isResolved: boolean;
  isLocked: boolean;
  updatedAt: string;
  messages: Array<{
    id: string;
    authorRoleHint: string;
    messageBody: string;
    createdAt: string;
  }>;
}

export default function StudentDiscussionsScreen() {
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const query = useQuery({
    queryKey: useStudentQueryKey(["student-discussions", epoch]),
    queryFn: ({ signal }) =>
      mobileApi.get<{ discussions: Discussion[] }>(
        MOBILE_ENDPOINTS.studentDiscussions,
        { signal },
      ),
  });

  return (
    <AppScreen header={<ScreenHeader title={t("Class discussions")} showBack />}>
      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (query.data?.discussions ?? []).length === 0 ? (
        <EmptyState
          title={t("No class discussions")}
          description={t("Approved discussions for your enrolled classrooms will appear here.")}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {(query.data?.discussions ?? []).map((discussion) => (
            <View key={discussion.id} style={{ gap: spacing.sm }}>
              <SectionHeader title={discussion.title} />
              <AppText variant="meta" tone="secondary">
                {[
                  discussion.isAnnouncement ? t("Announcement") : t("Discussion"),
                  discussion.isResolved ? t("Resolved") : null,
                  discussion.isLocked ? t("Locked") : null,
                ].filter(Boolean).join(" · ")}
              </AppText>
              <SurfaceGroup>
                {discussion.messages.length === 0 ? (
                  <View style={{ padding: spacing.md }}>
                    <AppText variant="body" tone="secondary">
                      {t("No messages yet")}
                    </AppText>
                  </View>
                ) : (
                  discussion.messages.slice(-5).map((message, index, rows) => (
                    <View
                      key={message.id}
                      style={{
                        padding: spacing.md,
                        borderBottomWidth: index < rows.length - 1 ? 1 : 0,
                      }}
                    >
                      <AppText variant="meta" tone="secondary">
                        {message.authorRoleHint}
                      </AppText>
                      <AppText variant="body">{message.messageBody}</AppText>
                    </View>
                  ))
                )}
              </SurfaceGroup>
            </View>
          ))}
        </View>
      )}
    </AppScreen>
  );
}
