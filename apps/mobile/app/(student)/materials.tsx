import React, { useMemo, useState } from "react";
import { Linking, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { ExternalLink, FileImage, FileText, Video } from "lucide-react-native";
import {
  AppScreen,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  NetworkStatusBanner,
  ScreenHeader,
  SearchInput,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useStudentAcademics } from "@/features/student/student-queries";
import { formatBytesCompact } from "@/features/student/student-widgets";

export default function StudentStudyMaterialsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [query, setQuery] = useState("");
  const [subjectId, setSubjectId] = useState<string>("ALL");
  const [kindFilter, setKindFilter] = useState<string>("ALL");

  const academics = useStudentAcademics();

  const kinds = useMemo(() => {
    const raw = (academics.data?.materials ?? []).map((m) => m.materialKind);
    return ["ALL", ...new Set(raw)];
  }, [academics.data?.materials]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (academics.data?.materials ?? []).filter((m) => {
      if (subjectId !== "ALL" && m.subjectId !== subjectId) return false;
      if (kindFilter !== "ALL" && m.materialKind !== kindFilter) return false;
      if (!needle) return true;
      return (
        m.title.toLowerCase().includes(needle) ||
        m.subjectName.toLowerCase().includes(needle) ||
        (m.chapterTitle ?? "").toLowerCase().includes(needle)
      );
    });
  }, [academics.data?.materials, subjectId, kindFilter, query]);

  const iconForMaterial = (kind: string, mimeType: string | null) => {
    if (kind === "EXTERNAL_LINK") {
      return <ExternalLink size={18} color={colors.info} strokeWidth={ICON_STROKE_WIDTH} />;
    }
    if (kind === "VIDEO" || mimeType?.startsWith("video/")) {
      return <Video size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />;
    }
    if (mimeType?.startsWith("image/")) {
      return <FileImage size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />;
    }
    return <FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />;
  };

  return (
    <AppScreen
      refreshing={academics.isRefetching}
      onRefresh={() => void academics.refetch()}
      banner={<NetworkStatusBanner />}
      header={<ScreenHeader title={t("Study Materials")} showBack />}
    >
      <SearchInput
        value={query}
        onChangeText={setQuery}
        placeholder={t("Search")}
        accessibilityLabel={t("Study Materials")}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        <FilterChip label={t("All")} selected={subjectId === "ALL"} onPress={() => setSubjectId("ALL")} />
        {(academics.data?.subjects ?? []).map((sub) => (
          <FilterChip
            key={sub.id}
            label={sub.name}
            selected={subjectId === sub.id}
            onPress={() => setSubjectId(sub.id)}
          />
        ))}
      </ScrollView>

      {kinds.length > 2 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {kinds.map((k) => (
            <FilterChip
              key={k}
              label={k === "ALL" ? t("All") : k}
              selected={kindFilter === k}
              onPress={() => setKindFilter(k)}
            />
          ))}
        </ScrollView>
      ) : null}

      {academics.isLoading ? (
        <ListSkeleton rows={6} rowHeight={58} />
      ) : academics.error ? (
        <ErrorState message={toConciseErrorMessage(academics.error)} onRetry={() => void academics.refetch()} />
      ) : filtered.length > 0 ? (
        <SurfaceGroup>
          {filtered.map((mat, idx, arr) => {
            const parts = [
              mat.subjectName,
              mat.chapterTitle,
              formatBytesCompact(mat.sizeBytes),
              mat.publishedAt ? mat.publishedAt.slice(0, 10) : null,
            ].filter(Boolean);

            return (
              <ListRow
                key={mat.id}
                title={mat.title}
                subtitle={parts.join(" · ")}
                leading={iconForMaterial(mat.materialKind, mat.mimeType)}
                trailing={<StatusIndicator label={mat.materialKind} tone="neutral" showIcon={false} />}
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() => {
                  if (mat.streamUrl) {
                    router.push({
                      pathname: "/(shared)/document-viewer",
                      params: {
                        title: mat.fileName ?? mat.title,
                        path: mat.streamUrl,
                        mimeType: mat.mimeType ?? "application/pdf",
                      },
                    });
                  } else if (mat.externalUrl && /^https?:\/\//i.test(mat.externalUrl)) {
                    void Linking.openURL(mat.externalUrl);
                  }
                }}
              />
            );
          })}
        </SurfaceGroup>
      ) : (
        <EmptyState
          title={t("No results found")}
          description={t("Try clearing filters or search keywords.")}
          actionLabel={query || subjectId !== "ALL" || kindFilter !== "ALL" ? t("Clear") : undefined}
          onAction={() => {
            setQuery("");
            setSubjectId("ALL");
            setKindFilter("ALL");
          }}
        />
      )}
    </AppScreen>
  );
}
