import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  Building2,
  CalendarCheck,
  Clock,
  GraduationCap,
  Layers,
  UserCheck,
  Users,
} from "lucide-react-native";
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
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  classifyDailySlots,
  formatAttendanceMetric,
  getVpLocalClockInTimezone,
  hasVpPermission,
  offsetDateIso,
  type DailyTimetableSlot,
} from "@/features/vice-principal/vp-api";
import { useVpLocale } from "@/features/vice-principal/vp-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface AttendanceSummaryRes {
  studentAttendance?: {
    totalRecords?: number;
    presentCount?: number;
    absentCount?: number;
    percentage?: { value?: number | null };
  };
  staffAttendance?: {
    totalRecords?: number;
    presentCount?: number;
    absentCount?: number;
  };
  pendingCorrections?: number;
  pendingLeaves?: number;
}

interface EmployeeRegisterRes {
  totalEmployees: number;
  rows: Array<{
    employeeId: string;
    displayName: string;
    isTeacher: boolean;
    status: string;
  }>;
}

export default function VicePrincipalOperationsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useVpLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();
  const canViewTeachers = hasVpPermission(bootstrap, "teachers.view", "employees.view");
  const canViewDepartments =
    hasVpPermission(bootstrap, "hr.view", "hr.departments.manage") || caps.canUseOperationsDesk;

  const schoolClock = getVpLocalClockInTimezone(bootstrap?.school.timezone ?? "Asia/Kolkata");
  const todayIso = schoolClock.dateIso;
  const tomorrowIso = offsetDateIso(todayIso, 1);

  const [tab, setTab] = useState<"TODAY" | "ATTENDANCE" | "COORDINATION">("TODAY");
  const [dayOffset, setDayOffset] = useState<0 | 1>(0);
  const dateIso = dayOffset === 0 ? todayIso : tomorrowIso;
  const [classFilter, setClassFilter] = useState("ALL");
  const [teacherFilter, setTeacherFilter] = useState("ALL");
  const [staffStatusFilter, setStaffStatusFilter] = useState<"ALL" | "PRESENT" | "UNAVAILABLE">("ALL");

  const dailyQ = useQuery({
    queryKey: ["vp-daily-timetable", schoolId, branchId, dateIso, epoch],
    enabled: caps.canViewTimetable && tab === "TODAY" && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ dateIso: string; slots: DailyTimetableSlot[] }>(
        buildQueryPath("/api/v1/school/timetables/daily", {
          date: dateIso,
          branchId: branchId === "ALL" ? undefined : branchId,
        }),
        { signal },
      ),
  });

  const attSummaryQ = useQuery({
    queryKey: ["vp-att-summary", schoolId, branchId, dateIso, epoch],
    enabled: caps.canViewAttendance && tab === "ATTENDANCE" && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<AttendanceSummaryRes>(
        buildQueryPath("/api/v1/school/attendance/dashboard", { date: dateIso }),
        { signal },
      ),
  });

  const staffRegQ = useQuery({
    queryKey: ["vp-staff-attendance", schoolId, branchId, dateIso, epoch],
    enabled: caps.canViewAttendance && tab === "ATTENDANCE" && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<EmployeeRegisterRes>(
        buildQueryPath("/api/v1/school/attendance/employees", { date: dateIso }),
        { signal },
      ),
  });

  const allDailySlots = useMemo(() => dailyQ.data?.slots ?? [], [dailyQ.data?.slots]);

  const classOptions = useMemo(() => {
    const names = new Set(allDailySlots.map((s) => s.class_name));
    return ["ALL", ...Array.from(names)];
  }, [allDailySlots]);

  const teacherOptions = useMemo(() => {
    const names = new Set(
      allDailySlots.map((s) => s.activeOverride?.substitute_teacher_name ?? s.teacher_name),
    );
    return ["ALL", ...Array.from(names).slice(0, 12)];
  }, [allDailySlots]);

  const filteredSlots = useMemo(() => {
    return allDailySlots.filter((s) => {
      if (classFilter !== "ALL" && s.class_name !== classFilter) return false;
      const effectiveTeacher = s.activeOverride?.substitute_teacher_name ?? s.teacher_name;
      if (teacherFilter !== "ALL" && effectiveTeacher !== teacherFilter && s.teacher_name !== teacherFilter) {
        return false;
      }
      return true;
    });
  }, [allDailySlots, classFilter, teacherFilter]);

  const activeSubstitutionsCount = useMemo(
    () => filteredSlots.filter((s) => Boolean(s.activeOverride)).length,
    [filteredSlots],
  );

  const filteredStaff = useMemo(() => {
    const teachersOnly = (staffRegQ.data?.rows ?? []).filter((r) => r.isTeacher);
    if (staffStatusFilter === "PRESENT") {
      return teachersOnly.filter((r) => r.status === "PRESENT" || r.status === "LATE");
    }
    if (staffStatusFilter === "UNAVAILABLE") {
      return teachersOnly.filter(
        (r) => r.status === "ABSENT" || r.status === "ON_LEAVE" || r.status === "LEAVE",
      );
    }
    return teachersOnly;
  }, [staffRegQ.data?.rows, staffStatusFilter]);

  const nowMinutes = schoolClock.minutesOfDay;
  const isToday = dateIso === todayIso;
  const buckets = isToday
    ? classifyDailySlots(filteredSlots, nowMinutes)
    : { current: [], upcoming: filteredSlots, completed: [] };

  if (!caps.canViewTimetable && !caps.canViewAttendance && !canViewTeachers && !caps.canViewStudents) {
    return (
      <AppScreen header={<AppHeader title={t("Operations")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={dailyQ.isRefetching || attSummaryQ.isRefetching || staffRegQ.isRefetching}
      onRefresh={() => {
        if (tab === "TODAY" && caps.canViewTimetable) void dailyQ.refetch();
        if (tab === "ATTENDANCE" && caps.canViewAttendance) {
          void attSummaryQ.refetch();
          void staffRegQ.refetch();
        }
      }}
      header={<AppHeader title={t("Daily Operations")} subtitle={dateIso} />}
    >
      <LeadershipContextBar />

      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "TODAY", label: t("Today") },
          { value: "ATTENDANCE", label: t("Attendance") },
          { value: "COORDINATION", label: t("Coordination") },
        ]}
      />

      {tab === "TODAY" || tab === "ATTENDANCE" ? (
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          <FilterChip
            label={`${t("Today")} (${todayIso.slice(5)})`}
            selected={dateIso === todayIso}
            onPress={() => {
              setDayOffset(0);
              setClassFilter("ALL");
              setTeacherFilter("ALL");
            }}
          />
          <FilterChip
            label={`${t("Tomorrow")} (${tomorrowIso.slice(5)})`}
            selected={dateIso === tomorrowIso}
            onPress={() => {
              setDayOffset(1);
              setClassFilter("ALL");
              setTeacherFilter("ALL");
            }}
          />
        </View>
      ) : null}

      {tab === "TODAY" ? (
        !caps.canViewTimetable ? (
          <PermissionDeniedState message={t("You don't have access.")} />
        ) : (
          <View style={{ gap: spacing.md }}>
            {classOptions.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: spacing.xs }}
              >
                {classOptions.map((c) => (
                  <FilterChip
                    key={c}
                    label={c === "ALL" ? `${t("All")} ${t("Classes & Sections")}` : c}
                    selected={classFilter === c}
                    onPress={() => setClassFilter(c)}
                  />
                ))}
              </ScrollView>
            ) : null}

            {teacherOptions.length > 2 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: spacing.xs }}
              >
                {teacherOptions.map((tn) => (
                  <FilterChip
                    key={tn}
                    label={tn === "ALL" ? `${t("All")} ${t("Teachers")}` : tn}
                    selected={teacherFilter === tn}
                    onPress={() => setTeacherFilter(tn)}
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
            ) : filteredSlots.length === 0 ? (
              <EmptyState title="No scheduled periods matching filters" />
            ) : (
              <View style={{ gap: spacing.md }}>
                {activeSubstitutionsCount > 0 ? (
                  <SurfaceGroup>
                    <ListRow
                      title={`${activeSubstitutionsCount} ${t("Active Substitutions")}`}
                      subtitle="Temporary substitute coverage active today"
                      trailing={<StatusIndicator label={t("Covered")} tone="warning" showIcon={false} />}
                      showChevron={caps.canManageSubstitutes}
                      showDivider={false}
                      onPress={
                        caps.canManageSubstitutes
                          ? () => router.push("/(vice-principal)/substitutions" as never)
                          : undefined
                      }
                    />
                  </SurfaceGroup>
                ) : null}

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
                    <SectionHeader
                      title={`${isToday ? "Upcoming" : t("Today's Timetable")} (${buckets.upcoming.length})`}
                      actionLabel={caps.canManageSubstitutes ? t("Substitutions") : undefined}
                      onActionPress={
                        caps.canManageSubstitutes
                          ? () => router.push("/(vice-principal)/substitutions" as never)
                          : undefined
                      }
                    />
                    {buckets.upcoming.slice(0, 14).map((slot) => (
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

                {buckets.completed.length > 0 ? (
                  <View style={{ gap: spacing.sm }}>
                    <SectionHeader title={`Completed (${buckets.completed.length})`} />
                    <SurfaceGroup>
                      {buckets.completed.slice(0, 8).map((slot, idx, arr) => (
                        <ListRow
                          key={slot.id}
                          title={`${slot.start_time}–${slot.end_time} • ${slot.class_name}${slot.section_name ? ` ${slot.section_name}` : ""}`}
                          subtitle={`${slot.subject_name} • ${slot.activeOverride?.substitute_teacher_name ?? slot.teacher_name}`}
                          trailing={
                            slot.activeOverride ? (
                              <StatusIndicator label={t("Covered")} tone="warning" showIcon={false} />
                            ) : undefined
                          }
                          showDivider={idx < arr.length - 1}
                        />
                      ))}
                    </SurfaceGroup>
                  </View>
                ) : null}
              </View>
            )}
          </View>
        )
      ) : tab === "ATTENDANCE" ? (
        !caps.canViewAttendance ? (
          <PermissionDeniedState message={t("You don't have access.")} />
        ) : attSummaryQ.isLoading || staffRegQ.isLoading ? (
          <ListSkeleton rows={5} rowHeight={60} />
        ) : attSummaryQ.isError ? (
          <ApiQueryErrorState
            error={attSummaryQ.error}
            onRetry={() => void attSummaryQ.refetch()}
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <MetricTile
                  label={t("Students")}
                  value={formatAttendanceMetric(attSummaryQ.data?.studentAttendance)}
                  hint={`${attSummaryQ.data?.studentAttendance?.presentCount ?? 0} present`}
                  tone="success"
                />
              </View>
              <View style={{ flex: 1 }}>
                <MetricTile
                  label={t("Teachers")}
                  value={`${attSummaryQ.data?.staffAttendance?.presentCount ?? 0}/${attSummaryQ.data?.staffAttendance?.totalRecords ?? 0}`}
                  hint={`${attSummaryQ.data?.pendingCorrections ?? 0} correction(s)`}
                />
              </View>
            </View>

            <SurfaceGroup>
              <ListRow
                title="Open Class & Staff Registers"
                subtitle="Full attendance view by class and section"
                leading={<CalendarCheck size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(leadership)/attendance" as never)}
              />
            </SurfaceGroup>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
              {[
                { key: "ALL" as const, label: t("All") },
                { key: "PRESENT" as const, label: t("Present Teachers") },
                { key: "UNAVAILABLE" as const, label: t("Absent teachers") },
              ].map((chip) => (
                <FilterChip
                  key={chip.key}
                  label={chip.label}
                  selected={staffStatusFilter === chip.key}
                  onPress={() => setStaffStatusFilter(chip.key)}
                />
              ))}
            </ScrollView>

            {staffRegQ.isError ? (
              <ApiQueryErrorState
                error={staffRegQ.error}
                onRetry={() => void staffRegQ.refetch()}
              />
            ) : filteredStaff.length === 0 ? (
              <EmptyState title="No matching teacher attendance records" />
            ) : (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title="Teacher Availability" />
                <SurfaceGroup>
                  {filteredStaff.slice(0, 25).map((row, idx, arr) => (
                    <ListRow
                      key={row.employeeId}
                      title={row.displayName}
                      trailing={
                        <StatusIndicator
                          label={row.status}
                          tone={
                            row.status === "PRESENT" || row.status === "LATE"
                              ? "success"
                              : row.status === "ABSENT" || row.status === "ON_LEAVE"
                                ? "warning"
                                : "neutral"
                          }
                        />
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              </View>
            )}
          </View>
        )
      ) : (
        <View style={{ gap: spacing.md }}>
          <SurfaceGroup>
            {caps.canManageSubstitutes ? (
              <ListRow
                title={t("Substitutions")}
                subtitle="Cover absent teachers across periods"
                leading={<UserCheck size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(vice-principal)/substitutions" as never)}
              />
            ) : null}
            {canViewTeachers ? (
              <ListRow
                title={t("Teacher Coordination")}
                subtitle="Faculty directory, availability & workload"
                leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(vice-principal)/teachers" as never)}
              />
            ) : null}
            {caps.canViewStudents ? (
              <ListRow
                title={t("Student Monitoring")}
                subtitle="Student search, class filters & progress"
                leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(vice-principal)/students" as never)}
              />
            ) : null}
            {caps.canViewTimetable ? (
              <ListRow
                title={t("Timetable")}
                subtitle="Published daily class schedules"
                leading={<Clock size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/academics/timetable" as never)}
              />
            ) : null}
            {caps.canViewExams ? (
              <ListRow
                title={t("Exam Coordination")}
                subtitle="Upcoming exams & invigilation duties"
                leading={<Award size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(vice-principal)/exams" as never)}
              />
            ) : null}
            {canViewDepartments ? (
              <ListRow
                title={t("Department Coordination")}
                subtitle="Operational department overview"
                leading={<Building2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={caps.canUseOperationsDesk}
                onPress={() => router.push("/(vice-principal)/departments" as never)}
              />
            ) : null}
            {caps.canUseOperationsDesk ? (
              <ListRow
                title={t("Campus Operations")}
                subtitle="Authorized reception, transport, hostel & library desks"
                leading={<Layers size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(leadership)/operations" as never)}
              />
            ) : null}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
