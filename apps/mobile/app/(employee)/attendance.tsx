import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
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
  attendance: {
    days: Array<{
      date: string;
      status: AttendanceDayStatus;
      checkInAt?: string | null;
      checkOutAt?: string | null;
    }>;
  };
}

export default function EmployeeAttendanceScreen() {
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const query = useQuery({
    queryKey: ["employee-attendance", epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<EmployeeAttendancePayload>(
        "/api/v1/school/self-service/employee/attendance",
        { signal },
      ),
  });

  const todayDate = new Date().toISOString().slice(0, 10);
  const days = query.data?.attendance.days ?? [];
  const todayEntry = days.find((day) => day.date === todayDate);

  const punchMutation = useMutation({
    mutationFn: (eventType: "CHECK_IN" | "CHECK_OUT") => {
      const branchId =
        bootstrap?.branch.currentBranch?.id ?? bootstrap?.branch.authorizedBranches?.[0]?.id;
      const employeeId = bootstrap?.workspaces.identities.employee?.id;
      if (!employeeId) {
        throw new Error("A verified employee profile is required.");
      }
      return mobileApi.post("/api/v1/school/attendance/employees/punch", {
        ...(branchId ? { branchId } : {}),
        employeeId,
        attendanceDate: todayDate,
        eventType,
        source: "SELF_PORTAL",
        sourceEventId: createIdempotencyKey("punch"),
      });
    },
    onSuccess: (_res, eventType) => {
      setNotice({
        text: eventType === "CHECK_IN" ? t("Checked in successfully.") : t("Checked out successfully."),
        tone: "success",
      });
      void queryClient.invalidateQueries({ queryKey: ["employee-attendance"] });
      void queryClient.invalidateQueries({ queryKey: ["employee-dashboard"] });
    },
    onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Personal Attendance")} showBack />}
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={`${t("Today")} · ${todayDate}`} />
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
          <AppText variant="body" tabular>
            {t("In")}: {todayEntry?.checkInAt ? new Date(todayEntry.checkInAt).toLocaleTimeString() : "–"} ·{" "}
            {t("Out")}: {todayEntry?.checkOutAt ? new Date(todayEntry.checkOutAt).toLocaleTimeString() : "–"}
          </AppText>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                label={t("Check In")}
                loading={punchMutation.isPending}
                disabled={punchMutation.isPending}
                onPress={() => punchMutation.mutate("CHECK_IN")}
              />
            </View>
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label={t("Check Out")}
                disabled={punchMutation.isPending}
                onPress={() => punchMutation.mutate("CHECK_OUT")}
              />
            </View>
          </View>
        </SurfaceGroup>
      </View>

      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Monthly Record")} />
          <AttendanceCalendar
            days={days.map((d) => ({
              date: d.date,
              status: d.status,
            }))}
          />
        </View>
      )}
    </AppScreen>
  );
}
