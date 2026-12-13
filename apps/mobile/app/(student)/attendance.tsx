import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { DashboardMetricCard } from "@/components/cards/domain-cards";
import { AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AttendanceCalendar, type AttendanceDayStatus } from "@/components/forms/learning-attendance-widgets";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface StudentAttendancePayload {
  recordedDays: number;
  unmarkedDays: number;
  counts: {
    PRESENT?: number;
    ABSENT?: number;
    LATE?: number;
    LEAVE?: number;
  };
  days: Array<{ date: string; status: AttendanceDayStatus }>;
}

export default function StudentAttendanceScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["student-attendance", epoch],
    queryFn: () =>
      mobileApi.get<StudentAttendancePayload>("/api/v1/school/self-service/student/attendance"),
  });

  const data = query.data;
  const present = data?.counts?.PRESENT ?? 0;
  const recorded = data?.recordedDays ?? 0;
  const pct = recorded > 0 ? Math.round((present / recorded) * 100) : null;

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title="My Attendance" subtitle="Read-only verified register" showBack />}
    >
      {query.isLoading ? (
        <AppSkeleton lines={5} height={38} />
      ) : query.isError ? (
        <AppErrorState
          message={query.error instanceof Error ? query.error.message : "Could not load attendance."}
          onRetry={() => void query.refetch()}
        />
      ) : data ? (
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            <DashboardMetricCard
              label="Attendance %"
              value={pct !== null ? `${pct}%` : "-"}
              tone="success"
            />
            <DashboardMetricCard label="Present Days" value={present} tone="success" />
            <DashboardMetricCard
              label="Confirmed Absent"
              value={data.counts?.ABSENT ?? 0}
              tone="danger"
            />
            <DashboardMetricCard
              label="Unmarked Days"
              value={data.unmarkedDays}
              hint="Not counted absent"
            />
          </View>

          <AppCard title="Monthly Register">
            <AttendanceCalendar days={data.days ?? []} />
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
              Official attendance records cannot be modified directly on mobile. Submit a correction request for staff review if needed.
            </Text>
            <AppButton
              label="Request Attendance Correction"
              variant="secondary"
              onPress={() => router.push("/(shared)/requests")}
            />
          </AppCard>
        </View>
      ) : null}
    </AppScreen>
  );
}
