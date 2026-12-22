import React, { useEffect, useState } from "react";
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
  PermissionDeniedState,
  PersonRow,
  SearchInput,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useVpLocale } from "@/features/vice-principal/vp-locale";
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

interface ClassOption {
  id: string;
  name: string;
}

const PAGE_SIZE = 20;

export default function VicePrincipalStudentsScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useVpLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const sessionId = bootstrap?.academicSession.currentSession?.id ?? "NONE";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedClassName, setSelectedClassName] = useState<string>("ALL");
  const [page, setPage] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const classesQ = useQuery({
    queryKey: ["vp-student-classes", schoolId, branchId, sessionId, epoch],
    enabled: caps.canViewStudents && caps.canViewAcademics && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<ClassOption[]>(
        buildQueryPath("/api/v1/school/academics/classes", {
          academicSessionId: sessionId === "NONE" ? undefined : sessionId,
        }),
        { signal },
      ),
  });

  const studentsQ = useQuery({
    queryKey: ["vp-students", schoolId, branchId, selectedClassName, debouncedSearch, page, epoch],
    enabled: caps.canViewStudents && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: StudentRow[]; students?: StudentRow[]; totalCount?: number }>(
        buildQueryPath("/api/v1/school/students", {
          search: debouncedSearch || undefined,
          className: selectedClassName === "ALL" ? undefined : selectedClassName,
          page,
          pageSize: PAGE_SIZE,
        }),
        { signal },
      ),
  });

  if (!caps.canViewStudents) {
    return (
      <AppScreen header={<AppHeader title={t("Student Monitoring")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const students = studentsQ.data?.items ?? studentsQ.data?.students ?? [];
  const total = studentsQ.data?.totalCount ?? students.length;
  const classOptions = ["ALL", ...(classesQ.data ?? []).map((c) => c.name)];

  return (
    <AppScreen
      refreshing={studentsQ.isRefetching}
      onRefresh={() => void studentsQ.refetch()}
      header={
        <AppHeader
          title={t("Student Monitoring")}
          subtitle={bootstrap?.branch.currentBranch?.name ?? bootstrap?.school.name}
          showBack
        />
      }
    >
      <SearchInput
        value={searchInput}
        onChangeText={setSearchInput}
        placeholder="Search student name or admission #"
      />

      {classOptions.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {classOptions.map((clsName) => (
            <FilterChip
              key={clsName}
              label={clsName === "ALL" ? t("All") : clsName}
              selected={selectedClassName === clsName}
              onPress={() => {
                setSelectedClassName(clsName);
                setPage(0);
              }}
            />
          ))}
        </ScrollView>
      ) : null}

      {studentsQ.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : studentsQ.isError ? (
        <ApiQueryErrorState error={studentsQ.error} onRetry={() => void studentsQ.refetch()} />
      ) : students.length === 0 ? (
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
              onPress={() =>
                router.push({ pathname: "/(leadership)/students/[id]", params: { id: s.id } } as never)
              }
            />
          ))}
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
    </AppScreen>
  );
}
