import React, { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchEmptyState,
  SearchInput,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface SearchItem {
  id: string;
  category: string;
  categoryLabel: string;
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
}

interface GlobalSearchResponse {
  query: string;
  totalCount: number;
  groups: Array<{
    category: string;
    label: string;
    items: SearchItem[];
  }>;
}

export default function UniversalSearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string }>();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [queryText, setQueryText] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>(params.category ?? "ALL");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(queryText.trim()), 300);
    return () => clearTimeout(timer);
  }, [queryText]);

  const searchQ = useQuery({
    queryKey: ["leadership-universal-search", schoolId, debouncedQuery, categoryFilter, epoch],
    queryFn: () =>
      mobileApi.get<GlobalSearchResponse>(
        buildQueryPath("/api/v1/school/search", {
          q: debouncedQuery,
          category: categoryFilter === "ALL" ? undefined : categoryFilter.toLowerCase(),
          limit: 25,
        }),
      ),
    enabled: caps.canUseUniversalSearch && debouncedQuery.length >= 2,
  });

  if (!caps.canUseUniversalSearch) {
    return (
      <AppScreen header={<AppHeader title={t("Universal Search")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const openResult = (item: SearchItem) => {
    if (item.category === "students" && caps.canViewStudents) {
      router.push({ pathname: "/(leadership)/students/[id]", params: { id: item.id } } as never);
      return;
    }
    if ((item.category === "employees" || item.category === "teachers") && caps.canViewEmployees) {
      router.push({ pathname: "/(leadership)/employees/[id]", params: { id: item.id } } as never);
      return;
    }
    if (item.category === "admissions" && caps.canViewAdmissions) {
      router.push({ pathname: "/(leadership)/admissions/[id]", params: { id: item.id } } as never);
      return;
    }
    if (item.category === "examinations" && caps.canViewExams) {
      router.push({ pathname: "/(leadership)/examinations/[id]", params: { id: item.id } } as never);
      return;
    }
    if (item.category === "notices" && caps.canViewNotices) {
      router.push("/(leadership)/notices" as never);
      return;
    }
    if (item.category === "classes" && caps.canViewAcademics) {
      router.push("/(leadership)/academics/classes" as never);
      return;
    }
    if (item.category === "subjects" && caps.canViewAcademics) {
      router.push("/(leadership)/academics/subjects" as never);
    }
  };

  const groups = searchQ.data?.groups ?? [];

  return (
    <AppScreen header={<AppHeader title={t("Universal Search")} showBack />}>
      <SearchInput
        value={queryText}
        onChangeText={setQueryText}
        placeholder="Search students, staff, classes, notices..."
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {[
          { key: "ALL", label: t("All") },
          ...(caps.canViewStudents ? [{ key: "STUDENTS", label: t("Students") }] : []),
          ...(caps.canViewEmployees ? [{ key: "EMPLOYEES", label: t("Employees") }] : []),
          ...(caps.canViewAdmissions ? [{ key: "ADMISSIONS", label: t("Admissions") }] : []),
          ...(caps.canViewAcademics ? [{ key: "CLASSES", label: t("Classes & Sections") }] : []),
          ...(caps.canViewExams ? [{ key: "EXAMINATIONS", label: t("Examinations") }] : []),
          ...(caps.canViewNotices ? [{ key: "NOTICES", label: t("Notices") }] : []),
        ].map((chip) => (
          <FilterChip
            key={chip.key}
            label={chip.label}
            selected={categoryFilter === chip.key}
            onPress={() => setCategoryFilter(chip.key)}
          />
        ))}
      </ScrollView>

      {debouncedQuery.length < 2 ? (
        <EmptyState
          title="Search across authorized school records"
          description="Enter at least 2 characters to search."
        />
      ) : searchQ.isLoading ? (
        <ListSkeleton rows={6} rowHeight={58} />
      ) : searchQ.isError ? (
        <ApiQueryErrorState
          error={searchQ.error}
          onRetry={() => void searchQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : groups.length === 0 ? (
        <SearchEmptyState query={debouncedQuery} entityLabel="records" onClear={() => setQueryText("")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {groups.map((grp) => (
            <View key={grp.category} style={{ gap: spacing.xs }}>
              <SectionHeader title={`${grp.label} (${grp.items.length})`} />
              <SurfaceGroup>
                {grp.items.map((item, idx, arr) => (
                  <ListRow
                    key={`${grp.category}-${item.id}`}
                    title={item.title}
                    subtitle={item.subtitle}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => openResult(item)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ))}
        </View>
      )}
    </AppScreen>
  );
}
