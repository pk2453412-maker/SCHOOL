import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  EmptyState,
  ListRow,
  SearchInput,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import type { AdminActivityItem } from "@/features/admin/admin-api";
import { useAuthStore } from "@/stores/auth.store";

export default function SchoolActivityLogsScreen() {
  const { spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [search, setSearch] = useState("");

  const q = useQuery({
    queryKey: ["leadership-activity-logs", schoolId, epoch],
    enabled: Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: AdminActivityItem[] }>(
        "/api/v1/school/activity?page=0&pageSize=30",
        { signal },
      ),
  });

  const items = useMemo(() => {
    const raw = q.data?.items ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return raw;
    return raw.filter((item) =>
      `${item.summary ?? ""} ${item.action} ${item.actorName ?? ""} ${item.entityType ?? ""}`
        .toLowerCase()
        .includes(term),
    );
  }, [q.data?.items, search]);

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title="Activity Logs" subtitle={bootstrap?.school.name} showBack />}
    >
      <View style={{ gap: spacing.md }}>
        <SearchInput value={search} onChangeText={setSearch} placeholder="Filter activity or user" />
        {q.isLoading ? (
          <DirectorySkeleton rows={6} />
        ) : q.isError ? (
          <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState title="No recent activity" />
        ) : (
          <SurfaceGroup>
            {items.map((item, idx, arr) => (
              <ListRow
                key={item.id}
                title={item.summary || item.action}
                subtitle={[item.entityType, item.actorName, item.branchName, item.createdAt?.slice(0, 16).replace("T", " ")]
                  .filter(Boolean)
                  .join(" · ")}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
        <AppText variant="micro" tone="secondary">
          Audit history is read-only and cannot be edited or deleted from mobile.
        </AppText>
      </View>
    </AppScreen>
  );
}
