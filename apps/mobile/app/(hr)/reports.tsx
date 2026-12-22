import React from "react";
import { View } from "react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  EmptyState,
  ListRow,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useHrReports } from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";

export default function HrReportsScreen() {
  const { spacing } = useAppTheme();
  const { t } = useHrLocale();
  const q = useHrReports(true);
  const r = q.data;

  const sections = r
    ? [
        { title: t("By Department"), rows: r.byDepartment ?? [] },
        { title: t("By Category"), rows: r.byCategory ?? [] },
        { title: t("By Branch"), rows: r.byBranch ?? [] },
        { title: t("By Employment Type"), rows: r.byEmploymentType ?? [] },
        { title: t("By Status"), rows: r.byStatus ?? [] },
      ]
    : [];

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("HR Reports & Analytics")} showBack />}
    >
      {q.isLoading && !r ? (
        <DirectorySkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !r ? (
        <EmptyState title={t("No workforce records found")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {sections
            .filter((s) => s.rows.length > 0)
            .map((section) => (
              <View key={section.title} style={{ gap: spacing.sm }}>
                <SectionHeader title={section.title} />
                <SurfaceGroup>
                  {section.rows.map((row, idx, arr) => (
                    <ListRow
                      key={`${section.title}-${row.label}`}
                      title={row.label}
                      trailing={
                        <AppText variant="bodyMedium" tabular>
                          {row.count}
                        </AppText>
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              </View>
            ))}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Expiring Contracts")} />
            {(r.expiringContracts ?? []).length === 0 ? (
              <EmptyState title={t("No expiring contracts")} />
            ) : (
              <SurfaceGroup>
                {(r.expiringContracts ?? []).map((c, idx, arr) => (
                  <ListRow
                    key={c.id}
                    title={c.display_name ?? c.contract_number ?? "Contract"}
                    subtitle={[c.employee_code, c.contract_number].filter(Boolean).join(" · ")}
                    trailing={
                      <StatusIndicator
                        label={c.end_date?.slice(0, 10) ?? "EXPIRING"}
                        tone="warning"
                        showIcon={false}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <SurfaceGroup style={{ padding: spacing.md }}>
            <AppText variant="micro" tone="secondary">
              {t("Bulk ID card PDFs, custom templates, certificates, and statutory CSV/XLSX/PDF exports remain available on the web ERP.")}
            </AppText>
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
