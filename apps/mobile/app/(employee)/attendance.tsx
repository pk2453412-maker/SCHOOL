import React, { useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AttendanceCalendar, type AttendanceDayStatus } from "@/components/forms/learning-attendance-widgets";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface EmployeeAttendancePayload {
  branchId?: string;
  employeeId?: string;
  shiftName?: string | null;
  days?: Array<{ date: string; status: AttendanceDayStatus; checkInAt?: string | null; checkOutAt?: string | null }>;
}

export default function EmployeeAttendanceScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [notice, setNotice] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["employee-attendance", epoch],
    queryFn: () => mobileApi.get<EmployeeAttendancePayload>("/api/v1/school/self-service/employee/attendance"),
  });

  const todayDate = new Date().toISOString().slice(0, 10);
  const todayEntry = query.data?.days?.find((d) => d.date === todayDate);

  const punchMutation = useMutation({
    mutationFn: (eventType: "CHECK_IN" | "CHECK_OUT") => {
      const branchId = query.data?.branchId ?? bootstrap?.branch.currentBranch?.id;
      const employeeId = query.data?.employeeId ?? bootstrap?.workspaces.identities.employee?.id;
      if (!branchId || !employeeId) {
        throw new Error("Branch and verified employee identity are required for attendance check-in.");
      }
      return mobileApi.post("/api/v1/school/attendance/employees/punch", {
        branchId,
        employeeId,
        attendanceDate: todayDate,
        eventType,
        source: "SELF_PORTAL",
        sourceEventId: createIdempotencyKey("punch"),
      });
    },
    onSuccess: (_res, eventType) => {
      setNotice(
        eventType === "CHECK_IN"
          ? "Check-in confirmed with server timestamp."
          : "Check-out confirmed with server timestamp.",
      );
      void queryClient.invalidateQueries({ queryKey: ["employee-attendance"] });
      void queryClient.invalidateQueries({ queryKey: ["employee-dashboard"] });
    },
    onError: (err) => {
      setNotice(err instanceof MobileApiError || err instanceof Error ? err.message : "Could not record punch.");
    },
  });

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title={t("Attendance")} subtitle={query.data?.shiftName ?? "Employee shift & log"} />}
    >
      <AppCard
        title={`Today (${todayDate})`}
        subtitle="Server-verified timestamp • No background GPS tracking"
      >
        <Text style={{ fontSize: 13, color: colors.text }}>
          Check-In: {todayEntry?.checkInAt ? new Date(todayEntry.checkInAt).toLocaleTimeString() : "Not recorded"} • Check-Out:{" "}
          {todayEntry?.checkOutAt ? new Date(todayEntry.checkOutAt).toLocaleTimeString() : "Not recorded"}
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <AppButton
              label="Check In"
              loading={punchMutation.isPending}
              onPress={() => punchMutation.mutate("CHECK_IN")}
            />
          </View>
          <View style={{ flex: 1 }}>
            <AppButton
              label="Check Out"
              variant="secondary"
              loading={punchMutation.isPending}
              onPress={() => punchMutation.mutate("CHECK_OUT")}
            />
          </View>
        </View>
        {notice ? <Text style={{ fontSize: 12, fontWeight: "600", color: colors.accent }}>{notice}</Text> : null}
      </AppCard>

      <AppCard title="Monthly Attendance History">
        {query.isLoading ? (
          <AppSkeleton lines={4} height={36} />
        ) : query.isError ? (
          <AppErrorState message="Could not load attendance history." onRetry={() => void query.refetch()} />
        ) : (
          <AttendanceCalendar days={query.data?.days ?? []} />
        )}
        <AppButton
          label="Request Attendance Correction"
          variant="outline"
          onPress={() => router.push("/(shared)/requests")}
        />
      </AppCard>
    </AppScreen>
  );
}
