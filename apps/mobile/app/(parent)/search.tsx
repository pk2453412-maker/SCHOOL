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
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface SearchResponse {
  totalCount: number;
  groups: Array<{
    category: string;
    label: string;
    items: Array<{
      id: string;
      title: string;
      subtitle: string;
      href: string;
      badge?: string;
    }>;
  }>;
}

export default function ParentSearchScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const child = useAuthStore((s) =>
    s.bootstrap?.workspaces.identities.children.find((c) => c.id === s.selectedChildId),
  );
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [queryText, setQueryText] = useState("");
  const [category, setCategory] = useState("");

  const trimmed = queryText.trim();
  const searchQ = useQuery({
    queryKey: ["parent-search", child?.id, trimmed, category, epoch],
    enabled: Boolean(child) && trimmed.length >= 2,
    queryFn: ({ signal }) =>
      mobileApi.get<SearchResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.studentSearch, {
          q: trimmed,
          studentId: child!.id,
          category: category || undefined,
        }),
        { signal },
      ),
  });

  const groups = searchQ.data?.groups ?? [];

  return (
    <AppScreen header={<ScreenHeader title={t("Search")} subtitle={child?.fullName} showBack />}>
      <SearchInput
        value={queryText}
        onChangeText={setQueryText}
        placeholder={t("Search homework, notices, invoices, documents, events")}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm }}
      >
        {[
          { key: "", label: t("All") },
          { key: "lms", label: t("Homework") },
          { key: "fees", label: t("Fees") },
          { key: "notices", label: t("Notices") },
          { key: "documents", label: t("Documents") },
          { key: "events", label: t("Events") },
        ]
          .filter(
            (f) =>
              !f.key ||
              (f.key === "fees"
                ? child?.can_access_fees
                : f.key === "lms"
                  ? child?.can_access_academics
                  : f.key === "documents"
                    ? child?.can_access_documents
                    : child?.can_receive_notices),
          )
          .map((f) => (
            <FilterChip
              key={f.key || "all"}
              label={f.label}
              selected={category === f.key}
              onPress={() => setCategory(f.key)}
            />
          ))}
      </ScrollView>

      {trimmed.length < 2 ? (
        <EmptyState
          title={t("Search family workspace")}
          description={t("Enter at least 2 characters to search this child’s records.")}
        />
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
              <SectionHeader title={t(grp.label)} />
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
