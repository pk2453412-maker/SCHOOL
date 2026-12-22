import React from "react";
import { useRouter } from "expo-router";
import { Users } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  Avatar,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useHrOrgChart } from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";

export default function HrOrgChartScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useHrLocale();
  const q = useHrOrgChart(true);

  const nodes = q.data?.nodes ?? q.data?.items ?? q.data?.employees ?? [];

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Organization Chart")} showBack />}
    >
      {q.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : nodes.length === 0 ? (
        <EmptyState title={t("No hierarchy records found")} />
      ) : (
        <SurfaceGroup>
          {nodes.map((n, idx, arr) => (
            <ListRow
              key={n.id}
              leading={
                n.display_name ? (
                  <Avatar name={n.display_name} size={36} />
                ) : (
                  <Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                )
              }
              title={n.display_name ?? "Employee"}
              subtitle={[n.employee_code, n.designation_name, n.department_name]
                .filter(Boolean)
                .join(" · ")}
              trailing={
                typeof n.direct_reports_count === "number" && n.direct_reports_count > 0 ? (
                  <StatusIndicator
                    label={`${n.direct_reports_count} reports`}
                    tone="info"
                    showIcon={false}
                  />
                ) : undefined
              }
              showChevron
              showDivider={idx < arr.length - 1}
              onPress={() =>
                router.push({
                  pathname: "/(leadership)/employees/[id]",
                  params: { id: n.id },
                } as never)
              }
            />
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
