import React, { useEffect, useMemo, useState } from "react";
import { Platform, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  Avatar,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  PermissionDeniedState,
  PersonRow,
  SearchInput,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalCard,
  PrincipalHeader,
  PrincipalPillTabs,
  PrincipalScreen,
  PrincipalSectionCard,
} from "@/features/principal/PrincipalUi";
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
  const { colors, spacing } = usePrincipalTheme();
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
    const out: Array<{ key: "STUDENTS" | "TEACHERS"; label: string }> = [];
    if (caps.canViewStudents) out.push({ key: "STUDENTS", label: t("Students") });
    if (caps.canViewEmployees) out.push({ key: "TEACHERS", label: t("Teachers & Staff") });
    return out;
  }, [caps.canViewStudents, caps.canViewEmployees, t]);

  if (!caps.canViewStudents && !caps.canViewEmployees) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("Students")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </PrincipalScreen>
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
    <PrincipalScreen
      refreshing={activeQ.isRefetching}
      onRefresh={() => void activeQ.refetch()}
      header={
        <PrincipalHeader
          title={tab === "STUDENTS" ? t("Students") : t("Teachers & Staff")}
          subtitle={bootstrap?.branch.currentBranch?.name ?? bootstrap?.school.name}
          badgeText={String(total)}
        />
      }
    >
      <LeadershipContextBar />

      {segmentOptions.length > 1 ? (
        <PrincipalPillTabs
          tabs={segmentOptions}
          selected={tab}
          onSelect={(next) => {
            setSelectedTab(next);
            setPage(0);
          }}
        />
      ) : null}

      <PrincipalCard>
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: colors.primarySoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Users size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyMedium" color={colors.textPrimary} style={{ fontWeight: "700" }}>
                  {Platform.OS === "android"
                    ? t(tab === "STUDENTS" ? "Student directory" : "Staff directory")
                    : tab === "STUDENTS" ? t("Students") : t("Teachers & Staff")}
                </AppText>
                <AppText variant="micro" color={colors.textMuted} tabular>
                  {total} total records • Page {page + 1}
                </AppText>
              </View>
            </View>
            <Avatar name={bootstrap?.school.shortName ?? bootstrap?.school.name ?? "S"} size={32} />
          </View>

          <SearchInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder={
              tab === "STUDENTS" ? "Search student name or admission #" : "Search teacher name or code"
            }
          />

          {tab === "TEACHERS" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              <FilterChip
                label={t("Teachers Only")}
                selected={teachersOnly}
                onPress={() => {
                  setTeachersOnly(true);
                  setPage(0);
                }}
              />
              <FilterChip
                label={t("All Staff")}
                selected={!teachersOnly}
                onPress={() => {
                  setTeachersOnly(false);
                  setPage(0);
                }}
              />
            </View>
          ) : null}
        </View>
      </PrincipalCard>

      {activeQ.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : activeQ.isError ? (
        <ApiQueryErrorState error={activeQ.error} onRetry={() => void activeQ.refetch()} />
      ) : tab === "STUDENTS" ? (
        students.length === 0 ? (
          <EmptyState title="No students found" />
        ) : (
          <PrincipalSectionCard>
            {students.map((s, idx) => (
              <PersonRow
                key={s.id}
                name={
                  s.displayName ??
                  s.fullName ??
                  ([s.firstName, s.lastName].filter(Boolean).join(" ") || "Student")
                }
                meta={[s.admissionNumber, s.currentClassName, s.currentSectionName]
                  .filter(Boolean)
                  .join(" • ")}
                statusLabel={s.status ?? "ACTIVE"}
                statusTone={s.status === "ACTIVE" ? "success" : "neutral"}
                showDivider={idx < students.length - 1}
                onPress={() =>
                  router.push({ pathname: "/(leadership)/students/[id]", params: { id: s.id } } as never)
                }
              />
            ))}
          </PrincipalSectionCard>
        )
      ) : employees.length === 0 ? (
        <EmptyState title="No teachers found" />
      ) : (
        <PrincipalSectionCard>
          {employees.map((e, idx) => (
            <PersonRow
              key={e.id}
              name={e.display_name ?? e.fullName ?? "Teacher"}
              meta={[
                e.employee_code ?? e.employeeCode,
                e.designation_name ?? (e.is_teacher ? "Teacher" : "Staff"),
              ]
                .filter(Boolean)
                .join(" • ")}
              statusLabel={e.status ?? "ACTIVE"}
              statusTone={e.status === "ACTIVE" ? "success" : "neutral"}
              showDivider={idx < employees.length - 1}
              onPress={() =>
                router.push({ pathname: "/(leadership)/employees/[id]", params: { id: e.id } } as never)
              }
            />
          ))}
        </PrincipalSectionCard>
      )}

      {page > 0 || (page + 1) * PAGE_SIZE < total ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.sm,
          }}
        >
          <View style={{ flex: 1 }}>
            <AppButton
              label="Previous"
              variant="outline"
              compact
              disabled={page === 0}
              onPress={() => setPage((p) => Math.max(0, p - 1))}
            />
          </View>
          <AppText variant="micro" color={colors.textSecondary} tabular style={{ fontWeight: "600" }}>
            Page {page + 1}
          </AppText>
          <View style={{ flex: 1 }}>
            <AppButton
              label="Next"
              variant="outline"
              compact
              disabled={(page + 1) * PAGE_SIZE >= total}
              onPress={() => setPage((p) => p + 1)}
            />
          </View>
        </View>
      ) : null}
    </PrincipalScreen>
  );
}
