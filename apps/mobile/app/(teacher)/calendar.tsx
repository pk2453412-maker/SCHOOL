import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BaseButton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherCalendar } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function shiftMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1 + delta, 1));
  return dt.toISOString().slice(0, 7);
}

export default function TeacherCalendarScreen() {
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [yearMonth, setYearMonth] = useState<string | undefined>(undefined);
  const [viewMode, setViewMode] = useState<"AGENDA" | "MONTH">("AGENDA");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "HOLIDAY" | "EXAM" | "EVENT">("ALL");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const calQ = useTeacherCalendar(yearMonth);
  const data = calQ.data;
  const activeMonth = yearMonth ?? data?.monthIso ?? "";
  const activeSelectedDate = selectedDate ?? data?.todayDate ?? null;

  const visibleItems = useMemo(() => {
    const items = data?.items ?? [];
    if (categoryFilter === "ALL") return items;
    if (categoryFilter === "HOLIDAY") {
      return items.filter((i) => i.type === "HOLIDAY" || i.type === "WORKING_OVERRIDE");
    }
    return items.filter((i) => i.type === categoryFilter);
  }, [data?.items, categoryFilter]);

  const byDate = useMemo(() => {
    const map = new Map<string, typeof visibleItems>();
    for (const item of visibleItems) {
      const prev = map.get(item.date) ?? [];
      prev.push(item);
      map.set(item.date, prev);
    }
    return map;
  }, [visibleItems]);

  const monthCells = useMemo(() => {
    if (!activeMonth || !/^\d{4}-\d{2}$/.test(activeMonth)) return [];
    const [yr, mo] = activeMonth.split("-").map(Number);
    const first = new Date(Date.UTC(yr!, mo! - 1, 1));
    const daysInMonth = new Date(Date.UTC(yr!, mo!, 0)).getUTCDate();
    const leadingBlanks = first.getUTCDay();
    const cells: Array<{ date: string; day: number } | null> = [];
    for (let i = 0; i < leadingBlanks; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({
        date: `${activeMonth}-${String(day).padStart(2, "0")}`,
        day,
      });
    }
    return cells;
  }, [activeMonth]);

  return (
    <AppScreen
      refreshing={calQ.isRefetching}
      onRefresh={() => void calQ.refetch()}
      header={
        <ScreenHeader
          title={t("Academic Calendar")}
          subtitle={
            data ? [data.schoolName, data.branchName, data.academicSessionName].filter(Boolean).join(" · ") : undefined
          }
          showBack
        />
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
        <BaseButton
          label=""
          variant="secondary"
          compact
          accessibilityLabel={t("Previous month")}
          onPress={() => activeMonth && setYearMonth(shiftMonth(activeMonth, -1))}
          icon={<ChevronLeft size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
        />
        <AppText variant="bodyMedium" tabular style={{ fontWeight: "600" }}>
          {activeMonth || t("Loading...")}
        </AppText>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          <BaseButton
            label={t("Today")}
            variant="secondary"
            compact
            onPress={() => {
              if (data?.todayDate) {
                setYearMonth(data.todayDate.slice(0, 7));
                setSelectedDate(data.todayDate);
              } else {
                setYearMonth(undefined);
              }
            }}
          />
          <BaseButton
            label=""
            variant="secondary"
            compact
            accessibilityLabel={t("Next month")}
            onPress={() => activeMonth && setYearMonth(shiftMonth(activeMonth, 1))}
            icon={<ChevronRight size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
      </View>

      <SegmentedControl
        value={viewMode}
        onChange={(v) => setViewMode(v as "AGENDA" | "MONTH")}
        options={[
          { label: t("Agenda"), value: "AGENDA" },
          { label: t("Month"), value: "MONTH" },
        ]}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        <FilterChip label={t("All")} selected={categoryFilter === "ALL"} onPress={() => setCategoryFilter("ALL")} />
        <FilterChip label={t("Holidays")} selected={categoryFilter === "HOLIDAY"} onPress={() => setCategoryFilter("HOLIDAY")} />
        <FilterChip label={t("Exams")} selected={categoryFilter === "EXAM"} onPress={() => setCategoryFilter("EXAM")} />
        <FilterChip label={t("Events")} selected={categoryFilter === "EVENT"} onPress={() => setCategoryFilter("EVENT")} />
      </ScrollView>

      {calQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : calQ.isError ? (
        <ApiQueryErrorState error={calQ.error} onRetry={() => void calQ.refetch()} />
      ) : viewMode === "MONTH" ? (
        <View style={{ gap: spacing.md }}>
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs }}>
            <View style={styles.weekRow}>
              {WEEKDAY_HEADERS.map((wd) => (
                <View key={wd} style={styles.dayCellHeader}>
                  <AppText variant="micro" tone="secondary" style={{ fontWeight: "600" }}>
                    {t(wd)}
                  </AppText>
                </View>
              ))}
            </View>
            <View style={styles.gridWrap}>
              {monthCells.map((cell, idx) => {
                if (!cell) return <View key={`empty-${idx}`} style={styles.dayCell} />;
                const items = byDate.get(cell.date) ?? [];
                const active = activeSelectedDate === cell.date;
                const isToday = cell.date === data?.todayDate;
                return (
                  <Pressable
                    key={cell.date}
                    accessibilityRole="button"
                    accessibilityLabel={`${cell.date}, ${items.length} events`}
                    onPress={() => setSelectedDate(cell.date)}
                    style={[
                      styles.dayCell,
                      {
                        borderRadius: radius.sm,
                        borderWidth: 1,
                        borderColor: active ? colors.accent : isToday ? colors.borderStrong : colors.border,
                        backgroundColor: active ? colors.accentSoft : colors.surface,
                      },
                    ]}
                  >
                    <AppText variant="meta" tabular style={{ fontWeight: active || isToday ? "700" : "500" }}>
                      {cell.day}
                    </AppText>
                    {items.length > 0 ? (
                      <View style={{ flexDirection: "row", gap: 3, marginTop: 2 }}>
                        {items.slice(0, 3).map((di) => (
                          <View
                            key={di.id}
                            style={{
                              width: 5,
                              height: 5,
                              borderRadius: 3,
                              backgroundColor:
                                di.type === "EXAM"
                                  ? colors.warningText
                                  : di.type === "HOLIDAY"
                                    ? colors.error
                                    : colors.accent,
                            }}
                          />
                        ))}
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </SurfaceGroup>

          {activeSelectedDate ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={activeSelectedDate} />
              {(byDate.get(activeSelectedDate) ?? []).length === 0 ? (
                <EmptyState title={t("No scheduled items on this date")} />
              ) : (
                <SurfaceGroup>
                  {(byDate.get(activeSelectedDate) ?? []).map((item, idx, arr) => (
                    <ListRow
                      key={item.id}
                      leading={<CalendarIcon size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      title={item.title}
                      subtitle={item.meta}
                      trailing={
                        <StatusIndicator
                          label={t(
                            item.type === "EXAM"
                              ? "Exam"
                              : item.type === "WORKING_OVERRIDE"
                                ? "Special Working Day"
                                : item.type === "HOLIDAY"
                                  ? "Holiday"
                                  : "Event",
                          )}
                          tone={
                            item.type === "EXAM"
                              ? "warning"
                              : item.type === "WORKING_OVERRIDE"
                                ? "accent"
                                : item.type === "HOLIDAY"
                                  ? "error"
                                  : "success"
                          }
                          showIcon={false}
                        />
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}
        </View>
      ) : visibleItems.length === 0 ? (
        <EmptyState title={t("No upcoming events this month")} />
      ) : (
        <SurfaceGroup>
          {visibleItems.map((item, idx, arr) => (
            <ListRow
              key={item.id}
              leading={<CalendarIcon size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              title={item.title}
              subtitle={`${item.date} · ${item.meta}`}
              trailing={
                <StatusIndicator
                  label={t(
                    item.type === "EXAM"
                      ? "Exam"
                      : item.type === "WORKING_OVERRIDE"
                        ? "Special Working Day"
                        : item.type === "HOLIDAY"
                          ? "Holiday"
                          : "Event",
                  )}
                  tone={
                    item.type === "EXAM"
                      ? "warning"
                      : item.type === "WORKING_OVERRIDE"
                        ? "accent"
                        : item.type === "HOLIDAY"
                          ? "error"
                          : "success"
                  }
                  showIcon={false}
                />
              }
              showDivider={idx < arr.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  weekRow: {
    flexDirection: "row",
  },
  dayCellHeader: {
    width: "14.28%",
    alignItems: "center",
    paddingVertical: 4,
  },
  gridWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 2,
  },
  dayCell: {
    width: "13.7%",
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
});
