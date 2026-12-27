import { useStudentQueryKey } from "@/features/student/student-queries";
import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, FileText, FolderOpen, Megaphone, Search, CheckSquare } from "lucide-react-native";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SearchEmptyState,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";

interface StudentSearchResultItem {
  id: string;
  category: string;
  title: string;
  subtitle?: string | null;
  href?: string | null;
}

const SEARCH_CATS = ["ALL", "subjects", "lessons", "materials", "homework", "notices", "library", "documents"] as const;

export default function StudentSearchScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();

  const [queryText, setQueryText] = useState("");
  const [category, setCategory] = useState<(typeof SEARCH_CATS)[number]>("ALL");
  const trimmed = queryText.trim();

  const searchQuery = useQuery({
    queryKey: useStudentQueryKey(["student", "search", trimmed, category]),
    enabled: trimmed.length >= 2,
    queryFn: ({ signal }) =>
      mobileApi.get<{
        results?: StudentSearchResultItem[];
        groups?: Array<{ category: string; label?: string; items: StudentSearchResultItem[] }>;
      }>(
        buildQueryPath(MOBILE_ENDPOINTS.studentSearch, {
          q: trimmed,
          category: category === "ALL" ? undefined : category,
        }),
        { signal },
      ),
  });

  const flatResults = useMemo(() => {
    if (!searchQuery.data) return [];
    if (Array.isArray(searchQuery.data.results)) return searchQuery.data.results;
    return (searchQuery.data.groups ?? []).flatMap((g) =>
      g.items.map((it) => ({ ...it, category: it.category || g.category })),
    );
  }, [searchQuery.data]);

  const navigateForResult = (item: StudentSearchResultItem) => {
    const cat = item.category.toLowerCase();
    if (cat.includes("subject")) return router.push(`/(student)/subjects/${item.id}`);
    if (cat.includes("lesson")) return router.push(`/(student)/lessons/${item.id}`);
    if (cat.includes("homework") || cat.includes("assignment")) return router.push(`/(student)/homework/${item.id}`);
    if (cat.includes("material")) return router.push("/(student)/materials");
    if (cat.includes("notice")) return router.push("/(student)/notices");
    if (cat.includes("library")) return router.push("/(student)/campus");
    if (cat.includes("document")) return router.push("/(student)/documents");
    return router.push("/(student)/learning");
  };

  const iconForCategory = (cat: string) => {
    const c = cat.toLowerCase();
    if (c.includes("homework")) return <CheckSquare size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />;
    if (c.includes("notice")) return <Megaphone size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />;
    if (c.includes("document")) return <FolderOpen size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />;
    if (c.includes("material")) return <FileText size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />;
    return <BookOpen size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />;
  };

  return (
    <AppScreen header={<ScreenHeader title={t("Search")} showBack />}>
      <TextInputField
        value={queryText}
        onChangeText={setQueryText}
        placeholder={t("Search subjects, lessons, homework, notices, books...")}
        accessibilityLabel={t("Search student workspace")}
        autoFocus
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {SEARCH_CATS.map((cat) => (
          <FilterChip
            key={cat}
            label={t(cat === "ALL" ? "All" : cat.charAt(0).toUpperCase() + cat.slice(1))}
            selected={category === cat}
            onPress={() => setCategory(cat)}
          />
        ))}
      </View>

      {trimmed.length < 2 ? (
        <EmptyState
          icon={<Search size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
          title={t("Search your school workspace")}
          description={t("Type at least 2 characters to search enrolled subjects, published lessons, materials, homework, notices, library books, and your documents.")}
        />
      ) : searchQuery.isLoading ? (
        <ListSkeleton rows={5} rowHeight={58} />
      ) : searchQuery.isError ? (
        <ErrorState
          title={t("Search")}
          message={toConciseErrorMessage(searchQuery.error)}
          onRetry={() => void searchQuery.refetch()}
        />
      ) : flatResults.length === 0 ? (
        <SearchEmptyState query={trimmed} entityLabel="results" onClear={() => setQueryText("")} />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <AppText variant="micro" tone="secondary">
            {`${flatResults.length} matching records`}
          </AppText>
          <SurfaceGroup>
            {flatResults.map((item, idx) => (
              <ListRow
                key={`${item.category}-${item.id}`}
                title={item.title}
                subtitle={item.subtitle ?? item.category}
                leading={iconForCategory(item.category)}
                trailing={<StatusIndicator label={item.category} tone="neutral" />}
                showChevron
                showDivider={idx < flatResults.length - 1}
                onPress={() => navigateForResult(item)}
              />
            ))}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
