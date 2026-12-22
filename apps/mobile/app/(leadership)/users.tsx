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
  PermissionDeniedState,
  PersonRow,
  SearchInput,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

interface SchoolUserMembershipRow {
  id: string;
  status?: string;
  user?: {
    id?: string;
    displayName?: string | null;
    email?: string | null;
    status?: string | null;
    lastLoginAt?: string | null;
  } | null;
  branches?: Array<{ branch?: { name?: string | null } | null }>;
  roleAssignments?: Array<{ role?: { name?: string | null; key?: string | null } | null }>;
  roles?: Array<{ role?: { name?: string | null; key?: string | null } | null }>;
}

export default function SchoolUsersDirectoryScreen() {
  const { spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const canView = perms.has("users.view");
  const [search, setSearch] = useState("");

  const q = useQuery({
    queryKey: ["leadership-users-directory", schoolId, epoch],
    enabled: canView && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ users: SchoolUserMembershipRow[] }>("/api/v1/school/settings/users", {
        signal,
      }),
  });

  const users = useMemo(() => {
    const raw = q.data?.users ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return raw;
    return raw.filter((u) => {
      const name = (u.user?.displayName ?? "").toLowerCase();
      const email = (u.user?.email ?? "").toLowerCase();
      return name.includes(term) || email.includes(term);
    });
  }, [q.data?.users, search]);

  if (!canView) {
    return (
      <AppScreen header={<AppHeader title="Users & Roles" showBack />}>
        <PermissionDeniedState message="Viewing school users requires users.view permission." />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title="Users & Roles" subtitle={`${users.length} accounts`} showBack />}
    >
      <View style={{ gap: spacing.md }}>
        <SearchInput value={search} onChangeText={setSearch} placeholder="Search name or email" />
        {q.isLoading ? (
          <DirectorySkeleton rows={6} />
        ) : q.isError ? (
          <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : users.length === 0 ? (
          <EmptyState title="No school user accounts found" />
        ) : (
          <SurfaceGroup>
            {users.map((m, idx, arr) => {
              const roleList = (m.roleAssignments ?? m.roles ?? [])
                .map((r) => r.role?.name ?? r.role?.key)
                .filter(Boolean)
                .join(", ");
              const branchNames = (m.branches ?? [])
                .map((b) => b.branch?.name)
                .filter(Boolean)
                .join(", ");
              const st = m.status ?? m.user?.status ?? "ACTIVE";
              return (
                <PersonRow
                  key={m.id}
                  name={m.user?.displayName ?? m.user?.email ?? "School User"}
                  meta={[roleList || "Member", branchNames, m.user?.email].filter(Boolean).join(" • ")}
                  statusLabel={st}
                  statusTone={st === "ACTIVE" ? "success" : "neutral"}
                  showDivider={idx < arr.length - 1}
                />
              );
            })}
          </SurfaceGroup>
        )}
        <AppText variant="micro" tone="secondary">
          Only school-scoped roles are displayed. Platform administrator privileges cannot be granted from mobile.
        </AppText>
      </View>
    </AppScreen>
  );
}
