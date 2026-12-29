import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SearchInput,
  SearchEmptyState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherQueryScope } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

interface SearchResponse {
  groups: Array<{
    category: string;
    label: string;
    items: Array<{ id: string; title: string; subtitle: string; href: string; badge?: string }>;
  }>;
}

export default function TeacherSearchScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const scope = useTeacherQueryScope();
  const [queryText, setQueryText] = useState("");
  const [category, setCategory] = useState("");

  const trimmed = queryText.trim();
  const searchQ = useQuery({
    queryKey: [
      "teacher-search",
      trimmed,
      category,
      scope.schoolId,
      scope.branchId,
      scope.sessionId,
      scope.userId,
      scope.activeRole,
      scope.epoch,
    ],
    enabled: trimmed.length >= 2,
    queryFn: ({ signal }) =>
      mobileApi.get<SearchResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherSearch, {
          q: trimmed,
          category: category || undefined,
          platform: "mobile",
        }),
        { signal },
      ),
  });

  const groups = searchQ.data?.groups ?? [];

  return (
    <AppScreen header={<ScreenHeader title={t("Search")} showBack />}>
      <SearchInput
        value={queryText}
        onChangeText={setQueryText}
        placeholder={t("Search assigned students, classes, homework, exams")}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {[
          { key: "", label: t("All") },
          { key: "students", label: t("Students") },
          { key: "classes", label: t("Classes") },
          { key: "lms", label: t("Homework") },
          { key: "examinations", label: t("Exams") },
        ].map((f) => (
          <FilterChip
            key={f.key || "all"}
            label={f.label}
            selected={category === f.key}
            onPress={() => setCategory(f.key)}
          />
        ))}
      </ScrollView>

      {trimmed.length < 2 ? (
        <EmptyState title={t("Enter at least 2 characters to search")} />
      ) : searchQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : searchQ.isError ? (
        <ApiQueryErrorState error={searchQ.error} onRetry={() => void searchQ.refetch()} />
      ) : groups.length === 0 ? (
        <SearchEmptyState query={trimmed} entityLabel={t("records")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {groups.map((grp) => (
            <View key={grp.category} style={{ gap: spacing.sm }}>
              <SectionHeader title={grp.label} />
              <SurfaceGroup>
                {grp.items.map((item, idx, arr) => (
                  <ListRow
                    key={item.id}
                    title={item.title}
                    subtitle={item.subtitle}
                    trailing={
                      item.badge ? (
                        <StatusIndicator label={item.badge} tone="info" showIcon={false} />
                      ) : undefined
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push(item.href as never)}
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
