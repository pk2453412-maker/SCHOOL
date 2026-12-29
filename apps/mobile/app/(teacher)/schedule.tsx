import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useRouter } from "expo-router";
import { shiftIsoCalendarDate, studentCampusPath } from "@arclivo/portal-core";
import { ChevronLeft, ChevronRight, Clock3, MapPin } from "lucide-react-native";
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
import { useAppLocale } from "@/localization/i18n";
import { useTeacherSchedule } from "@/features/teacher/teacher-queries";
import type { TeacherSchedulePeriod } from "@/features/teacher/teacher-types";

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export default function TeacherScheduleScreen() {
  const router = useRouter();
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [view, setView] = useState<"TODAY" | "DAY" | "WEEK">("TODAY");
  const [requestedDate, setRequestedDate] = useState<string | undefined>(undefined);

  const schedQ = useTeacherSchedule(requestedDate);
  const data = schedQ.data;
  const activeDate = requestedDate ?? data?.dateIso ?? data?.todayDate ?? "";

  const visibleWeekDays = useMemo(() => {
    const days = data?.weekDays ?? [];
    const working = days.filter(
      (d) =>
        !d.isWeekend ||
        d.isWorkingOverride ||
        d.periods.length > 0 ||
        (d.examSchedules?.length ?? 0) > 0,
    );
    return working.length > 0 ? working : days;
  }, [data?.weekDays]);

  const activeDay =
    visibleWeekDays.find((d) => d.dateIso === activeDate) ??
    data?.weekDays.find((d) => d.dateIso === activeDate) ??
    visibleWeekDays[0];

  const periods: TeacherSchedulePeriod[] =
    view === "WEEK" ? (activeDay?.periods ?? []) : (data?.todayPeriods ?? []);
  const breakSlots =
    view === "WEEK" ? (activeDay?.breakSlots ?? []) : (data?.breakSlotsToday ?? []);
  const freePeriods =
    view === "WEEK" ? (activeDay?.freePeriods ?? []) : (data?.freePeriodsToday ?? []);
  const examSchedules =
    view === "WEEK" ? (activeDay?.examSchedules ?? []) : (data?.examSchedulesToday ?? []);
  const isHoliday = view === "WEEK" ? Boolean(activeDay?.isHoliday) : Boolean(data?.isHoliday);
  const holidayTitle = view === "WEEK" ? activeDay?.holidayTitle : data?.holidayTitle;
  const isWorkingOverride =
    view === "WEEK" ? Boolean(activeDay?.isWorkingOverride) : Boolean(data?.isWorkingOverride);
  const workingOverrideTitle =
    view === "WEEK" ? activeDay?.workingOverrideTitle : data?.workingOverrideTitle;

  const combinedTimeline = useMemo(() => {
    const pRows = periods.map((p) => ({
      rowType: "PERIOD" as const,
      startMinute: p.startMinute,
      period: p,
    }));
    const bRows = breakSlots.map((b) => ({
      rowType: "BREAK" as const,
      startMinute: b.startMinute,
      brk: b,
    }));
    return [...pRows, ...bRows].sort(
      (a, b) => a.startMinute - b.startMinute || (a.rowType === "PERIOD" ? -1 : 1),
    );
  }, [periods, breakSlots]);

  const activeTeachingCount = periods.filter(
    (p) => p.kind !== "CANCELLED" && p.kind !== "REASSIGNED",
  ).length;
  const subCount = periods.filter(
    (p) => p.isSubstitute && p.kind !== "CANCELLED" && p.kind !== "REASSIGNED",
  ).length;

  const focusHero = data?.currentPeriod ?? data?.nextPeriod ?? null;
  const heroTitle = !data
    ? t("My Timetable")
    : data.scheduleState === "CURRENT" && data.currentPeriod
      ? data.currentPeriod.subjectName
      : data.scheduleState === "NEXT" && data.nextPeriod
        ? data.nextPeriod.subjectName
        : data.scheduleState === "HOLIDAY"
          ? data.holidayTitle ?? t("Holiday")
          : data.scheduleState === "COMPLETE"
            ? t("Classes finished for today")
            : data.scheduleState === "NO_ASSIGNMENT"
              ? t("No teaching assignment")
              : t("No classes today");

  return (
    <AppScreen
      refreshing={schedQ.isRefetching}
      onRefresh={() => void schedQ.refetch()}
      header={
        <ScreenHeader
          title={t("My Timetable")}
          subtitle={
            data ? [data.dateIso, data.academicSessionName, data.branchName].filter(Boolean).join(" · ") : undefined
          }
          showBack
        />
      }
    >
      {/* Navigation controls */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.xs }}>
        <BaseButton
          label=""
          variant="secondary"
          compact
          accessibilityLabel={t("Previous Week")}
          onPress={() =>
            activeDate &&
            setRequestedDate(shiftIsoCalendarDate(activeDate, view === "WEEK" ? -7 : -1))
          }
          icon={<ChevronLeft size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
        />
        <BaseButton
          label={t("Return to Today")}
          variant="secondary"
          compact
          onPress={() => {
            setView("TODAY");
            setRequestedDate(undefined);
          }}
        />
        <BaseButton
          label=""
          variant="secondary"
          compact
          accessibilityLabel={t("Next Week")}
          onPress={() =>
            activeDate &&
            setRequestedDate(shiftIsoCalendarDate(activeDate, view === "WEEK" ? 7 : 1))
          }
          icon={<ChevronRight size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
        />
      </View>

      <SegmentedControl
        value={view}
        onChange={(v) => {
          const next = v as "TODAY" | "DAY" | "WEEK";
          if (next === "TODAY") setRequestedDate(undefined);
          setView(next);
        }}
        options={[
          { label: t("Today"), value: "TODAY" },
          { label: t("Day view"), value: "DAY" },
          { label: t("Weekly"), value: "WEEK" },
        ]}
      />

      {view === "WEEK" && visibleWeekDays.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {visibleWeekDays.map((wd) => (
            <FilterChip
              key={wd.dateIso}
              label={`${t(WEEKDAY_NAMES[wd.weekday] ?? "Mon")} ${wd.dateIso.slice(8, 10)}`}
              selected={activeDate === wd.dateIso}
              onPress={() => setRequestedDate(wd.dateIso)}
            />
          ))}
        </ScrollView>
      ) : null}

      {schedQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : schedQ.isError ? (
        <ApiQueryErrorState error={schedQ.error} onRetry={() => void schedQ.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {/* Synchronized Campus SVG Hero */}
          {data ? (
            <View
              style={{
                backgroundColor: "#044C3C",
                borderRadius: radius.md,
                padding: spacing.md,
                overflow: "hidden",
                minHeight: 130,
                justifyContent: "center",
              }}
            >
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  bottom: 0,
                  right: "-26%",
                  width: "80%",
                  aspectRatio: 480 / 190,
                  opacity: 0.83,
                }}
              >
                <Svg width="100%" height="100%" viewBox="0 0 480 190">
                  <Path d={studentCampusPath} stroke="#CEEFD8" strokeWidth={1.5} fill="none" />
                </Svg>
              </View>
              <View style={{ width: "74%", gap: 5 }}>
                <AppText variant="micro" color="#C6F9DE" style={{ fontWeight: "700", letterSpacing: 1 }}>
                  {data.scheduleState === "CURRENT"
                    ? t("Current Class").toUpperCase()
                    : data.scheduleState === "NEXT"
                      ? t("Next Class").toUpperCase()
                      : t("Today").toUpperCase()}
                </AppText>
                <AppText variant="screenTitle" color="#FFFFFF" style={{ fontWeight: "700" }}>
                  {heroTitle}
                </AppText>
                {focusHero ? (
                  <View style={{ gap: 2 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Clock3 size={13} color="#E6FFF1" />
                      <AppText variant="meta" color="#FFFFFF" tabular>
                        {focusHero.startTime} – {focusHero.endTime}
                      </AppText>
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <MapPin size={13} color="#E6FFF1" />
                      <AppText variant="meta" color="#FFFFFF">
                        {[focusHero.className, focusHero.sectionName, focusHero.roomCode]
                          .filter(Boolean)
                          .join(" · ")}
                      </AppText>
                    </View>
                  </View>
                ) : (
                  <AppText variant="meta" color="#E6FFF1">
                    {data.dateIso}
                  </AppText>
                )}
              </View>
            </View>
          ) : null}

          {/* Horizontal Summary Strip */}
          <SurfaceGroup>
            <View style={{ flexDirection: "row" }}>
              {[
                { label: t("Teaching Periods"), val: activeTeachingCount },
                { label: t("Free Periods"), val: freePeriods.length },
                { label: t("Substitutions"), val: subCount },
              ].map((item, idx, arr) => (
                <View
                  key={item.label}
                  style={{
                    flex: 1,
                    alignItems: "center",
                    paddingVertical: spacing.sm,
                    borderRightWidth: idx < arr.length - 1 ? 1 : 0,
                    borderRightColor: colors.divider,
                  }}
                >
                  <AppText variant="bodyMedium" tabular style={{ fontWeight: "700" }}>
                    {String(item.val).padStart(2, "0")}
                  </AppText>
                  <AppText variant="micro" tone="secondary" numberOfLines={1}>
                    {item.label}
                  </AppText>
                </View>
              ))}
            </View>
          </SurfaceGroup>

          {isWorkingOverride ? (
            <SurfaceGroup style={{ padding: spacing.sm, borderColor: colors.accent }}>
              <AppText variant="meta" style={{ color: colors.accent, fontWeight: "600" }}>
                {t("Special Working Day")}
                {workingOverrideTitle ? `: ${workingOverrideTitle}` : ""}
              </AppText>
            </SurfaceGroup>
          ) : null}

          {examSchedules.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Examinations")} />
              <SurfaceGroup>
                {examSchedules.map((ex, idx, arr) => (
                  <ListRow
                    key={ex.id}
                    title={`${ex.subjectName} · ${[ex.className, ex.sectionName].filter(Boolean).join(" ")}`}
                    subtitle={`${ex.examinationName} · ${ex.startTime}–${ex.endTime}${ex.roomCode ? ` · ${t("Room")} ${ex.roomCode}` : ""}`}
                    trailing={<StatusIndicator label={t("Exam")} tone="warning" showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {isHoliday ? (
            <EmptyState
              title={holidayTitle ?? t("Holiday")}
              description={t("Holiday — regular classes suspended.")}
            />
          ) : (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Scheduled & Substitute Classes")} />
              {combinedTimeline.length === 0 ? (
                <EmptyState
                  title={
                    data && !data.hasTeachingAssignment
                      ? t("No teaching assignment")
                      : t("No periods scheduled today")
                  }
                />
              ) : (
                <SurfaceGroup>
                  {combinedTimeline.map((row, idx, arr) => {
                    if (row.rowType === "BREAK") {
                      return (
                        <ListRow
                          key={`brk-${row.brk.id}`}
                          title={row.brk.label}
                          subtitle={`${row.brk.startTime}–${row.brk.endTime}`}
                          trailing={<StatusIndicator label={t("Break")} tone="neutral" showIcon={false} />}
                          showDivider={idx < arr.length - 1}
                        />
                      );
                    }
                    const p = row.period;
                    const inactive = p.kind === "CANCELLED" || p.kind === "REASSIGNED";
                    return (
                      <ListRow
                        key={p.id}
                        title={`${p.subjectName} · ${p.className}${p.sectionName ? ` ${p.sectionName}` : ""}`}
                        subtitle={[
                          `${p.startTime}–${p.endTime}`,
                          p.roomCode ? `${t("Room")} ${p.roomCode}` : null,
                          p.kind === "REASSIGNED" && p.substituteTeacherName
                            ? `-> ${p.substituteTeacherName}`
                            : null,
                          p.isSubstitute && p.originalTeacherName
                            ? `(${p.originalTeacherName})`
                            : null,
                          p.overrideReason,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        trailing={
                          <StatusIndicator
                            label={
                              p.kind === "CANCELLED"
                                ? t("Cancelled")
                                : p.kind === "REASSIGNED"
                                  ? t("Reassigned")
                                  : p.isSubstitute
                                    ? t("Substitute")
                                    : p.kind === "RESCHEDULED"
                                      ? t("Rescheduled")
                                      : p.id === data?.currentPeriodId || p.isCurrent
                                        ? t("Current")
                                        : p.periodLabel
                            }
                            tone={
                              p.kind === "CANCELLED"
                                ? "error"
                                : p.isSubstitute || p.kind === "RESCHEDULED"
                                  ? "warning"
                                  : p.id === data?.currentPeriodId || p.isCurrent
                                    ? "success"
                                    : "neutral"
                            }
                            showIcon={false}
                          />
                        }
                        showChevron={!inactive}
                        showDivider={idx < arr.length - 1}
                        onPress={
                          inactive
                            ? undefined
                            : () =>
                                router.push({
                                  pathname: "/(teacher)/classes/[id]",
                                  params: {
                                    id: p.academicClassId,
                                    sectionId: p.sectionId ?? "",
                                  },
                                })
                        }
                      />
                    );
                  })}
                </SurfaceGroup>
              )}
            </View>
          )}

          {freePeriods.length > 0 && !isHoliday ? (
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
