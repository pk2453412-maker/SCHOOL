import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ListRow,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  formatLeaveDays,
  useHrLeaveApplications,
  useHrLeaveTypes,
} from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";

export default function HrLeaveScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useHrLocale();

  const [status, setStatus] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL">("ALL");
  const typesQ = useHrLeaveTypes(true);
  const appsQ = useHrLeaveApplications(status, true);

  return (
    <AppScreen
      refreshing={typesQ.isRefetching || appsQ.isRefetching}
      onRefresh={() => {
        void typesQ.refetch();
        void appsQ.refetch();
      }}
      header={
        <AppHeader
          title={t("Leave Management")}
          showBack
          rightAction={
            <AppButton
              label={t("Approvals")}
              compact
              variant="outline"
              onPress={() => router.push("/(hr)/approvals" as never)}
            />
          }
        />
      }
    >
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Leave Types")} />
          {typesQ.isLoading ? (
            <DirectorySkeleton rows={3} />
          ) : typesQ.isError ? (
            <ApiQueryErrorState error={typesQ.error} onRetry={() => void typesQ.refetch()} />
          ) : (typesQ.data?.items ?? []).length === 0 ? (
            <EmptyState title={t("No leave types configured")} />
          ) : (
            <SurfaceGroup>
              {(typesQ.data?.items ?? []).map((lt, idx, arr) => (
                <ListRow
                  key={lt.id}
                  title={`${lt.name} (${lt.code})`}
                  subtitle={[
                    lt.isPaid ? "Paid" : "Unpaid",
                    lt.allowHalfDay ? "Half-day allowed" : null,
                    lt.requiresDocument ? "Document required" : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    <StatusIndicator
                      label={lt.isPaid ? "PAID" : "UNPAID"}
                      tone={lt.isPaid ? "success" : "warning"}
                      showIcon={false}
                    />
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Leave Requests")} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {(
              [
                ["ALL", "All"],
                ["PENDING", "Pending"],
                ["APPROVED", "Approved"],
                ["REJECTED", "Rejected"],
              ] as const
            ).map(([k, label]) => (
              <FilterChip
                key={k}
                label={t(label)}
                selected={status === k}
                onPress={() => setStatus(k)}
              />
            ))}
          </View>

          {appsQ.isLoading ? (
            <DirectorySkeleton rows={4} />
          ) : appsQ.isError ? (
            <ApiQueryErrorState error={appsQ.error} onRetry={() => void appsQ.refetch()} />
          ) : (appsQ.data?.items ?? []).length === 0 ? (
            <EmptyState title={t("No pending leave requests")} />
          ) : (
            <SurfaceGroup>
              {(appsQ.data?.items ?? []).map((item, idx, arr) => (
                <ListRow
                  key={item.id}
                  title={item.employee?.displayName ?? "Employee"}
                  subtitle={[
                    item.leaveType?.name ?? item.leaveType?.code,
                    `${item.startDate?.slice(0, 10)} → ${item.endDate?.slice(0, 10)}`,
                    formatLeaveDays(item.totalDaysHundredths),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    <StatusIndicator
                      label={item.status}
                      tone={
                        item.status === "APPROVED"
                          ? "success"
                          : item.status === "REJECTED"
                            ? "error"
                            : "warning"
                      }
                      showIcon={false}
                    />
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      </View>
    </AppScreen>
  );
}
