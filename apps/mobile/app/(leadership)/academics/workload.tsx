import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  DirectorySkeleton,
  EmptyState,
  ListRow,
  MetricTile,
  PermissionDeniedState,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface TeacherWorkloadMetric {
  employeeId: string;
  displayName: string;
  requiredWeeklyPeriods: number;
  scheduledWeeklyPeriods: number;
  preferredMaxWeeklyPeriods: number;
  contractualMaxWeeklyPeriods: number;
  exceedsPreferredLimit: boolean;
  exceedsContractualLimit: boolean;
  exceedsDailyLimit: boolean;
}

export default function AcademicsWorkloadScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const sessionId = useAuthStore((s) => s.bootstrap?.academicSession.currentSession?.id ?? "NONE");
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const q = useQuery({
    queryKey: ["leadership-academics-workload", schoolId, branchId, sessionId, epoch],
    queryFn: () =>
      mobileApi.get<TeacherWorkloadMetric[] | { teachers?: TeacherWorkloadMetric[] }>(
        "/api/v1/school/academics/workload",
      ),
    enabled: caps.canViewAcademics,
  });

  if (!caps.canViewAcademics) {
    return (
      <AppScreen header={<AppHeader title={t("Teacher Workload")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const list = Array.isArray(q.data) ? q.data : q.data?.teachers ?? [];
  const overloadedCount = list.filter(
    (i) => i.exceedsPreferredLimit || i.exceedsContractualLimit || i.exceedsDailyLimit,
  ).length;

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Teacher Workload")} showBack />}
    >
      <LeadershipContextBar />

      {q.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : list.length === 0 ? (
        <EmptyState title="No teaching workload data available" />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <MetricTile label="Active Teachers" value={list.length} />
            </View>
            <View style={{ flex: 1 }}>
              <MetricTile
                label="Overloaded"
                value={overloadedCount}
                tone={overloadedCount > 0 ? "warning" : "success"}
              />
            </View>
          </View>

          <SurfaceGroup>
            {list.map((row, idx) => {
              const overloaded =
                row.exceedsPreferredLimit || row.exceedsContractualLimit || row.exceedsDailyLimit;
              return (
                <ListRow
                  key={row.employeeId}
                  title={row.displayName}
                  subtitle={`${row.scheduledWeeklyPeriods}/${row.preferredMaxWeeklyPeriods} periods/wk`}
                  trailing={
                    <StatusIndicator
                      label={overloaded ? "HIGH LOAD" : "BALANCED"}
                      tone={overloaded ? "warning" : "success"}
                    />
                  }
                  showChevron
                  showDivider={idx < list.length - 1}
                  onPress={() =>
                    router.push({ pathname: "/(leadership)/employees/[id]", params: { id: row.employeeId } } as never)
                  }
                />
              );
            })}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
