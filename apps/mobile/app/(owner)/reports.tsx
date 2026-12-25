import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { getSchoolDateIso } from "@arclivo/operations/front-office";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  ListRow,
  MetricTile,
  SectionHeader,
  SegmentedControl,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  useOwnerAttendanceDashboard,
  useOwnerHrReports,
} from "@/features/owner/owner-api";
import { useOwnerLocale } from "@/features/owner/owner-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function OwnerReportsScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useOwnerLocale();
  const caps = useMobileCapabilities();
  const schoolTimezone = useAuthStore((s) => s.bootstrap?.school.timezone);
  const todayIso =
    getSchoolDateIso(new Date(), schoolTimezone?.trim() || "Asia/Kolkata") ||
    new Date().toISOString().slice(0, 10);

  const [tab, setTab] = useState<"HR" | "ATTENDANCE" | "SAVED">("HR");
  const hrQ = useOwnerHrReports(tab === "HR");
  const attQ = useOwnerAttendanceDashboard(todayIso, tab === "ATTENDANCE");

  return (
    <AppScreen
      refreshing={hrQ.isRefetching || attQ.isRefetching}
      onRefresh={() => {
        if (tab === "HR") void hrQ.refetch();
        if (tab === "ATTENDANCE") void attQ.refetch();
      }}
      header={<AppHeader title={t("Reports")} subtitle={t("Executive Overview")} />}
    >
      <View style={{ gap: spacing.md }}>
        <SegmentedControl
          options={[
            { value: "HR", label: t("HR & Staff") },
            { value: "ATTENDANCE", label: t("Attendance") },
            { value: "SAVED", label: t("Saved Reports") },
          ]}
          value={tab}
          onChange={(v) => setTab(v as "HR" | "ATTENDANCE" | "SAVED")}
        />

        {tab === "HR" ? (
          hrQ.isLoading ? (
            <DirectorySkeleton rows={5} />
          ) : hrQ.isError ? (
            <ApiQueryErrorState error={hrQ.error} onRetry={() => void hrQ.refetch()} />
          ) : (
            <View style={{ gap: spacing.lg }}>
              {(hrQ.data?.byDepartment ?? []).length > 0 ? (
                <View style={{ gap: spacing.sm }}>
                  <SectionHeader title={t("HR & Staff")} />
                  <SurfaceGroup>
                    {(hrQ.data?.byDepartment ?? []).map((row, idx, arr) => (
                      <ListRow
                        key={row.label}
                        title={row.label}
                        trailing={<AppText variant="bodyMedium" tabular>{row.count}</AppText>}
                        showDivider={idx < arr.length - 1}
                      />
                    ))}
                  </SurfaceGroup>
                </View>
              ) : null}
              {(hrQ.data?.byBranch ?? []).length > 0 ? (
                <View style={{ gap: spacing.sm }}>
                  <SectionHeader title={t("Branches")} />
                  <SurfaceGroup>
                    {(hrQ.data?.byBranch ?? []).map((row, idx, arr) => (
                      <ListRow
                        key={row.label}
                        title={row.label}
                        trailing={<AppText variant="bodyMedium" tabular>{row.count}</AppText>}
                        showDivider={idx < arr.length - 1}
                      />
                    ))}
                  </SurfaceGroup>
                </View>
              ) : null}
            </View>
          )
        ) : null}

        {tab === "ATTENDANCE" ? (
          attQ.isLoading ? (
            <DirectorySkeleton rows={4} />
          ) : attQ.isError ? (
            <ApiQueryErrorState error={attQ.error} onRetry={() => void attQ.refetch()} />
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile
                  label={t("Student Attendance")}
                  value={attQ.data?.studentAttendance?.presentCount ?? 0}
                  tone="success"
                />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile
                  label={t("Staff Attendance")}
                  value={attQ.data?.staffAttendance?.presentCount ?? 0}
                  tone="accent"
                />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile
                  label={t("Pending Approvals")}
                  value={(attQ.data?.pendingLeaves ?? 0) + (attQ.data?.pendingCorrections ?? 0)}
                  tone="warning"
                />
              </View>
            </View>
          )
        ) : null}

        {tab === "SAVED" ? (
          <SurfaceGroup>
            {caps.canViewReports ? (
              <ListRow
                title={t("Saved Reports")}
                showChevron
                onPress={() => router.push("/(admin)/reports" as never)}
              />
            ) : null}
            <ListRow
              title={t("Financial Reports")}
              showChevron
              onPress={() => router.push("/(leadership)/finance/reports" as never)}
            />
            <ListRow
              title={t("Employees & HR")}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(leadership)/hr" as never)}
            />
          </SurfaceGroup>
        ) : null}
      </View>
    </AppScreen>
  );
}
