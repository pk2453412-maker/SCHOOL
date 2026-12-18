import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ListRow,
  PermissionDeniedState,
  SearchInput,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface AdmissionAppRow {
  id: string;
  reference_number: string;
  student_name: string;
  applying_class: string;
  academic_session: string;
  guardian_name: string;
  status: string;
  enrollment_converted?: boolean;
  submitted_at?: string;
}

const STATUS_FILTERS = [
  "ALL",
  "SUBMITTED",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "ACCEPTED_FOR_NEXT_STEP",
  "REJECTED",
] as const;

export default function AdmissionsDirectoryScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const q = useQuery({
    queryKey: ["leadership-admissions", schoolId, epoch],
    queryFn: () => mobileApi.get<AdmissionAppRow[]>("/api/v1/school/cms/admission-applications"),
    enabled: caps.canViewAdmissions,
  });

  const filtered = useMemo(() => {
    const raw = q.data ?? [];
    const term = search.trim().toLowerCase();
    return raw.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (term) {
        const match =
          item.student_name.toLowerCase().includes(term) ||
          item.reference_number.toLowerCase().includes(term) ||
          item.applying_class.toLowerCase().includes(term);
        if (!match) return false;
      }
      return true;
    });
  }, [q.data, statusFilter, search]);

  if (!caps.canViewAdmissions) {
    return (
      <AppScreen header={<AppHeader title={t("Admissions")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Admissions")} showBack />}
    >
      <SearchInput value={search} onChangeText={setSearch} placeholder="Search applicant or reference #" />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {STATUS_FILTERS.map((st) => (
          <FilterChip
            key={st}
            label={st === "ALL" ? t("All") : st.replace(/_/g, " ")}
            selected={statusFilter === st}
            onPress={() => setStatusFilter(st)}
          />
        ))}
      </ScrollView>

      {q.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="No admission applications" />
      ) : (
        <SurfaceGroup>
          {filtered.map((item, idx) => (
            <ListRow
              key={item.id}
              title={item.student_name}
              subtitle={`${item.reference_number} • ${item.applying_class} (${item.academic_session})`}
              trailing={
                <StatusIndicator
                  label={item.enrollment_converted ? "ENROLLED" : item.status.replace(/_/g, " ")}
                  tone={
                    item.enrollment_converted || item.status === "ACCEPTED_FOR_NEXT_STEP"
                      ? "success"
                      : item.status === "REJECTED"
                        ? "error"
                        : "warning"
                  }
                />
              }
              showChevron
              showDivider={idx < filtered.length - 1}
              onPress={() =>
                router.push({ pathname: "/(leadership)/admissions/[id]", params: { id: item.id } } as never)
              }
            />
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
