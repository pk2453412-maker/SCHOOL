import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AttendanceCalendar, type AttendanceDayStatus } from "@/components/forms/learning-attendance-widgets";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface EmployeeAttendancePayload {
  branchId?: string;
  employeeId?: string;
  shiftName?: string | null;
  days?: Array<{ date: string; status: AttendanceDayStatus; checkInAt?: string | null; checkOutAt?: string | null }>;
}

export default function EmployeeAttendanceScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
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
        throw new Error("Branch and verified employee profile are required.");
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
      setNotice(eventType === "CHECK_IN" ? "Checked in." : "Checked out.");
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
      header={<ScreenHeader title={t("Attendance")} subtitle={query.data?.shiftName ?? undefined} />}
    >
      <Toast message={notice} tone="info" onDismiss={() => setNotice(null)} />

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={`Today · ${todayDate}`} />
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
          <AppText variant="body" tabular>
            In: {todayEntry?.checkInAt ? new Date(todayEntry.checkInAt).toLocaleTimeString() : "–"} · Out:{" "}
            {todayEntry?.checkOutAt ? new Date(todayEntry.checkOutAt).toLocaleTimeString() : "–"}
          </AppText>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                label="Check in"
                compact
                loading={punchMutation.isPending}
                onPress={() => punchMutation.mutate("CHECK_IN")}
              />
            </View>
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label="Check out"
                compact
                loading={punchMutation.isPending}
                onPress={() => punchMutation.mutate("CHECK_OUT")}
              />
            </View>
          </View>
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Monthly register" />
        {query.isLoading ? (
          <ListSkeleton rows={4} />
        ) : query.isError ? (
          <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <AttendanceCalendar days={query.data?.days ?? []} />
        )}
        <SecondaryButton
          label="Request correction"
          onPress={() => router.push("/(shared)/requests")}
        />
      </View>
    </AppScreen>
  );
}
