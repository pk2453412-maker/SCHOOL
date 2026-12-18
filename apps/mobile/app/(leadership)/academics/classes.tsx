import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  EmptyState,
  PermissionDeniedState,
  SearchInput,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
  ListRow,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface ClassRow {
  id: string;
  name: string;
  code: string;
  branch_name: string;
  grade_name: string;
  sectionCount: number;
  enrolledCount: number;
  max_capacity: number;
  status: string;
}

export default function AcademicsClassesScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const sessionId = useAuthStore((s) => s.bootstrap?.academicSession.currentSession?.id ?? "NONE");
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [search, setSearch] = useState("");

  const q = useQuery({
    queryKey: ["leadership-academics-classes", schoolId, branchId, sessionId, epoch],
    queryFn: () =>
      mobileApi.get<ClassRow[]>(
        buildQueryPath("/api/v1/school/academics/classes", {
          academicSessionId: sessionId === "NONE" ? undefined : sessionId,
        }),
      ),
    enabled: caps.canViewAcademics,
  });

  const rows = useMemo(() => {
    const raw = q.data ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return raw;
    return raw.filter((c) => c.name.toLowerCase().includes(term) || c.code.toLowerCase().includes(term));
  }, [q.data, search]);

  if (!caps.canViewAcademics) {
    return (
      <AppScreen header={<AppHeader title={t("Classes & Sections")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Classes & Sections")} showBack />}
    >
      <LeadershipContextBar />
      <SearchInput value={search} onChangeText={setSearch} placeholder="Search classes or codes" />

      {q.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="No classes configured" />
      ) : (
        <View style={{ gap: spacing.xs }}>
          <SurfaceGroup>
            {rows.map((c, idx) => (
              <ListRow
                key={c.id}
                title={c.name}
                subtitle={`${c.branch_name} • ${c.sectionCount} section(s) • ${c.enrolledCount}/${c.max_capacity} students`}
                trailing={
                  <StatusIndicator
                    label={c.status}
                    tone={c.status === "ACTIVE" ? "success" : "neutral"}
                  />
                }
                showDivider={idx < rows.length - 1}
                onPress={() => router.push("/(leadership)/attendance" as never)}
              />
            ))}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
