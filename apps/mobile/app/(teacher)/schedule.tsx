import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useTeacherSchedule } from "@/features/teacher/teacher-queries";

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function TeacherScheduleScreen() {
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [view, setView] = useState<"TODAY" | "WEEK">("TODAY");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const schedQ = useTeacherSchedule();
  const data = schedQ.data;
  const activeDay =
    data?.weekDays.find((d) => d.dateIso === (selectedDay ?? data.todayDate)) ?? data?.weekDays[0];

  const periods = view === "WEEK" ? (activeDay?.periods ?? []) : (data?.todayPeriods ?? []);
  const freePeriods = view === "WEEK" ? (activeDay?.freePeriods ?? []) : (data?.freePeriodsToday ?? []);
  const isHoliday = view === "WEEK" ? Boolean(activeDay?.isHoliday) : Boolean(data?.isHoliday);
  const holidayTitle = view === "WEEK" ? activeDay?.holidayTitle : data?.holidayTitle;

  return (
    <AppScreen
      refreshing={schedQ.isRefetching}
      onRefresh={() => void schedQ.refetch()}
      header={<ScreenHeader title={t("Teaching Schedule")} subtitle={data?.todayDate} showBack />}
    >
      <SegmentedControl
        value={view}
        onChange={(v) => setView(v as "TODAY" | "WEEK")}
        options={[
          { label: t("Today"), value: "TODAY" },
          { label: t("Weekly"), value: "WEEK" },
        ]}
      />

      {view === "WEEK" && data?.weekDays?.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {data.weekDays.map((wd) => (
            <FilterChip
              key={wd.dateIso}
              label={`${t(WEEKDAY_NAMES[wd.weekday] ?? "Day")} ${wd.dateIso.slice(8, 10)}`}
              selected={(selectedDay ?? data.todayDate) === wd.dateIso}
              onPress={() => setSelectedDay(wd.dateIso)}
            />
          ))}
        </ScrollView>
      ) : null}

      {schedQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : schedQ.isError ? (
        <ApiQueryErrorState error={schedQ.error} onRetry={() => void schedQ.refetch()} />
      ) : isHoliday ? (
        <EmptyState title={t("School Holiday")} description={holidayTitle ?? t("No scheduled periods.")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Scheduled & Substitute Classes")} />
            {periods.length === 0 ? (
              <EmptyState title={t("No classes scheduled for this day")} />
            ) : (
              <SurfaceGroup>
                {periods.map((p, idx, arr) => (
                  <ListRow
                    key={p.id}
                    title={`${p.subjectName} · ${p.className}${p.sectionName ? ` ${p.sectionName}` : ""}`}
                    subtitle={[
                      `${p.startTime}–${p.endTime}`,
                      p.roomCode ? `${t("Room")} ${p.roomCode}` : null,
                      p.overrideReason,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <StatusIndicator
                        label={
                          p.kind === "CANCELLED"
                            ? t("Cancelled")
                            : p.isSubstitute
                              ? t("Substitute")
                              : p.isCurrent
                                ? t("Now")
                                : p.periodLabel
                        }
                        tone={
                          p.kind === "CANCELLED"
                            ? "error"
                            : p.isSubstitute
                              ? "warning"
                              : p.isCurrent
                                ? "accent"
                                : "neutral"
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

          {freePeriods.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Free Periods")} />
              <SurfaceGroup>
                {freePeriods.map((fp, idx, arr) => (
                  <ListRow
                    key={fp.id}
                    title={fp.label}
                    subtitle={`${fp.startTime}–${fp.endTime}`}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
