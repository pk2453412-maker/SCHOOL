import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Award, Calendar, Clock, Layers, UserCheck } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { TimetableCard } from "@/components/cards/domain-cards";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  classifyScheduleSlots,
  getSchoolMinutesOfDay,
  getSchoolTodayIso,
  type CoordinatorDailySlot,
} from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

function shiftIsoDate(baseIso: string, delta: number): string {
  const dt = new Date(`${baseIso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

export default function AcademicCoordinatorScheduleScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useCoordinatorLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const schoolTz = bootstrap?.school.timezone;
  const todayIso = getSchoolTodayIso(schoolTz);
  const tomorrowIso = shiftIsoDate(todayIso, 1);

  const [dateIso, setDateIso] = useState(todayIso);
  const [classFilter, setClassFilter] = useState("ALL");

  const dailyQ = useQuery({
    queryKey: ["coord-daily-schedule", schoolId, branchId, dateIso, epoch],
    enabled: caps.canViewTimetable && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ dateIso: string; slots: CoordinatorDailySlot[] }>(
        buildQueryPath("/api/v1/school/timetables/daily", {
          date: dateIso,
          branchId: branchId === "ALL" ? undefined : branchId,
        }),
        { signal },
      ),
  });

  const allSlots = useMemo(() => dailyQ.data?.slots ?? [], [dailyQ.data?.slots]);
  const classOptions = useMemo(() => {
    const names = new Set(allSlots.map((s) => s.class_name));
    return ["ALL", ...Array.from(names)];
  }, [allSlots]);

  const filtered = useMemo(() => {
    if (classFilter === "ALL") return allSlots;
    return allSlots.filter((s) => s.class_name === classFilter);
  }, [allSlots, classFilter]);

  const nowMin = getSchoolMinutesOfDay(schoolTz);
  const buckets =
    dateIso === todayIso
      ? classifyScheduleSlots(filtered, nowMin)
      : { current: [], upcoming: filtered, completed: [] };

  if (!caps.canViewTimetable && !caps.canViewCalendar) {
    return (
      <AppScreen header={<AppHeader title={t("Schedule")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={dailyQ.isRefetching}
      onRefresh={() => {
        if (caps.canViewTimetable) void dailyQ.refetch();
      }}
      header={<AppHeader title={t("Schedule")} subtitle={dateIso} />}
    >
      <LeadershipContextBar />

      <SurfaceGroup>
        {caps.canViewTimetable ? (
          <ListRow
            title={t("Timetable Master")}
            subtitle={t("Weekly & Draft Versions")}
            leading={<Layers size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(academic-coordinator)/timetables" as never)}
          />
        ) : null}
        {caps.canManageSubstitutes ? (
          <ListRow
            title={t("Substitutions")}
            subtitle="Cover absent faculty cleanly"
            leading={<UserCheck size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(leadership)/academics/substitutes" as never)}
          />
        ) : null}
        {caps.canViewExams ? (
          <ListRow
            title={t("Examinations")}
            subtitle="Exam schedules & marks preparation"
            leading={<Award size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(leadership)/examinations" as never)}
          />
        ) : null}
        {caps.canViewCalendar ? (
          <ListRow
            title={t("Academic Calendar")}
            subtitle="Holidays, events & deadlines"
            leading={<Calendar size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(leadership)/calendar" as never)}
          />
        ) : null}
      </SurfaceGroup>

      {caps.canViewTimetable ? (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            <FilterChip
              label={`${t("Today")} (${todayIso.slice(5)})`}
              selected={dateIso === todayIso}
              onPress={() => {
                setDateIso(todayIso);
                setClassFilter("ALL");
              }}
            />
            <FilterChip
              label={`${t("Tomorrow")} (${tomorrowIso.slice(5)})`}
              selected={dateIso === tomorrowIso}
              onPress={() => {
                setDateIso(tomorrowIso);
                setClassFilter("ALL");
              }}
            />
          </View>

          {classOptions.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
              {classOptions.map((c) => (
                <FilterChip
                  key={c}
                  label={c === "ALL" ? t("All") : c}
                  selected={classFilter === c}
                  onPress={() => setClassFilter(c)}
                />
              ))}
            </ScrollView>
          ) : null}

          {dailyQ.isLoading ? (
            <ListSkeleton rows={5} rowHeight={72} />
          ) : dailyQ.isError ? (
            <ApiQueryErrorState
              error={dailyQ.error}
              onRetry={() => void dailyQ.refetch()}
              onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No published timetable periods for this date"
              icon={<Clock size={26} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          ) : (
            <View style={{ gap: spacing.md }}>
              {buckets.current.length > 0 ? (
                <View style={{ gap: spacing.sm }}>
                  <SectionHeader title={`${t("Current Period")} (${buckets.current.length})`} />
                  {buckets.current.map((slot) => (
                    <TimetableCard
                      key={slot.id}
                      subjectName={`${slot.subject_name} • ${slot.class_name}${slot.section_name ? ` ${slot.section_name}` : ""}`}
                      startTime={slot.start_time}
                      endTime={slot.end_time}
                      teacherName={slot.activeOverride?.substitute_teacher_name ?? slot.teacher_name}
                      roomCode={slot.room_code ?? null}
                      isSubstitute={Boolean(slot.activeOverride)}
                    />
                  ))}
                </View>
              ) : null}

              {buckets.upcoming.length > 0 ? (
                <View style={{ gap: spacing.sm }}>
                  <SectionHeader title={`${t("Today's Schedule")} (${buckets.upcoming.length})`} />
                  {buckets.upcoming.slice(0, 15).map((slot) => (
                    <TimetableCard
                      key={slot.id}
                      subjectName={`${slot.subject_name} • ${slot.class_name}${slot.section_name ? ` ${slot.section_name}` : ""}`}
                      startTime={slot.start_time}
                      endTime={slot.end_time}
                      teacherName={slot.activeOverride?.substitute_teacher_name ?? slot.teacher_name}
                      roomCode={slot.room_code ?? null}
                      isSubstitute={Boolean(slot.activeOverride)}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          )}
        </View>
      ) : null}
    </AppScreen>
  );
}
