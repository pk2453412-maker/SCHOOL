import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  EmptyState,
  PermissionDeniedState,
  PersonRow,
  SearchInput,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface GuardianRow {
  id: string;
  fullName?: string;
  displayName?: string;
  primaryPhone?: string | null;
  email?: string | null;
  linkedStudentCount?: number;
}

export default function LeadershipGuardiansScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  const q = useQuery({
    queryKey: ["leadership-guardians-list", schoolId, search.trim(), page, epoch],
    queryFn: () =>
      mobileApi.get<{ items?: GuardianRow[]; guardians?: GuardianRow[]; totalCount?: number }>(
        buildQueryPath("/api/v1/school/guardians", {
          search: search.trim() || undefined,
          page,
          pageSize: 20,
        }),
      ),
    enabled: caps.canViewGuardians,
  });

  if (!caps.canViewGuardians) {
    return (
      <AppScreen header={<AppHeader title={t("Guardians")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const rows = q.data?.items ?? q.data?.guardians ?? [];

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Guardians")} showBack />}
    >
      <SearchInput value={search} onChangeText={setSearch} placeholder="Search guardian name or phone" />

      {q.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="No guardians found" />
      ) : (
        <SurfaceGroup>
          {rows.map((g, idx) => (
            <PersonRow
              key={g.id}
              name={g.fullName ?? g.displayName ?? "Guardian"}
              meta={[g.primaryPhone, g.email].filter(Boolean).join(" • ") || "Parent / Guardian"}
              statusLabel={
                typeof g.linkedStudentCount === "number" ? `${g.linkedStudentCount} linked` : "ACTIVE"
              }
              statusTone="neutral"
              showDivider={idx < rows.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}

      {(page > 0 || rows.length >= 20) ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <AppButton
              label={t("Previous")}
              variant="outline"
              compact
              disabled={page === 0}
              onPress={() => setPage((p) => Math.max(0, p - 1))}
            />
          </View>
          <AppText variant="micro" tone="secondary" tabular>
            Page {page + 1}
          </AppText>
          <View style={{ flex: 1 }}>
            <AppButton
              label={t("Next")}
              variant="outline"
              compact
              disabled={rows.length < 20}
              onPress={() => setPage((p) => p + 1)}
            />
          </View>
        </View>
      ) : null}
    </AppScreen>
  );
}
