import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Award } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  PermissionDeniedState,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface ExamRow {
  id: string;
  name: string;
  code?: string;
  status: string;
  startDate?: string | null;
  endDate?: string | null;
}

export default function LeadershipExaminationsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const sessionId = useAuthStore((s) => s.bootstrap?.academicSession.currentSession?.id ?? "NONE");
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const q = useQuery({
    queryKey: ["leadership-examinations", schoolId, branchId, sessionId, epoch],
    queryFn: () => mobileApi.get<{ examinations?: ExamRow[] }>("/api/v1/school/examinations"),
    enabled: caps.canViewExams,
  });

  const rows = useMemo(() => {
    const raw = q.data?.examinations ?? [];
    if (statusFilter === "ALL") return raw;
    return raw.filter((e) => e.status === statusFilter);
  }, [q.data, statusFilter]);

  if (!caps.canViewExams) {
    return (
      <AppScreen header={<AppHeader title={t("Examinations")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Examinations")} showBack />}
    >
      <LeadershipContextBar />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {["ALL", "SCHEDULED", "ACTIVE", "RESULTS_PUBLISHED", "COMPLETED"].map((st) => (
          <FilterChip
            key={st}
            label={st === "ALL" ? t("All") : st.replace(/_/g, " ")}
            selected={statusFilter === st}
            onPress={() => setStatusFilter(st)}
          />
        ))}
      </ScrollView>

      {q.isLoading ? (
        <DirectorySkeleton rows={5} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="No examinations scheduled" />
      ) : (
        <SurfaceGroup>
          {rows.map((ex, idx) => (
            <ListRow
              key={ex.id}
              title={ex.name}
              subtitle={[ex.code, ex.startDate ? ex.startDate.slice(0, 10) : null].filter(Boolean).join(" • ")}
              leading={<Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              trailing={
                <StatusIndicator
                  label={ex.status}
                  tone={ex.status === "RESULTS_PUBLISHED" || ex.status === "COMPLETED" ? "success" : "accent"}
                />
              }
              showChevron
              showDivider={idx < rows.length - 1}
              onPress={() =>
                router.push({ pathname: "/(leadership)/examinations/[id]", params: { id: ex.id } } as never)
              }
            />
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
