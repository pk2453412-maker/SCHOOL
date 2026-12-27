import { useStudentQueryKey } from "@/features/student/student-queries";
import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { Calendar as CalendarIcon, GraduationCap } from "lucide-react-native";
import {
  AppScreen,
  AppText,
  BaseButton,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  NetworkStatusBanner,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TimetableSkeleton,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useStudentTimetable } from "@/features/student/student-queries";
import { formatMinutesAsClock, TimetableAgendaList } from "@/features/student/student-widgets";

type CalendarViewMode = "DAY" | "WEEK" | "EVENTS";

function addDaysIso(dateIso: string, days: number): string {
  const dt = new Date(`${dateIso}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function StudentTimetableAndCalendarScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [viewMode, setViewMode] = useState<CalendarViewMode>("DAY");
  const [requestedDate, setSelectedDate] = useState<string>();
  // Omitting date asks the server for today in the school's timezone.
  const timetable = useStudentTimetable(requestedDate);
  const selectedDate = requestedDate ?? timetable.data?.date ?? "";

  const monthIso = selectedDate.slice(0, 7);
  const calendarFeed = useQuery({
    queryKey: useStudentQueryKey(["student", "school-calendar", monthIso]),
    enabled: Boolean(monthIso),
    queryFn: ({ signal }) =>
      mobileApi.get<{
        items?: Array<{
          id: string;
          source: string;
          title: string;
          category: string;
          startAt: string;
          endAt?: string | null;
          venue?: string | null;
        }>;
      }>(buildQueryPath(MOBILE_ENDPOINTS.studentCalendar, { month: monthIso }), { signal }),
  });

  const selectedDayObj = useMemo(() => {
    const match = timetable.data?.weekDays.find((d) => d.date === selectedDate);
    if (match) return match;
    if (!timetable.data) return null;
    return {
      date: timetable.data.date,
      weekday: timetable.data.weekday,
      isHoliday: timetable.data.isHoliday,
      holidayTitle: timetable.data.holidayTitle,
      isWeekend: timetable.data.isWeekend,
      slots: timetable.data.slots,
      examSchedules: timetable.data.examSchedules,
    };
  }, [timetable.data, selectedDate]);

  return (
    <AppScreen
      refreshing={timetable.isRefetching || calendarFeed.isRefetching}
      onRefresh={() => {
        void timetable.refetch();
        void calendarFeed.refetch();
      }}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          title={t("Timetable")}
          subtitle={
            timetable.data
              ? `${timetable.data.date} · ${timetable.data.timezone}`
              : undefined
          }
          showBack
        />
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          <FilterChip label={t("Day")} selected={viewMode === "DAY"} onPress={() => setViewMode("DAY")} />
          <FilterChip label={t("Week")} selected={viewMode === "WEEK"} onPress={() => setViewMode("WEEK")} />
          <FilterChip label={t("Calendar")} selected={viewMode === "EVENTS"} onPress={() => setViewMode("EVENTS")} />
        </View>
        <BaseButton
          label={t("Today")}
          variant="outline"
          compact
          onPress={() => setSelectedDate(undefined)}
        />
      </View>

      {/* Day strip */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
        <BaseButton
          label="<"
          variant="outline"
          compact
          accessibilityLabel="Previous week"
          onPress={() => selectedDate && setSelectedDate(addDaysIso(selectedDate, -7))}
        />
        <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, justifyContent: "center" }}>
          {(timetable.data?.weekDays ?? []).map((day) => {
            const wd = WEEKDAY_SHORT[day.weekday];
            const label = `${wd ? t(wd) : ""} ${day.date.slice(8, 10)}`;
            return (
              <FilterChip
                key={day.date}
                label={label}
                selected={day.date === selectedDate}
                onPress={() => setSelectedDate(day.date)}
              />
            );
          })}
        </View>
        <BaseButton
          label=">"
          variant="outline"
          compact
          accessibilityLabel="Next week"
          onPress={() => selectedDate && setSelectedDate(addDaysIso(selectedDate, 7))}
        />
      </View>

      {timetable.isLoading ? (
        <TimetableSkeleton />
      ) : timetable.error ? (
        <ErrorState message={toConciseErrorMessage(timetable.error)} onRetry={() => void timetable.refetch()} />
      ) : viewMode === "DAY" ? (
        <View style={{ gap: spacing.md }}>
          {selectedDayObj?.examSchedules && selectedDayObj.examSchedules.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <SectionHeader title={t("Examination Timetable")} />
              <SurfaceGroup>
                {selectedDayObj.examSchedules.map((ex, idx, arr) => (
                  <ListRow
                    key={ex.id}
                    title={`${ex.subjectName} (${ex.examinationName})`}
                    subtitle={`${formatMinutesAsClock(ex.startMinute)}–${formatMinutesAsClock(ex.endMinute)}${ex.roomCode ? ` · ${ex.roomCode}` : ""}`}
                    leading={<GraduationCap size={18} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={<StatusIndicator label={t("Examinations")} tone="warning" />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push("/(student)/examinations")}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {selectedDayObj?.isHoliday ? (
            <EmptyState
              title={t("School closed today")}
              description={selectedDayObj.holidayTitle ?? t("Holiday")}
            />
          ) : selectedDayObj?.isWeekend ? (
            <EmptyState title={t("Weekend break")} description={t("No classes scheduled")} />
          ) : selectedDayObj && selectedDayObj.slots.length > 0 ? (
            <TimetableAgendaList
              slots={selectedDayObj.slots}
              onSelectSlot={(slot) => {
                if (slot.subjectId) {
                  router.push(`/(student)/subjects/${slot.subjectId}`);
                }
              }}
            />
          ) : (
            <EmptyState title={t("No classes scheduled")} description={selectedDate} />
          )}
        </View>
      ) : viewMode === "WEEK" ? (
        <View style={{ gap: spacing.md }}>
          {(timetable.data?.weekDays ?? []).map((day) => {
            const label = `${WEEKDAY_SHORT[day.weekday] ?? ""} · ${day.date}`;
            return (
              <View key={day.date} style={{ gap: spacing.xs }}>
                <SectionHeader title={label} />
                {day.isHoliday ? (
                  <SurfaceGroup>
                    <ListRow title={t("Holiday")} subtitle={day.holidayTitle ?? undefined} showDivider={false} />
                  </SurfaceGroup>
                ) : day.slots.length > 0 ? (
                  <TimetableAgendaList
                    slots={day.slots}
                    onSelectSlot={(slot) =>
                      slot.subjectId ? router.push(`/(student)/subjects/${slot.subjectId}`) : undefined
                    }
                  />
                ) : (
                  <SurfaceGroup>
                    <ListRow
                      title={day.isWeekend ? t("Weekend break") : t("No classes scheduled")}
                      showDivider={false}
                    />
                  </SurfaceGroup>
                )}
              </View>
            );
          })}
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={`${t("Academic Calendar")} · ${monthIso}`} />
          {calendarFeed.isLoading ? (
            <TimetableSkeleton />
          ) : calendarFeed.error ? (
            <ErrorState message={toConciseErrorMessage(calendarFeed.error)} onRetry={() => void calendarFeed.refetch()} />
          ) : (calendarFeed.data?.items?.length ?? 0) > 0 ? (
            <SurfaceGroup>
              {calendarFeed.data!.items!.map((item, idx, arr) => (
                <ListRow
                  key={item.id}
                  title={item.title}
                  subtitle={`${item.category} · ${item.startAt.slice(0, 10)}${item.venue ? ` · ${item.venue}` : ""}`}
                  leading={<CalendarIcon size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={<StatusIndicator label={item.category} tone="neutral" showIcon={false} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          ) : (
            <EmptyState title={t("No upcoming events this month")} />
          )}
        </View>
      )}
    </AppScreen>
  );
}
