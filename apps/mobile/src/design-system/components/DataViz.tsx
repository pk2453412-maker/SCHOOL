import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { Clock } from "lucide-react-native";
import { useAppTheme } from "../themes/ThemeProvider";
import { ICON_STROKE_WIDTH } from "../icons/AppIcon";
import { AppText } from "../typography/AppText";
import { SegmentedControl, StatusIndicator } from "../primitives/Indicators";
import { SurfaceGroup } from "../components/SectionAndList";

export interface ChartBarDatum {
  label: string;
  value: number;
  displayValue?: string;
}

export function ChartContainer({
  title,
  unit,
  dateRange,
  data,
  legend,
}: {
  title: string;
  unit?: string;
  dateRange?: string;
  data: ChartBarDatum[];
  legend?: string;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const maxValue = Math.max(1, ...data.map((d) => d.value));

  return (
    <View
      style={[
        styles.chartCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.md,
        },
      ]}
    >
      <View style={styles.chartHeader}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="bodyMedium" color={colors.textPrimary} numberOfLines={1}>
            {title}
          </AppText>
          {dateRange || unit ? (
            <AppText variant="micro" tone="secondary" numberOfLines={1}>
              {[dateRange, unit].filter(Boolean).join(" • ")}
            </AppText>
          ) : null}
        </View>
      </View>

      {data.length === 0 ? (
        <AppText variant="meta" tone="secondary">
          No chart data available
        </AppText>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {data.map((item) => {
            const pct = Math.max(4, Math.round((item.value / maxValue) * 100));
            return (
              <View key={item.label} style={{ gap: 4 }}>
                <View style={styles.barLabelRow}>
                  <AppText variant="micro" color={colors.textPrimary} numberOfLines={1} style={{ flex: 1 }}>
                    {item.label}
                  </AppText>
                  <AppText variant="micro" color={colors.textSecondary} tabular>
                    {item.displayValue ?? String(item.value)}
                  </AppText>
                </View>
                <Svg width="100%" height={8} viewBox="0 0 100 8" preserveAspectRatio="none">
                  <Rect x={0} y={0} width={100} height={8} rx={4} fill={colors.surfaceMuted} />
                  <Rect x={0} y={0} width={pct} height={8} rx={4} fill={colors.accent} />
                </Svg>
              </View>
            );
          })}
        </View>
      )}

      {legend ? (
        <AppText variant="micro" tone="secondary">
          {legend}
        </AppText>
      ) : null}
    </View>
  );
}

export interface ScheduleAgendaItem {
  id: string;
  weekday?: number; // 0 (Sun) - 6 (Sat)
  startTime: string;
  endTime: string;
  title: string;
  subtitle?: string | null;
  location?: string | null;
  isHighlight?: boolean;
  badgeText?: string;
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function AgendaList({
  items,
  emptyLabel = "No sessions scheduled.",
}: {
  items: ScheduleAgendaItem[];
  emptyLabel?: string;
}) {
  const { colors, spacing, radius } = useAppTheme();
  if (items.length === 0) {
    return (
      <SurfaceGroup>
        <View style={{ padding: spacing.lg }}>
          <AppText variant="meta" tone="secondary">
            {emptyLabel}
          </AppText>
        </View>
      </SurfaceGroup>
    );
  }

  return (
    <SurfaceGroup>
      {items.map((item, idx) => (
        <View
          key={item.id}
          style={[
            styles.agendaRow,
            {
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.md,
              borderBottomWidth: idx < items.length - 1 ? StyleSheet.hairlineWidth : 0,
              borderBottomColor: colors.divider,
            },
          ]}
        >
          <View style={styles.timeCol}>
            <AppText variant="bodyMedium" color={colors.accent} tabular>
              {item.startTime}
            </AppText>
            <AppText variant="micro" tone="secondary" tabular>
              {item.endTime}
            </AppText>
          </View>
          <View
            style={[
              styles.verticalRule,
              {
                backgroundColor: item.isHighlight ? colors.warning : colors.accent,
                borderRadius: radius.pill,
              },
            ]}
          />
          <View style={styles.agendaBody}>
            <AppText variant="rowTitle" numberOfLines={1}>
              {item.title}
            </AppText>
            {item.subtitle || item.location ? (
              <AppText variant="micro" tone="secondary" numberOfLines={1}>
                {[item.subtitle, item.location].filter(Boolean).join(" • ")}
              </AppText>
            ) : null}
            {item.badgeText ? (
              <View style={{ marginTop: 2 }}>
                <StatusIndicator label={item.badgeText} tone={item.isHighlight ? "warning" : "info"} showIcon={false} />
              </View>
            ) : null}
          </View>
        </View>
      ))}
    </SurfaceGroup>
  );
}

export function ScheduleCalendar({
  todayItems,
  weeklyItems = [],
  initialMode = "DAY",
  emptyDayLabel = "No scheduled sessions for this day.",
}: {
  todayItems: ScheduleAgendaItem[];
  weeklyItems?: ScheduleAgendaItem[];
  initialMode?: "DAY" | "WEEK" | "AGENDA";
  emptyDayLabel?: string;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const [mode, setMode] = useState<"DAY" | "WEEK" | "AGENDA">(initialMode);
  const currentWeekday = new Date().getDay();
  const [selectedDay, setSelectedDay] = useState<number>(currentWeekday === 0 ? 1 : currentWeekday);

  const dayFiltered =
    weeklyItems.length > 0
      ? weeklyItems.filter((item) => item.weekday === selectedDay)
      : todayItems;

  return (
    <View style={{ gap: spacing.md }}>
      <SegmentedControl
        value={mode}
        onChange={setMode}
        options={[
          { value: "DAY", label: "Day" },
          { value: "WEEK", label: "Week" },
          { value: "AGENDA", label: "Agenda" },
        ]}
      />

      {mode === "DAY" || mode === "WEEK" ? (
        <View style={{ gap: spacing.md }}>
          <View style={styles.dayStrip}>
            {[1, 2, 3, 4, 5, 6].map((dayIdx) => {
              const active = selectedDay === dayIdx;
              const isToday = dayIdx === currentWeekday;
              return (
                <Pressable
                  key={dayIdx}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setSelectedDay(dayIdx)}
                  style={[
                    styles.dayPill,
                    {
                      minHeight: touchTargets.compactControlHeight,
                      borderRadius: radius.md,
                      backgroundColor: active ? colors.accent : colors.surface,
                      borderColor: active ? colors.accent : isToday ? colors.accentBorder : colors.border,
                    },
                  ]}
                >
                  <AppText
                    variant="micro"
                    color={active ? colors.accentForeground : colors.textPrimary}
                  >
                    {WEEKDAY_SHORT[dayIdx]}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <AgendaList
            items={selectedDay === currentWeekday && dayFiltered.length === 0 ? todayItems : dayFiltered}
            emptyLabel={emptyDayLabel}
          />
        </View>
      ) : (
        <AgendaList items={weeklyItems.length > 0 ? weeklyItems : todayItems} emptyLabel={emptyDayLabel} />
      )}
    </View>
  );
}

export function ProgressBar({
  progress,
  height = 6,
  tone = "accent",
}: {
  progress: number;
  height?: number;
  tone?: "accent" | "success" | "warning" | "error";
}) {
  const { colors, radius } = useAppTheme();
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const fillColor =
    tone === "success"
      ? colors.success
      : tone === "warning"
        ? colors.warningText
        : tone === "error"
          ? colors.error
          : colors.accent;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{
        width: "100%",
        height,
        borderRadius: radius.pill,
        backgroundColor: colors.surfaceMuted,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${Math.round(clamped * 100)}%`,
          height: "100%",
          borderRadius: radius.pill,
          backgroundColor: fillColor,
        }}
      />
    </View>
  );
}

export function TrendChart({
  data,
  unit = "",
}: {
  data: ChartBarDatum[];
  unit?: string;
}) {
  const { colors, spacing } = useAppTheme();
  const maxVal = Math.max(100, ...data.map((d) => d.value));

  return (
    <View style={{ gap: spacing.sm }}>
      {data.map((pt) => {
        const pct = Math.max(4, Math.min(100, Math.round((pt.value / maxVal) * 100)));
        return (
          <View key={pt.label} style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <AppText variant="micro" numberOfLines={1} style={{ flex: 1 }}>
                {pt.label}
              </AppText>
              <AppText variant="micro" tone="secondary" tabular>
                {pt.displayValue ?? `${Math.round(pt.value)}${unit}`}
              </AppText>
            </View>
            <Svg width="100%" height={8} viewBox="0 0 100 8" preserveAspectRatio="none">
              <Rect x={0} y={0} width={100} height={8} rx={4} fill={colors.surfaceMuted} />
              <Rect x={0} y={0} width={pct} height={8} rx={4} fill={colors.accent} />
            </Svg>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chartCard: {
    borderWidth: 1,
  },
  chartHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  barLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  agendaRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 12,
  },
  timeCol: {
    width: 54,
    justifyContent: "center",
  },
  verticalRule: {
    width: 3,
    minHeight: 32,
  },
  agendaBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
    gap: 2,
  },
  dayStrip: {
    flexDirection: "row",
    gap: 6,
  },
  dayPill: {
    flex: 1,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
