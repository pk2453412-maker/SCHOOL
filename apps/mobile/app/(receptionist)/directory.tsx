import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Search, Shield, Users } from "lucide-react-native";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  hasReceptionPermission,
  type ReceptionistDashboardPayload,
} from "@/features/receptionist/receptionist-api";
import { useReceptionistLocale } from "@/features/receptionist/receptionist-locale";
import { useAuthStore } from "@/stores/auth.store";

interface SearchResponse {
  query: string;
  groups: Array<{
    category: string;
    label: string;
    items: Array<{
      id: string;
      category: string;
      title: string;
      subtitle: string;
    }>;
  }>;
}

export default function ReceptionistDirectoryScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useReceptionistLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const canSearch = hasReceptionPermission(bootstrap, "school.search.use");
  const canVisitors = hasReceptionPermission(bootstrap, "visitors.view");

  const [queryText, setQueryText] = useState("");
  const trimmed = queryText.trim();

  const dashQ = useQuery({
    queryKey: ["rec-dashboard", schoolId, branchId, epoch],
    enabled: Boolean(schoolId) && canVisitors,
    queryFn: ({ signal }) =>
      mobileApi.get<ReceptionistDashboardPayload>(MOBILE_ENDPOINTS.dashboard("receptionist"), {
        signal,
      }),
  });

  const searchQ = useQuery({
    queryKey: ["rec-search", schoolId, branchId, trimmed, epoch],
    enabled: Boolean(schoolId) && canSearch && trimmed.length >= 2,
    queryFn: ({ signal }) =>
      mobileApi.get<SearchResponse>(
        buildQueryPath("/api/v1/school/search", { q: trimmed, limit: 15 }),
        { signal },
      ),
  });

  const hosts = useMemo(() => dashQ.data?.hosts ?? [], [dashQ.data?.hosts]);
  const filteredHosts = useMemo(() => {
    if (!trimmed) return hosts;
    const lower = trimmed.toLowerCase();
    return hosts.filter(
      (h) =>
        h.displayName.toLowerCase().includes(lower) ||
        (h.department ?? "").toLowerCase().includes(lower) ||
        (h.designation ?? "").toLowerCase().includes(lower),
    );
  }, [hosts, trimmed]);

  if (!canSearch && !canVisitors) {
    return (
      <AppScreen header={<AppHeader title={t("Reception Directory")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={dashQ.isRefetching || searchQ.isRefetching}
      onRefresh={() => {
        if (canVisitors) void dashQ.refetch();
        if (canSearch && trimmed.length >= 2) void searchQ.refetch();
      }}
      header={<AppHeader title={t("Reception Directory")} showBack />}
    >
      <LeadershipContextBar />

      <SurfaceGroup style={{ padding: spacing.md }}>
        <ListRow
          title="Confidentiality Protection"
          subtitle="Salary, exam marks, medical history & private family details are restricted on front desk search."
          leading={<Shield size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          showDivider={false}
        />
      </SurfaceGroup>

      <SearchInput
        value={queryText}
        onChangeText={setQueryText}
        placeholder="Search staff hosts, departments or allowed records"
      />

      {canSearch && trimmed.length >= 2 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Authorized ERP Search" />
          {searchQ.isLoading ? (
            <ListSkeleton rows={3} />
          ) : searchQ.isError ? (
            <ApiQueryErrorState error={searchQ.error} onRetry={() => void searchQ.refetch()} />
          ) : (searchQ.data?.groups ?? []).length === 0 ? (
            <EmptyState title="No matching authorized records" />
          ) : (
            (searchQ.data?.groups ?? []).map((grp) => (
              <View key={grp.category} style={{ gap: spacing.xs }}>
                <SectionHeader title={grp.label} />
                <SurfaceGroup>
                  {grp.items.map((item, idx, arr) => (
                    <ListRow
                      key={item.id}
                      title={item.title}
                      subtitle={item.subtitle}
                      leading={<Search size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              </View>
            ))
          )}
        </View>
      ) : null}

      {canVisitors ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={`Available Meeting Hosts (${filteredHosts.length})`} />
          {dashQ.isLoading && !dashQ.data ? (
            <ListSkeleton rows={4} />
          ) : dashQ.isError ? (
            <ApiQueryErrorState error={dashQ.error} onRetry={() => void dashQ.refetch()} />
          ) : filteredHosts.length === 0 ? (
            <EmptyState title="No active hosts found" />
          ) : (
            <SurfaceGroup>
              {filteredHosts.slice(0, 40).map((host, idx, arr) => (
                <ListRow
                  key={host.id}
                  title={host.displayName}
                  subtitle={[host.department, host.designation].filter(Boolean).join(" • ") || "School Staff"}
                  leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    host.isTeacher ? (
                      <StatusIndicator label="Faculty" tone="accent" showIcon={false} />
                    ) : undefined
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}
    </AppScreen>
  );
}
