import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Clock } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useHrEmployeeAttendance } from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";

function shiftIsoDate(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export default function HrAttendanceScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useHrLocale();
  const todayIso = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const q = useHrEmployeeAttendance(selectedDate);
  const data = q.data;
  const rows = data?.rows ?? [];
  const presentCount = rows.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  const absentCount = rows.filter((r) => r.status === "ABSENT").length;

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={
        <AppHeader
          title={t("Attendance")}
          subtitle={t("Staff Attendance")}
          rightAction={
            <AppButton
              label={t("Shifts")}
              compact
              variant="outline"
              onPress={() => router.push("/(hr)/shifts" as never)}
            />
          }
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        {/* Compact date stepper */}
        <SurfaceGroup style={{ padding: spacing.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <AppButton
              label={t("Prev")}
              compact
              variant="outline"
              onPress={() => setSelectedDate((d) => shiftIsoDate(d, -1))}
            />
            <AppButton
              label={selectedDate === todayIso ? `${t("Today")} · ${selectedDate}` : selectedDate}
              compact
              variant="ghost"
              onPress={() => setSelectedDate(todayIso)}
            />
            <AppButton
              label={t("Next")}
              compact
              variant="outline"
              disabled={selectedDate >= todayIso}
              onPress={() => setSelectedDate((d) => shiftIsoDate(d, 1))}
            />
          </View>
        </SurfaceGroup>

        {q.isLoading ? (
          <DirectorySkeleton rows={5} />
        ) : q.isError ? (
          <ApiQueryErrorState
            error={q.error}
            onRetry={() => void q.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Total Staff")} value={data?.totalEmployees ?? rows.length} />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Present Today")} value={presentCount} tone="success" />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile label={t("Absent Today")} value={absentCount} tone={absentCount > 0 ? "error" : "success"} />
              </View>
              <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                <MetricTile
                  label={t("Missing Check-outs")}
                  value={data?.incompleteCheckoutCount ?? 0}
                  tone={(data?.incompleteCheckoutCount ?? 0) > 0 ? "warning" : "success"}
                />
              </View>
            </View>

            <SectionHeader
              title={t("Staff Attendance")}
              actionLabel={t("Attendance Corrections")}
              onActionPress={() => router.push("/(hr)/approvals" as never)}
            />

            {rows.length === 0 ? (
              <EmptyState title={t("No staff attendance records for this date")} />
            ) : (
              <SurfaceGroup>
                {rows.map((row, idx, arr) => (
                  <ListRow
                    key={row.employeeId}
                    leading={
                      <Clock
                        size={17}
                        color={
                          row.status === "PRESENT"
                            ? colors.success
                            : row.status === "ABSENT"
                              ? colors.error
                              : colors.warning
                        }
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    title={row.displayName}
                    subtitle={[
                      row.employeeCode,
                      row.departmentName,
                      row.lateMinutes ? `${row.lateMinutes}m late` : null,
                      row.checkInTime ? row.checkInTime.slice(0, 5) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <StatusIndicator
                        label={row.status.replace(/_/g, " ")}
                        tone={
                          row.status === "PRESENT"
                            ? "success"
                            : row.status === "ABSENT"
                              ? "error"
                              : "warning"
                        }
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(leadership)/employees/[id]",
                        params: { id: row.employeeId },
                      } as never)
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </>
        )}
      </View>
    </AppScreen>
  );
}
