import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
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
  PermissionDeniedState,
  PersonRow,
  SearchInput,
  SegmentedControl,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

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

const PAGE_SIZE = 20;

export default function PrincipalPeopleScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = usePrincipalLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const initialTab = caps.canViewStudents ? "STUDENTS" : "TEACHERS";
  const [selectedTab, setSelectedTab] = useState<"STUDENTS" | "TEACHERS">(initialTab);
  const tab: "STUDENTS" | "TEACHERS" =
    selectedTab === "STUDENTS" && !caps.canViewStudents
      ? "TEACHERS"
      : selectedTab === "TEACHERS" && !caps.canViewEmployees
        ? "STUDENTS"
        : selectedTab;

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [teachersOnly, setTeachersOnly] = useState(true);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const studentsQ = useQuery({
    queryKey: ["principal-students", schoolId, branchId, debouncedSearch, page, epoch],
    enabled: caps.canViewStudents && tab === "STUDENTS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: StudentRow[]; students?: StudentRow[]; totalCount?: number }>(
        buildQueryPath("/api/v1/school/students", {
          search: debouncedSearch || undefined,
          page: page + 1,
          pageSize: PAGE_SIZE,
        }),
        { signal },
      ),
  });

  const employeesQ = useQuery({
    queryKey: ["principal-employees", schoolId, branchId, debouncedSearch, teachersOnly, page, epoch],
    enabled: caps.canViewEmployees && tab === "TEACHERS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: EmployeeRow[]; employees?: EmployeeRow[]; total?: number }>(
        buildQueryPath("/api/v1/school/employees", {
          search: debouncedSearch || undefined,
          isTeacher: teachersOnly ? "true" : undefined,
          page: page + 1,
          pageSize: PAGE_SIZE,
        }),
        { signal },
      ),
  });

  const segmentOptions = useMemo(() => {
    const out: Array<{ value: "STUDENTS" | "TEACHERS"; label: string }> = [];
    if (caps.canViewStudents) out.push({ value: "STUDENTS", label: t("Students") });
    if (caps.canViewEmployees) out.push({ value: "TEACHERS", label: t("Teachers") });
    return out;
  }, [caps.canViewStudents, caps.canViewEmployees, t]);

  if (!caps.canViewStudents && !caps.canViewEmployees) {
    return (
      <AppScreen header={<AppHeader title={t("People")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const students = studentsQ.data?.items ?? studentsQ.data?.students ?? [];
  const employees = employeesQ.data?.items ?? employeesQ.data?.employees ?? [];
  const activeQ = tab === "STUDENTS" ? studentsQ : employeesQ;
  const total =
    tab === "STUDENTS"
      ? studentsQ.data?.totalCount ?? students.length
      : employeesQ.data?.total ?? employees.length;

  return (
    <AppScreen
      refreshing={activeQ.isRefetching}
      onRefresh={() => void activeQ.refetch()}
      header={<AppHeader title={t("People")} subtitle={bootstrap?.branch.currentBranch?.name ?? bootstrap?.school.name} />}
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

      <SearchInput
        value={searchInput}
        onChangeText={setSearchInput}
        placeholder={tab === "STUDENTS" ? "Search student name or admission #" : "Search teacher name or code"}
      />

      {tab === "TEACHERS" ? (
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          <FilterChip label={t("Teachers Only")} selected={teachersOnly} onPress={() => { setTeachersOnly(true); setPage(0); }} />
          <FilterChip label={t("All Staff")} selected={!teachersOnly} onPress={() => { setTeachersOnly(false); setPage(0); }} />
        </View>
      ) : null}

      {activeQ.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : activeQ.isError ? (
        <ApiQueryErrorState error={activeQ.error} onRetry={() => void activeQ.refetch()} />
      ) : tab === "STUDENTS" ? (
        students.length === 0 ? (
          <EmptyState title="No students found" />
        ) : (
          <SurfaceGroup>
            {students.map((s, idx) => (
              <PersonRow
                key={s.id}
                name={s.displayName ?? s.fullName ?? ([s.firstName, s.lastName].filter(Boolean).join(" ") || "Student")}
                meta={[s.admissionNumber, s.currentClassName, s.currentSectionName].filter(Boolean).join(" • ")}
                statusLabel={s.status ?? "ACTIVE"}
                statusTone={s.status === "ACTIVE" ? "success" : "neutral"}
                showDivider={idx < students.length - 1}
                onPress={() => router.push({ pathname: "/(leadership)/students/[id]", params: { id: s.id } } as never)}
              />
            ))}
          </SurfaceGroup>
        )
      ) : employees.length === 0 ? (
        <EmptyState title="No teachers found" />
      ) : (
        <SurfaceGroup>
          {employees.map((e, idx) => (
            <PersonRow
              key={e.id}
              name={e.display_name ?? e.fullName ?? "Teacher"}
              meta={[e.employee_code ?? e.employeeCode, e.designation_name ?? (e.is_teacher ? "Teacher" : "Staff")].filter(Boolean).join(" • ")}
              statusLabel={e.status ?? "ACTIVE"}
              statusTone={e.status === "ACTIVE" ? "success" : "neutral"}
              showDivider={idx < employees.length - 1}
              onPress={() => router.push({ pathname: "/(leadership)/employees/[id]", params: { id: e.id } } as never)}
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
