import React from "react";
import { View } from "react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  EmptyState,
  ListRow,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useOwnerActivity } from "@/features/owner/owner-api";
import { useOwnerLocale } from "@/features/owner/owner-locale";

export default function OwnerActivityScreen() {
  const { spacing } = useAppTheme();
  const { t } = useOwnerLocale();
  const q = useOwnerActivity(true);
  const items = q.data?.items ?? q.data?.events ?? [];

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Activity History")} showBack />}
    >
      <View style={{ gap: spacing.md }}>
        {q.isLoading ? (
          <DirectorySkeleton rows={6} />
        ) : q.isError ? (
          <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState title={t("No recent activity")} />
        ) : (
          <SurfaceGroup>
            {items.map((item, idx, arr) => (
              <ListRow
                key={item.id}
                title={item.summary || item.description || item.action}
                subtitle={[item.entityType, item.actorName, item.branchName, item.createdAt?.slice(0, 16).replace("T", " ")]
                  .filter(Boolean)
                  .join(" · ")}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
        <AppText variant="micro" tone="secondary">
          {t("Audit history is read-only and cannot be edited or deleted from mobile.")}
        </AppText>
      </View>
    </AppScreen>
  );
}
