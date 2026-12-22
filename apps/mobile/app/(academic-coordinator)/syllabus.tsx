import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, Info, Layers } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  SearchInput,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  computeSyllabusCompletionDisplay,
  hasCoordPermission,
  type CoordinatorSyllabusItem,
} from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { useAuthStore } from "@/stores/auth.store";

type SyllabusFilter = "ALL" | "BEHIND" | "ON_TRACK" | "COMPLETED";

export default function AcademicCoordinatorSyllabusScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useCoordinatorLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const sessionId = bootstrap?.academicSession.currentSession?.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const canView = hasCoordPermission(
    bootstrap,
    "school.lms.view",
    "curriculum.view",
    "academics.view",
    "classes.view",
  );

  const [filter, setFilter] = useState<SyllabusFilter>("ALL");
  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<CoordinatorSyllabusItem | null>(null);

  const path = useMemo(
    () =>
      sessionId
        ? buildQueryPath("/api/v1/school/lms/syllabus", { academicSessionId: sessionId })
        : "/api/v1/school/lms/syllabus",
    [sessionId],
  );

  const sylQ = useQuery({
    queryKey: ["coord-syllabuses", schoolId, sessionId ?? "ALL", epoch],
    enabled: canView && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ syllabuses?: CoordinatorSyllabusItem[] }>(path, { signal }),
  });

  const allItems = useMemo(() => sylQ.data?.syllabuses ?? [], [sylQ.data?.syllabuses]);

  const enriched = useMemo(
    () =>
      allItems.map((item) => ({
        item,
        percent: computeSyllabusCompletionDisplay(item),
      })),
    [allItems],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(({ item, percent }) => {
      if (filter === "BEHIND" && percent >= 50) return false;
      if (filter === "ON_TRACK" && (percent < 50 || percent >= 100)) return false;
      if (filter === "COMPLETED" && percent < 100) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.code ?? "").toLowerCase().includes(q) ||
        (item.subject?.name ?? "").toLowerCase().includes(q) ||
        (item.academicClass?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [enriched, filter, search]);

  const stats = useMemo(() => {
    if (enriched.length === 0) return { avg: 0, behind: 0, total: 0 };
    const totalPct = enriched.reduce((sum, e) => sum + e.percent, 0);
    const behind = enriched.filter((e) => e.percent < 50).length;
    return {
      total: enriched.length,
      avg: Math.round(totalPct / enriched.length),
      behind,
    };
  }, [enriched]);

  if (!canView) {
    return (
      <AppScreen header={<AppHeader title={t("Syllabus Progress")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={sylQ.isRefetching}
      onRefresh={() => void sylQ.refetch()}
      header={<AppHeader title={t("Syllabus Progress")} showBack />}
    >
      <LeadershipContextBar />

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search syllabus by subject, class or code"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          {(
            [
              { key: "ALL", label: t("All") },
              { key: "BEHIND", label: "Behind (<50%)" },
              { key: "ON_TRACK", label: "On Track" },
              { key: "COMPLETED", label: "Completed" },
            ] as const
          ).map((chip) => (
            <FilterChip
              key={chip.key}
              label={chip.label}
              selected={filter === chip.key}
              onPress={() => setFilter(chip.key)}
            />
          ))}
        </View>
      </ScrollView>

      {sylQ.isLoading && !sylQ.data ? (
        <ListSkeleton rows={5} />
      ) : sylQ.isError ? (
        <ApiQueryErrorState error={sylQ.error} onRetry={() => void sylQ.refetch()} />
      ) : (
        <>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <MetricTile label={t("Syllabus")} value={stats.total} />
            </View>
            <View style={{ flex: 1 }}>
              <MetricTile
                label={t("Syllabus Completion")}
                value={`${stats.avg}%`}
                tone={stats.avg < 50 ? "warning" : "success"}
              />
            </View>
            <View style={{ flex: 1 }}>
              <MetricTile
                label="Behind <50%"
                value={stats.behind}
                tone={stats.behind > 0 ? "warning" : "success"}
              />
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={`${t("Syllabus")} (${filtered.length})`} />
            {filtered.length === 0 ? (
              <EmptyState
                title="No syllabus records found"
                description="Configure syllabus chapters and topics in LMS Curriculum"
              />
            ) : (
              <SurfaceGroup>
                {filtered.map(({ item, percent }, idx, arr) => {
                  const chapters = item.versions?.[0]?.chapters ?? [];
                  const totalCh =
                    item.completionSummary?.totalChaptersCount ?? chapters.length;
                  const doneCh = item.completionSummary?.completedChaptersCount ?? 0;
                  const tone = percent < 50 ? "warning" : percent >= 80 ? "success" : "accent";
                  return (
                    <ListRow
                      key={item.id}
                      title={item.title}
                      subtitle={`${item.academicClass?.name ?? "Class"} • ${item.subject?.name ?? "Subject"} • ${doneCh}/${totalCh} chapters`}
                      leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={
                        <StatusIndicator label={`${percent}%`} tone={tone} showIcon={false} />
                      }
                      showChevron
                      showDivider={idx < arr.length - 1}
                      onPress={() => setSelectedItem(item)}
                    />
                  );
                })}
              </SurfaceGroup>
            )}
          </View>
        </>
      )}

      <BottomSheet
        visible={Boolean(selectedItem)}
        title={selectedItem?.title ?? t("Syllabus")}
        onClose={() => setSelectedItem(null)}
      >
        {selectedItem ? (
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <AppText variant="bodyMedium" tone="secondary">
                {selectedItem.academicClass?.name ?? "Class"} • {selectedItem.subject?.name ?? "Subject"}
              </AppText>
              <StatusIndicator
                label={`${computeSyllabusCompletionDisplay(selectedItem)}%`}
                tone={
                  computeSyllabusCompletionDisplay(selectedItem) < 50
                    ? "warning"
                    : "success"
                }
              />
            </View>

            {(selectedItem.versions?.[0]?.chapters ?? []).length === 0 ? (
              <EmptyState title="No chapters added yet" />
            ) : (
              <SurfaceGroup>
                {(selectedItem.versions?.[0]?.chapters ?? []).map((ch, idx, arr) => {
                  const topics = ch.topics ?? [];
                  const progress = ch.progressRecords?.[0];
                  const done = progress?.completedTopics ?? 0;
                  const outcomePreview = topics
                    .map((tp) => tp.learningOutcome)
                    .filter((o): o is string => Boolean(o && o.trim()))
                    .slice(0, 2)
                    .join("; ");
                  return (
                    <ListRow
                      key={ch.id}
                      title={`Ch ${ch.chapterNumber}: ${ch.title}`}
                      subtitle={`${topics.length} topic(s) • ${done} completed${outcomePreview ? ` • Outcome: ${outcomePreview}` : ""}`}
                      leading={
                        progress?.status === "COMPLETED" ? (
                          <CheckCircle2 size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                        ) : (
                          <Layers size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                        )
                      }
                      trailing={
                        <StatusIndicator
                          label={progress?.status ?? "PENDING"}
                          tone={progress?.status === "COMPLETED" ? "success" : "neutral"}
                          showIcon={false}
                        />
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  );
                })}
              </SurfaceGroup>
            )}

            <SurfaceGroup>
              <ListRow
                title="Progress Logging Policy"
                subtitle="Teachers log topic completion from delivered lessons; coordinators review completion & learning outcomes."
                leading={<Info size={16} color={colors.textMuted} strokeWidth={ICON_STROKE_WIDTH} />}
                showDivider={false}
              />
            </SurfaceGroup>
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
