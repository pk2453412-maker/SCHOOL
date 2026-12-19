import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  EmptyState,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

type WorkforceRow = { label: string; count: number };
type WorkforceReport = {
  byDepartment: WorkforceRow[];
  byBranch: WorkforceRow[];
  byEmploymentType: WorkforceRow[];
  byStatus: WorkforceRow[];
};

export default function WorkforceReportsScreen() {
  const { t, deviceLocaleTag } = useAppLocale();
  const { spacing } = useAppTheme();
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const allowed = bootstrap?.capabilities.permissions.includes("hr.reports.view") === true;
  const report = useQuery({
    queryKey: ["hr-workforce-report", bootstrap?.school.id, bootstrap?.branch.currentBranch?.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<WorkforceReport>("/api/v1/school/hr/reports", { signal }),
    enabled: allowed,
  });
  const sections = [
    { title: t("By department"), rows: report.data?.byDepartment },
    { title: t("By branch"), rows: report.data?.byBranch },
    { title: t("By employment type"), rows: report.data?.byEmploymentType },
    { title: t("By status"), rows: report.data?.byStatus },
  ];
  const numbers = new Intl.NumberFormat(deviceLocaleTag);

  return (
    <AppScreen
      header={<ScreenHeader title={t("Workforce reports")} subtitle={bootstrap?.branch.currentBranch?.name} showBack />}
      refreshing={report.isRefetching}
      onRefresh={allowed ? () => void report.refetch() : undefined}
    >
      {!allowed ? <PermissionDeniedState /> : report.isLoading ? <ListSkeleton rows={5} /> : report.isError ? (
        <ApiQueryErrorState error={report.error} onRetry={() => void report.refetch()} />
      ) : sections.every(({ rows }) => !rows?.length) ? (
        <EmptyState title={t("No workforce records found")} />
      ) : (
        sections.filter(({ rows }) => rows?.length).map(({ title, rows }) => (
          <View key={title} style={{ gap: spacing.sm }}>
            <SectionHeader title={title} />
            <SurfaceGroup>
              {rows?.map((row, index) => (
                <ListRow
                  key={row.label}
                  title={t(row.label)}
                  trailing={<AppText variant="bodyMedium" tabular>{numbers.format(row.count)}</AppText>}
                  showDivider={index < rows.length - 1}
                />
              ))}
            </SurfaceGroup>
          </View>
        ))
      )}
    </AppScreen>
  );
}
