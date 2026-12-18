import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { AttendanceCalendar, type AttendanceDayStatus } from "@/components/forms/learning-attendance-widgets";
import {
  ApiQueryErrorState,
  AppScreen,
  MetricTile,
  ScreenHeader,
  ScreenSkeleton,
  SecondaryButton,
  SectionHeader,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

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
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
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
      header={<ScreenHeader title={t("Attendance")} showBack />}
    >
      {query.isLoading ? (
        <ScreenSkeleton />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : data ? (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile
              label="Attendance"
              value={pct !== null ? `${pct}%` : "–"}
              tone="success"
            />
            <MetricTile label="Present" value={present} tone="success" />
            <MetricTile label="Absent" value={data.counts?.ABSENT ?? 0} tone="error" />
            <MetricTile label="Unmarked" value={data.unmarkedDays} />
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Register" />
            <AttendanceCalendar days={data.days ?? []} />
            <SecondaryButton
              label="Request correction"
              onPress={() => router.push("/(shared)/requests")}
            />
          </View>
        </View>
      ) : null}
    </AppScreen>
  );
}
