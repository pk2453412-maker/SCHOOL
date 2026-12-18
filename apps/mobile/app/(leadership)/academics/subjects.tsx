import React, { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  PermissionDeniedState,
  SearchInput,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface SubjectRow {
  id: string;
  code: string;
  name: string;
  short_name?: string;
  category?: string;
  has_theory?: boolean;
  has_practical?: boolean;
  is_active?: boolean;
}

export default function AcademicsSubjectsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();
  const [search, setSearch] = useState("");

  const q = useQuery({
    queryKey: ["leadership-academics-subjects", schoolId, epoch],
    queryFn: () => mobileApi.get<{ subjects?: SubjectRow[] }>("/api/v1/school/academics/subjects"),
    enabled: caps.canViewAcademics,
  });

  const rows = useMemo(() => {
    const raw = q.data?.subjects ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return raw;
    return raw.filter((s) => s.name.toLowerCase().includes(term) || s.code.toLowerCase().includes(term));
  }, [q.data, search]);

  if (!caps.canViewAcademics) {
    return (
      <AppScreen header={<AppHeader title={t("Subjects")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Subjects")} showBack />}
    >
      <SearchInput value={search} onChangeText={setSearch} placeholder="Search subjects by name or code" />

      {q.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="No subjects found" />
      ) : (
        <SurfaceGroup>
          {rows.map((s, idx) => (
            <ListRow
              key={s.id}
              title={s.name}
              subtitle={`${s.code} • ${s.category ?? "CORE"}${s.has_practical ? " • Lab" : ""}`}
              leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              trailing={<StatusIndicator label={s.is_active === false ? "INACTIVE" : "ACTIVE"} tone={s.is_active === false ? "neutral" : "success"} />}
              showDivider={idx < rows.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
