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
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  PersonRow,
  SearchEmptyState,
  SearchInput,
  SegmentedControl,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useBranchScope } from "@/features/branch/branch-api";
import { useBranchLocale } from "@/features/branch/branch-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

interface StudentRow {
  id: string;
  admissionNumber?: string;
  displayName?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  currentClassName?: string | null;
  currentSectionName?: string | null;
  status?: string;
  lifecycleStatus?: string;
}

interface EmployeeRow {
  id: string;
  employee_code?: string;
  employeeCode?: string;
  display_name?: string;
  fullName?: string;
  designation_name?: string | null;
  is_teacher?: boolean;
  status?: string;
}

interface GuardianRow {
  id: string;
  fullName?: string;
  displayName?: string;
  primaryPhone?: string | null;
  email?: string | null;
  linkedStudentCount?: number;
}

const PAGE_SIZE = 20;

export default function BranchPeopleScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useBranchLocale();
  const { schoolId, branchId, branchName, epoch, hasActiveBranch } = useBranchScope();
  const caps = useMobileCapabilities();

  const initialTab = caps.canViewStudents ? "STUDENTS" : caps.canViewEmployees ? "EMPLOYEES" : "GUARDIANS";
  const [selectedTab, setSelectedTab] = useState<"STUDENTS" | "EMPLOYEES" | "GUARDIANS">(initialTab);
  const tab: "STUDENTS" | "EMPLOYEES" | "GUARDIANS" =
    selectedTab === "STUDENTS" && !caps.canViewStudents
      ? caps.canViewEmployees ? "EMPLOYEES" : "GUARDIANS"
      : selectedTab === "EMPLOYEES" && !caps.canViewEmployees
        ? caps.canViewStudents ? "STUDENTS" : "GUARDIANS"
        : selectedTab;

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [teachersOnly, setTeachersOnly] = useState(false);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const studentsQ = useQuery({
    queryKey: ["branch-students", schoolId, branchId, debouncedSearch, page, epoch],
    enabled: hasActiveBranch && caps.canViewStudents && tab === "STUDENTS",
    queryFn: () =>
      mobileApi.get<{ items?: StudentRow[]; students?: StudentRow[]; totalCount?: number }>(
        buildQueryPath("/api/v1/school/students", {
          branchId,
          search: debouncedSearch || undefined,
          page: page + 1,
          pageSize: PAGE_SIZE,
        }),
      ),
  });

  const employeesQ = useQuery({
    queryKey: ["branch-employees", schoolId, branchId, debouncedSearch, teachersOnly, page, epoch],
    enabled: hasActiveBranch && caps.canViewEmployees && tab === "EMPLOYEES",
    queryFn: () =>
      mobileApi.get<{ items?: EmployeeRow[]; employees?: EmployeeRow[]; total?: number }>(
        buildQueryPath("/api/v1/school/employees", {
          branchId,
          search: debouncedSearch || undefined,
          isTeacher: teachersOnly ? "true" : undefined,
          page: page + 1,
          pageSize: PAGE_SIZE,
        }),
      ),
  });

  const guardiansQ = useQuery({
    queryKey: ["branch-guardians", schoolId, branchId, debouncedSearch, page, epoch],
    enabled: hasActiveBranch && caps.canViewGuardians && tab === "GUARDIANS",
    queryFn: () =>
      mobileApi.get<{ items?: GuardianRow[]; guardians?: GuardianRow[]; totalCount?: number }>(
        buildQueryPath("/api/v1/school/guardians", {
          search: debouncedSearch || undefined,
          page,
          pageSize: PAGE_SIZE,
        }),
      ),
  });

  const segmentOptions = useMemo(() => {
    const out: Array<{ value: "STUDENTS" | "EMPLOYEES" | "GUARDIANS"; label: string }> = [];
    if (caps.canViewStudents) out.push({ value: "STUDENTS", label: t("Students") });
    if (caps.canViewEmployees) out.push({ value: "EMPLOYEES", label: t("Employees") });
    if (caps.canViewGuardians) out.push({ value: "GUARDIANS", label: t("Guardians") });
    return out;
  }, [caps.canViewStudents, caps.canViewEmployees, caps.canViewGuardians, t]);

  if (!hasActiveBranch) {
    return (
      <AppScreen header={<AppHeader title={t("People")} />}>
        <EmptyState title={t("No active branch assigned")} />
      </AppScreen>
    );
  }

  const students = studentsQ.data?.items ?? studentsQ.data?.students ?? [];
  const employees = employeesQ.data?.items ?? employeesQ.data?.employees ?? [];
  const guardians = guardiansQ.data?.items ?? guardiansQ.data?.guardians ?? [];
  const activeQ = tab === "STUDENTS" ? studentsQ : tab === "EMPLOYEES" ? employeesQ : guardiansQ;
  const total =
    tab === "STUDENTS"
      ? studentsQ.data?.totalCount ?? students.length
      : tab === "EMPLOYEES"
        ? employeesQ.data?.total ?? employees.length
        : guardiansQ.data?.totalCount ?? guardians.length;

  return (
    <AppScreen
      refreshing={activeQ.isRefetching}
      onRefresh={() => void activeQ.refetch()}
      header={<AppHeader title={t("People")} subtitle={branchName} />}
    >
      {segmentOptions.length > 1 ? (
        <SegmentedControl
          value={tab}
          onChange={(next) => {
            setSelectedTab(next);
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
        {caps.canGenerateDocuments ? (
          <FilterChip label={t("ID Cards & Certificates")} selected={false} onPress={() => router.push("/(leadership)/documents" as never)} />
        ) : null}
      </ScrollView>

      <SearchInput
        value={searchInput}
        onChangeText={setSearchInput}
        placeholder={tab === "STUDENTS" ? "Search name or admission #" : tab === "EMPLOYEES" ? "Search staff name or code" : "Search guardian"}
      />

      {tab === "EMPLOYEES" ? (
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          <FilterChip label="All Staff" selected={!teachersOnly} onPress={() => { setTeachersOnly(false); setPage(0); }} />
          <FilterChip label={t("Teachers")} selected={teachersOnly} onPress={() => { setTeachersOnly(true); setPage(0); }} />
        </View>
      ) : null}

      {activeQ.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : activeQ.isError ? (
        <ApiQueryErrorState error={activeQ.error} onRetry={() => void activeQ.refetch()} />
      ) : tab === "STUDENTS" ? (
        students.length === 0 ? (
          debouncedSearch ? <SearchEmptyState query={debouncedSearch} entityLabel="Students" onClear={() => setSearchInput("")} /> : <EmptyState title="No students in this branch" />
        ) : (
          <SurfaceGroup>
            {students.map((s, idx) => (
              <PersonRow
                key={s.id}
                name={s.displayName ?? s.fullName ?? ([s.firstName, s.lastName].filter(Boolean).join(" ") || "Student")}
                meta={[s.admissionNumber, s.currentClassName, s.currentSectionName].filter(Boolean).join(" • ")}
                statusLabel={s.lifecycleStatus ?? s.status ?? "ACTIVE"}
                statusTone={(s.lifecycleStatus ?? s.status) === "ACTIVE" ? "success" : "neutral"}
                showDivider={idx < students.length - 1}
                onPress={() => router.push({ pathname: "/(leadership)/students/[id]", params: { id: s.id } } as never)}
              />
            ))}
          </SurfaceGroup>
        )
      ) : tab === "EMPLOYEES" ? (
        employees.length === 0 ? (
          <EmptyState title="No employees in this branch" />
        ) : (
          <SurfaceGroup>
            {employees.map((e, idx) => (
              <PersonRow
                key={e.id}
                name={e.display_name ?? e.fullName ?? "Employee"}
                meta={[e.employee_code ?? e.employeeCode, e.designation_name ?? (e.is_teacher ? "Teacher" : "Staff")].filter(Boolean).join(" • ")}
                statusLabel={e.status ?? "ACTIVE"}
                statusTone={e.status === "ACTIVE" ? "success" : "neutral"}
                showDivider={idx < employees.length - 1}
                onPress={() => router.push({ pathname: "/(leadership)/employees/[id]", params: { id: e.id } } as never)}
              />
            ))}
          </SurfaceGroup>
        )
      ) : guardians.length === 0 ? (
        <EmptyState title="No guardians found" />
      ) : (
        <SurfaceGroup>
          {guardians.map((g, idx) => (
            <PersonRow
              key={g.id}
              name={g.fullName ?? g.displayName ?? "Guardian"}
              meta={[g.primaryPhone, g.email].filter(Boolean).join(" • ")}
              statusLabel={typeof g.linkedStudentCount === "number" ? `${g.linkedStudentCount} linked` : "ACTIVE"}
              statusTone="neutral"
              showDivider={idx < guardians.length - 1}
              onPress={() => router.push("/(leadership)/guardians" as never)}
            />
          ))}
        </SurfaceGroup>
      )}

      {page > 0 || (page + 1) * PAGE_SIZE < total ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <AppButton label="Previous" variant="outline" compact disabled={page === 0} onPress={() => setPage((p) => Math.max(0, p - 1))} />
          </View>
          <AppText variant="micro" tone="secondary" tabular>Page {page + 1}</AppText>
          <View style={{ flex: 1 }}>
            <AppButton label="Next" variant="outline" compact disabled={(page + 1) * PAGE_SIZE >= total} onPress={() => setPage((p) => p + 1)} />
          </View>
        </View>
      ) : null}
    </AppScreen>
  );
}
