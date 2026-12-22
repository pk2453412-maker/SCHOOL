import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ListRow,
  PermissionDeniedState,
  PersonRow,
  SearchInput,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  hasVpPermission,
  type DailyTimetableSlot,
  type TeacherDirectoryRow,
} from "@/features/vice-principal/vp-api";
import { useVpLocale } from "@/features/vice-principal/vp-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface WorkloadRow {
  employeeId: string;
  displayName: string;
  scheduledWeeklyPeriods: number;
  preferredMaxWeeklyPeriods: number;
  exceedsPreferredLimit: boolean;
  exceedsContractualLimit: boolean;
  exceedsDailyLimit: boolean;
}

interface StaffAttRow {
  employeeId: string;
  status: string;
}

const PAGE_SIZE = 20;

export default function VicePrincipalTeachersScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useVpLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const sessionId = bootstrap?.academicSession.currentSession?.id ?? "NONE";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();
  const canViewTeachers = hasVpPermission(bootstrap, "teachers.view", "employees.view");

  const todayIso = new Date().toISOString().slice(0, 10);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [page, setPage] = useState(0);
  const [selectedTeacher, setSelectedTeacher] = useState<TeacherDirectoryRow | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Uses /api/v1/school/teachers which enforces `teachers.view` (no salary/HR secret exposure)
  const teachersQ = useQuery({
    queryKey: ["vp-teachers", schoolId, branchId, debouncedSearch, page, epoch],
    enabled: canViewTeachers && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: TeacherDirectoryRow[]; employees?: TeacherDirectoryRow[]; total?: number }>(
        buildQueryPath("/api/v1/school/teachers", {
          search: debouncedSearch || undefined,
          page,
          pageSize: PAGE_SIZE,
        }),
        { signal },
      ),
  });

  const workloadQ = useQuery({
    queryKey: ["vp-workload", schoolId, branchId, sessionId, epoch],
    enabled: canViewTeachers && caps.canViewAcademics && Boolean(selectedTeacher),
    queryFn: ({ signal }) =>
      mobileApi.get<WorkloadRow[] | { teachers?: WorkloadRow[] }>(
        "/api/v1/school/academics/workload",
        { signal },
      ),
  });

  const dailyQ = useQuery({
    queryKey: ["vp-daily-timetable", schoolId, branchId, todayIso, epoch],
    enabled: canViewTeachers && caps.canViewTimetable && Boolean(selectedTeacher),
    queryFn: ({ signal }) =>
      mobileApi.get<{ slots?: DailyTimetableSlot[] }>(
        buildQueryPath("/api/v1/school/timetables/daily", { date: todayIso }),
        { signal },
      ),
  });

  const attQ = useQuery({
    queryKey: ["vp-staff-attendance", schoolId, branchId, todayIso, epoch],
    enabled: canViewTeachers && caps.canViewAttendance && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ rows?: StaffAttRow[] }>(
        buildQueryPath("/api/v1/school/attendance/employees", { date: todayIso }),
        { signal },
      ),
  });

  const rows = useMemo(
    () => teachersQ.data?.items ?? teachersQ.data?.employees ?? [],
    [teachersQ.data?.items, teachersQ.data?.employees],
  );
  const deptOptions = useMemo(() => {
    const names = new Set<string>();
    for (const r of rows) {
      if (r.department_name) names.add(r.department_name);
    }
    return ["ALL", ...Array.from(names)];
  }, [rows]);

  const filtered = useMemo(() => {
    if (deptFilter === "ALL") return rows;
    return rows.filter((r) => r.department_name === deptFilter);
  }, [rows, deptFilter]);

  const attMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of attQ.data?.rows ?? []) {
      m.set(a.employeeId, a.status);
    }
    return m;
  }, [attQ.data]);

  const workloads = Array.isArray(workloadQ.data) ? workloadQ.data : workloadQ.data?.teachers ?? [];
  const selectedName =
    selectedTeacher?.display_name ?? selectedTeacher?.displayName ?? selectedTeacher?.fullName ?? "";
  const selectedWorkload = selectedTeacher
    ? workloads.find((w) => w.employeeId === selectedTeacher.id)
    : undefined;
  const selectedSlots = selectedName
    ? (dailyQ.data?.slots ?? []).filter((s) => s.teacher_name === selectedName)
    : [];

  if (!canViewTeachers) {
    return (
      <AppScreen header={<AppHeader title={t("Teacher Coordination")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const total = teachersQ.data?.total ?? rows.length;

  return (
    <AppScreen
      refreshing={teachersQ.isRefetching}
      onRefresh={() => void teachersQ.refetch()}
      header={
        <AppHeader
          title={t("Teacher Coordination")}
          subtitle={bootstrap?.branch.currentBranch?.name ?? bootstrap?.school.name}
          showBack
        />
      }
    >
      <SearchInput
        value={searchInput}
        onChangeText={setSearchInput}
        placeholder="Search teacher name or code"
      />

      {deptOptions.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {deptOptions.map((dept) => (
            <FilterChip
              key={dept}
              label={dept === "ALL" ? t("All") : dept}
              selected={deptFilter === dept}
              onPress={() => setDeptFilter(dept)}
            />
          ))}
        </ScrollView>
      ) : null}

      {teachersQ.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : teachersQ.isError ? (
        <ApiQueryErrorState error={teachersQ.error} onRetry={() => void teachersQ.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No teachers found" />
      ) : (
        <SurfaceGroup>
          {filtered.map((teacher, idx) => {
            const name = teacher.display_name ?? teacher.displayName ?? teacher.fullName ?? "Teacher";
            const attStatus = attMap.get(teacher.id);
            const displayStatus = attStatus ?? teacher.status ?? "ACTIVE";
            return (
              <PersonRow
                key={teacher.id}
                name={name}
                meta={[
                  teacher.employee_code ?? teacher.employeeCode,
                  teacher.department_name ?? teacher.designation_name ?? "Faculty",
                ]
                  .filter(Boolean)
                  .join(" • ")}
                statusLabel={displayStatus}
                statusTone={
                  displayStatus === "PRESENT" || displayStatus === "ACTIVE"
                    ? "success"
                    : displayStatus === "ABSENT" || displayStatus === "ON_LEAVE"
                      ? "warning"
                      : "neutral"
                }
                showDivider={idx < filtered.length - 1}
                onPress={() => setSelectedTeacher(teacher)}
              />
            );
          })}
        </SurfaceGroup>
      )}

      {page > 0 || (page + 1) * PAGE_SIZE < total ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <AppButton
              label={t("Previous")}
              variant="outline"
              compact
              disabled={page === 0}
              onPress={() => setPage((p) => Math.max(0, p - 1))}
            />
          </View>
          <AppText variant="micro" tone="secondary" tabular>
            {t("Page")} {page + 1}
          </AppText>
          <View style={{ flex: 1 }}>
            <AppButton
              label={t("Next")}
              variant="outline"
              compact
              disabled={(page + 1) * PAGE_SIZE >= total}
              onPress={() => setPage((p) => p + 1)}
            />
          </View>
        </View>
      ) : null}

      <BottomSheet
        visible={Boolean(selectedTeacher)}
        title={t("Teacher Profile")}
        onClose={() => setSelectedTeacher(null)}
      >
        {selectedTeacher ? (
          <View style={{ gap: spacing.md }}>
            <View style={{ gap: 4 }}>
              <AppText variant="sectionTitle">{selectedName}</AppText>
              <AppText variant="meta" tone="secondary">
                {[
                  selectedTeacher.employee_code ?? selectedTeacher.employeeCode,
                  selectedTeacher.department_name,
                  selectedTeacher.designation_name,
                ]
                  .filter(Boolean)
                  .join(" • ") || "Faculty"}
              </AppText>
            </View>

            <SurfaceGroup>
              <ListRow
                title="Today's Availability"
                trailing={
                  <StatusIndicator
                    label={attMap.get(selectedTeacher.id) ?? selectedTeacher.status ?? "ACTIVE"}
                    tone={attMap.get(selectedTeacher.id) === "ABSENT" ? "warning" : "success"}
                  />
                }
              />
              {selectedWorkload ? (
                <ListRow
                  title="Weekly Load"
                  subtitle={`${selectedWorkload.scheduledWeeklyPeriods}/${selectedWorkload.preferredMaxWeeklyPeriods} periods`}
                  trailing={
                    <StatusIndicator
                      label={
                        selectedWorkload.exceedsPreferredLimit ||
                        selectedWorkload.exceedsContractualLimit ||
                        selectedWorkload.exceedsDailyLimit
                          ? "HIGH LOAD"
                          : "BALANCED"
                      }
                      tone={selectedWorkload.exceedsPreferredLimit ? "warning" : "success"}
                    />
                  }
                  showDivider={false}
                />
              ) : null}
            </SurfaceGroup>

            {caps.canViewTimetable ? (
              <View style={{ gap: spacing.xs }}>
                <SectionHeader title={t("Today's Timetable")} />
                {selectedSlots.length === 0 ? (
                  <EmptyState title="No scheduled periods today" />
                ) : (
                  <SurfaceGroup>
                    {selectedSlots.map((s, idx, arr) => (
                      <ListRow
                        key={s.id}
                        title={`${s.start_time}–${s.end_time} • ${s.class_name}${s.section_name ? ` ${s.section_name}` : ""}`}
                        subtitle={s.subject_name}
                        trailing={
                          s.activeOverride ? (
                            <StatusIndicator label={t("Covered")} tone="warning" showIcon={false} />
                          ) : undefined
                        }
                        showDivider={idx < arr.length - 1}
                      />
                    ))}
                  </SurfaceGroup>
                )}
              </View>
            ) : null}

            {caps.canViewEmployees ? (
              <AppButton
                label="Open Full HR Record"
                variant="outline"
                onPress={() => {
                  const id = selectedTeacher.id;
                  setSelectedTeacher(null);
                  router.push({ pathname: "/(leadership)/employees/[id]", params: { id } } as never);
                }}
              />
            ) : null}
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
