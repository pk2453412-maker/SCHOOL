import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, SlidersHorizontal } from "lucide-react-native";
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
  ICON_STROKE_WIDTH,
  IconButton,
  PermissionDeniedState,
  PersonRow,
  SearchEmptyState,
  SearchInput,
  SectionHeader,
  SegmentedControl,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface StudentDirectoryRow {
  id: string;
  admissionNumber?: string;
  firstName?: string;
  middleName?: string | null;
  lastName?: string;
  preferredName?: string | null;
  displayName?: string;
  fullName?: string;
  currentClassName?: string | null;
  currentSectionName?: string | null;
  className?: string | null;
  lifecycleStatus?: string;
  status?: string;
}

interface EmployeeDirectoryRow {
  id: string;
  employee_code?: string;
  employeeCode?: string;
  display_name?: string;
  fullName?: string;
  category_key?: string;
  designation_name?: string | null;
  designationName?: string | null;
  is_teacher?: boolean;
  status?: string;
}

interface GuardianDirectoryRow {
  id: string;
  fullName?: string;
  displayName?: string;
  primaryPhone?: string | null;
  email?: string | null;
  linkedStudentCount?: number;
}

const PAGE_SIZE = 20;

export default function AdminPeopleScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const canAddEmployee =
    perms.has("hr.view") || perms.has("hr.onboarding.manage") || perms.has("employees.create") || perms.has("employees.manage");
  const caps = useMobileCapabilities();

  const initialTab = caps.canViewStudents
    ? "STUDENTS"
    : caps.canViewEmployees
      ? "EMPLOYEES"
      : "GUARDIANS";
  const [selectedTab, setTab] = useState<"STUDENTS" | "EMPLOYEES" | "GUARDIANS">(initialTab);
  const tab: "STUDENTS" | "EMPLOYEES" | "GUARDIANS" =
    selectedTab === "STUDENTS" && !caps.canViewStudents
      ? caps.canViewEmployees
        ? "EMPLOYEES"
        : "GUARDIANS"
      : selectedTab === "EMPLOYEES" && !caps.canViewEmployees
        ? caps.canViewStudents
          ? "STUDENTS"
          : "GUARDIANS"
        : selectedTab === "GUARDIANS" && !caps.canViewGuardians
          ? caps.canViewStudents
            ? "STUDENTS"
            : "EMPLOYEES"
          : selectedTab;
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "ARCHIVED">("ALL");
  const [teachersOnly, setTeachersOnly] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const studentsQ = useQuery({
    queryKey: ["admin-students-directory", schoolId, branchId, debouncedSearch, statusFilter, page, epoch],
    queryFn: () =>
      mobileApi.get<{
        items?: StudentDirectoryRow[];
        students?: StudentDirectoryRow[];
        totalCount?: number;
        total?: number;
      }>(
        buildQueryPath("/api/v1/school/students", {
          search: debouncedSearch || undefined,
          status: statusFilter === "ALL" ? undefined : statusFilter,
          page: page + 1,
          pageSize: PAGE_SIZE,
        }),
      ),
    enabled: caps.canViewStudents && tab === "STUDENTS",
  });

  const employeesQ = useQuery({
    queryKey: ["admin-employees-directory", schoolId, branchId, debouncedSearch, statusFilter, teachersOnly, page, epoch],
    queryFn: () =>
      mobileApi.get<{
        items?: EmployeeDirectoryRow[];
        employees?: EmployeeDirectoryRow[];
        total?: number;
        totalCount?: number;
      }>(
        buildQueryPath("/api/v1/school/employees", {
          search: debouncedSearch || undefined,
          status: statusFilter === "ALL" ? undefined : statusFilter,
          isTeacher: teachersOnly ? "true" : undefined,
          page: page + 1,
          pageSize: PAGE_SIZE,
        }),
      ),
    enabled: caps.canViewEmployees && tab === "EMPLOYEES",
  });

  const guardiansQ = useQuery({
    queryKey: ["admin-guardians-directory", schoolId, branchId, debouncedSearch, page, epoch],
    queryFn: () =>
      mobileApi.get<{ items?: GuardianDirectoryRow[]; guardians?: GuardianDirectoryRow[]; totalCount?: number }>(
        buildQueryPath("/api/v1/school/guardians", {
          search: debouncedSearch || undefined,
          page,
          pageSize: PAGE_SIZE,
        }),
      ),
    enabled: caps.canViewGuardians && tab === "GUARDIANS",
  });

  const segmentOptions = useMemo(() => {
    const opts: Array<{ value: "STUDENTS" | "EMPLOYEES" | "GUARDIANS"; label: string }> = [];
    if (caps.canViewStudents) opts.push({ value: "STUDENTS", label: t("Students") });
    if (caps.canViewEmployees) opts.push({ value: "EMPLOYEES", label: t("Employees") });
    if (caps.canViewGuardians) opts.push({ value: "GUARDIANS", label: t("Guardians") });
    return opts;
  }, [caps.canViewStudents, caps.canViewEmployees, caps.canViewGuardians, t]);

  if (!caps.canViewPeople) {
    return (
      <AppScreen header={<AppHeader title={t("People")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const students = studentsQ.data?.items ?? studentsQ.data?.students ?? [];
  const studentTotal = studentsQ.data?.totalCount ?? studentsQ.data?.total ?? students.length;
  const employees = employeesQ.data?.items ?? employeesQ.data?.employees ?? [];
  const employeeTotal = employeesQ.data?.total ?? employeesQ.data?.totalCount ?? employees.length;
  const guardians = guardiansQ.data?.items ?? guardiansQ.data?.guardians ?? [];
  const guardianTotal = guardiansQ.data?.totalCount ?? guardians.length;

  const activeQuery =
    tab === "STUDENTS" ? studentsQ : tab === "EMPLOYEES" ? employeesQ : guardiansQ;
  const totalRecords =
    tab === "STUDENTS" ? studentTotal : tab === "EMPLOYEES" ? employeeTotal : guardianTotal;
  const hasPrev = page > 0;
  const hasNext = (page + 1) * PAGE_SIZE < totalRecords;

  const getStudentName = (s: StudentDirectoryRow) =>
    s.displayName ??
    s.fullName ??
    ([s.preferredName || s.firstName, s.middleName, s.lastName].filter(Boolean).join(" ") || "Student");

  const getEmployeeName = (e: EmployeeDirectoryRow) => e.display_name ?? e.fullName ?? "Employee";

  return (
    <AppScreen
      refreshing={activeQuery.isRefetching}
      onRefresh={() => void activeQuery.refetch()}
      header={
        <AppHeader
          title={t("People")}
          subtitle={`${totalRecords} ${
            tab === "STUDENTS"
              ? t("Students")
              : tab === "EMPLOYEES"
                ? t("Employees")
                : t("Guardians")
          }`}
          rightAction={
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
              <IconButton
                accessibilityLabel="Filter"
                onPress={() => setFilterSheetOpen(true)}
                icon={<SlidersHorizontal size={18} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
              />
              {caps.canCreateStudents && tab === "STUDENTS" ? (
                <IconButton
                  accessibilityLabel={t("Add Student")}
                  onPress={() => router.push("/(leadership)/students/create" as never)}
                  icon={<Plus size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                />
              ) : null}
            </View>
          }
        />
      }
    >
      {segmentOptions.length > 1 ? (
        <SegmentedControl
          value={tab}
          onChange={(next) => {
            setTab(next);
            setPage(0);
          }}
          options={segmentOptions}
        />
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {caps.canCreateStudents ? (
          <FilterChip label={`+ ${t("Add Student")}`} selected={false} onPress={() => router.push("/(leadership)/students/create" as never)} />
        ) : null}
        {caps.canViewAdmissions ? (
          <FilterChip label={t("Admissions")} selected={false} onPress={() => router.push("/(leadership)/admissions" as never)} />
        ) : null}
        {caps.canViewAdmissions ? (
          <FilterChip label={t("Admission Enquiries")} selected={false} onPress={() => router.push("/(leadership)/admissions/enquiries" as never)} />
        ) : null}
        {canAddEmployee ? (
          <FilterChip label={`+ ${t("Add Employee")}`} selected={false} onPress={() => router.push("/(hr)/add-employee" as never)} />
        ) : null}
        {caps.canViewStudents ? (
          <FilterChip label={t("Student Promotions")} selected={false} onPress={() => router.push("/(leadership)/students/promotions" as never)} />
        ) : null}
        {caps.canGenerateDocuments ? (
          <FilterChip label={t("Generate ID Card")} selected={false} onPress={() => router.push("/(leadership)/documents" as never)} />
        ) : null}
      </ScrollView>

      <SearchInput
        value={searchInput}
        onChangeText={setSearchInput}
        placeholder={
          tab === "STUDENTS"
            ? "Search name or admission #"
            : tab === "EMPLOYEES"
              ? "Search name or staff code"
              : "Search guardian name or phone"
        }
      />

      {tab === "EMPLOYEES" ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          <FilterChip
            label="All Staff"
            selected={!teachersOnly}
            onPress={() => {
              setTeachersOnly(false);
              setPage(0);
            }}
          />
          <FilterChip
            label="Teachers Only"
            selected={teachersOnly}
            onPress={() => {
              setTeachersOnly(true);
              setPage(0);
            }}
          />
        </ScrollView>
      ) : null}

      {activeQuery.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : activeQuery.isError ? (
        <ApiQueryErrorState
          error={activeQuery.error}
          onRetry={() => void activeQuery.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : tab === "STUDENTS" ? (
        students.length === 0 ? (
          debouncedSearch ? (
            <SearchEmptyState query={debouncedSearch} entityLabel="Students" onClear={() => setSearchInput("")} />
          ) : (
            <EmptyState title={t("No students found.")} />
          )
        ) : (
          <SurfaceGroup>
            {students.map((item, idx) => {
              const name = getStudentName(item);
              const classLabel = [item.currentClassName ?? item.className, item.currentSectionName]
                .filter(Boolean)
                .join(" - ");
              const status = item.lifecycleStatus ?? item.status ?? "ACTIVE";
              return (
                <PersonRow
                  key={item.id}
                  name={name}
                  meta={[item.admissionNumber, classLabel].filter(Boolean).join(" • ")}
                  statusLabel={status}
                  statusTone={status === "ACTIVE" ? "success" : "neutral"}
                  showDivider={idx < students.length - 1}
                  onPress={() =>
                    router.push({ pathname: "/(leadership)/students/[id]", params: { id: item.id } } as never)
                  }
                />
              );
            })}
          </SurfaceGroup>
        )
      ) : tab === "EMPLOYEES" ? (
        employees.length === 0 ? (
          debouncedSearch ? (
            <SearchEmptyState query={debouncedSearch} entityLabel="Employees" onClear={() => setSearchInput("")} />
          ) : (
            <EmptyState title={t("No employees found.")} />
          )
        ) : (
          <SurfaceGroup>
            {employees.map((item, idx) => {
              const name = getEmployeeName(item);
              const code = item.employee_code ?? item.employeeCode;
              const role =
                item.designation_name ??
                item.designationName ??
                (item.is_teacher ? "Teacher" : item.category_key);
              const status = item.status ?? "ACTIVE";
              return (
                <PersonRow
                  key={item.id}
                  name={name}
                  meta={[code, role].filter(Boolean).join(" • ")}
                  statusLabel={status}
                  statusTone={status === "ACTIVE" ? "success" : "neutral"}
                  showDivider={idx < employees.length - 1}
                  onPress={() =>
                    router.push({ pathname: "/(leadership)/employees/[id]", params: { id: item.id } } as never)
                  }
                />
              );
            })}
          </SurfaceGroup>
        )
      ) : guardians.length === 0 ? (
        debouncedSearch ? (
          <SearchEmptyState query={debouncedSearch} entityLabel="Guardians" onClear={() => setSearchInput("")} />
        ) : (
          <EmptyState title="No guardians found" />
        )
      ) : (
        <SurfaceGroup>
          {guardians.map((g, idx) => (
            <PersonRow
              key={g.id}
              name={g.fullName ?? g.displayName ?? "Guardian"}
              meta={[g.primaryPhone, g.email].filter(Boolean).join(" • ") || "Parent / Guardian"}
              statusLabel={
                typeof g.linkedStudentCount === "number" ? `${g.linkedStudentCount} linked` : "ACTIVE"
              }
              statusTone="neutral"
              showDivider={idx < guardians.length - 1}
              onPress={() => router.push("/(leadership)/guardians" as never)}
            />
          ))}
        </SurfaceGroup>
      )}

      {hasPrev || hasNext ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <AppButton
              label={t("Previous")}
              variant="outline"
              compact
              disabled={!hasPrev}
              onPress={() => setPage((p) => Math.max(0, p - 1))}
            />
          </View>
          <AppText variant="micro" tone="secondary" tabular>
            Page {page + 1}
          </AppText>
          <View style={{ flex: 1 }}>
            <AppButton
              label={t("Next")}
              variant="outline"
              compact
              disabled={!hasNext}
              onPress={() => setPage((p) => p + 1)}
            />
          </View>
        </View>
      ) : null}

      <BottomSheet
        visible={filterSheetOpen}
        title="Directory Filters"
        onClose={() => setFilterSheetOpen(false)}
      >
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Record Status" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {(["ALL", "ACTIVE", "ARCHIVED"] as const).map((st) => (
              <FilterChip
                key={st}
                label={st === "ALL" ? t("All") : st}
                selected={statusFilter === st}
                onPress={() => {
                  setStatusFilter(st);
                  setPage(0);
                  setFilterSheetOpen(false);
                }}
              />
            ))}
          </View>
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
