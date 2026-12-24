import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalBarChart,
  PrincipalHeader,
  PrincipalKpiStrip,
  PrincipalScreen,
  PrincipalSectionCard,
  PrincipalSectionHeader,
  csvFromObjects,
  shareExportTextFile,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

const REPORT_KEYS = [
  { key: "student_strength", label: "Strength Overview" },
  { key: "class_section", label: "Class Breakdown" },
  { key: "admissions_conversion", label: "Admissions" },
  { key: "documents_missing", label: "Documents" },
] as const;

export default function PrincipalStudentReportsScreen() {
  const router = useRouter();
  const { spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id;
  const sessionId = bootstrap?.academicSession.currentSession?.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [reportKey, setReportKey] = useState<string>("student_strength");

  const q = useQuery({
    queryKey: ["principal-student-reports", schoolId, branchId, sessionId, reportKey, epoch],
    enabled: Boolean(schoolId) && (caps.canViewStudents || caps.canViewReports),
    queryFn: ({ signal }) =>
      mobileApi.get<{
        capacity?: { totalActive?: number; maxCapacity?: number | null };
        byStatus?: Array<{ status: string; count: number }>;
        byClass?: Array<{ className: string; count: number }>;
        byBranch?: Array<{ branchName: string; count: number }>;
        pendingPlacements?: number;
        missingDocsCount?: number;
      }>(
        buildQueryPath("/api/v1/school/students/analytics", {
          reportKey,
          branchId,
          academicSessionId: sessionId,
        }),
        { signal },
      ),
  });

  const byClassChart = useMemo(
    () =>
      (q.data?.byClass ?? []).slice(0, 8).map((c) => ({
        label: c.className || "Unassigned",
        value: Number(c.count ?? 0),
      })),
    [q.data?.byClass],
  );

  if (!caps.canViewStudents) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("Student Reports")} showBack />}>
        <PermissionDeniedState />
      </PrincipalScreen>
    );
  }

  return (
    <PrincipalScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<PrincipalHeader title={t("Student Reports")} subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {REPORT_KEYS.map((rk) => (
          <FilterChip
            key={rk.key}
            label={rk.label}
            selected={reportKey === rk.key}
            onPress={() => setReportKey(rk.key)}
          />
        ))}
      </ScrollView>

      {q.isLoading ? (
        <ListSkeleton rows={5} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : !q.data ? (
        <EmptyState title="No student report data" />
      ) : (
        <View style={{ gap: spacing.md }}>
          <PrincipalKpiStrip
            items={[
              { label: "Active Students", value: String(q.data.capacity?.totalActive ?? 0), tone: "accent" },
              { label: "Pending Placements", value: String(q.data.pendingPlacements ?? 0), tone: "warning" },
              { label: "Missing Documents", value: String(q.data.missingDocsCount ?? 0), tone: "error" },
            ]}
          />

          {byClassChart.length > 0 ? <PrincipalBarChart title="Students by Class" data={byClassChart} /> : null}

          {(q.data.byBranch?.length ?? 0) > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <PrincipalSectionHeader title="Branch Distribution" />
              <PrincipalSectionCard>
                {q.data.byBranch!.map((b, idx, arr) => (
                  <ListRow
                    key={b.branchName}
                    title={b.branchName || "School-wide"}
                    trailing={String(b.count)}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </PrincipalSectionCard>
            </View>
          ) : null}

          {(q.data.byStatus?.length ?? 0) > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <PrincipalSectionHeader title="Status Summary" />
              <PrincipalSectionCard>
                {q.data.byStatus!.map((s, idx, arr) => (
                  <ListRow
                    key={s.status}
                    title={s.status.replace(/_/g, " ")}
                    trailing={String(s.count)}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </PrincipalSectionCard>
            </View>
          ) : null}

          {(q.data.byClass?.length ?? 0) > 0 ? (
            <AppButton
              label={t("Export CSV")}
              variant="secondary"
              onPress={() => {
                const csv = csvFromObjects(q.data!.byClass! as Array<Record<string, unknown>>);
                void shareExportTextFile(`student-report-${reportKey}.csv`, csv);
              }}
            />
          ) : null}
        </View>
      )}
    </PrincipalScreen>
  );
}
