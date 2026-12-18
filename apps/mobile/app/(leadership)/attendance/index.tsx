import React, { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ListRow,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface AttendanceDashboardRes {
  targetDate: string;
  studentAttendance?: {
    totalRecords?: number;
    presentCount?: number;
    absentCount?: number;
    percentage?: { value?: number | null };
  };
  staffAttendance?: {
    totalRecords?: number;
    presentCount?: number;
    absentCount?: number;
  };
  pendingCorrections?: number;
  pendingLeaves?: number;
}

interface ClassOption {
  id: string;
  name: string;
  branch_id: string;
  academic_session_id: string;
}

interface StudentRosterRes {
  isHoliday: boolean;
  summary: {
    totalEligible: number;
    markedCount: number;
    unmarkedCount: number;
    presentCount: number;
    absentCount: number;
  };
  session: { id: string; submissionState: string } | null;
  roster: Array<{
    studentId: string;
    studentEnrollmentId: string;
    admissionNumber: string;
    studentName: string;
    rollNumber: string | null;
    status: string;
  }>;
}

interface EmployeeRegisterRes {
  attendanceDate: string;
  totalEmployees: number;
  incompleteCheckoutCount: number;
  rows: Array<{
    employeeId: string;
    employeeCode: string;
    displayName: string;
    isTeacher: boolean;
    status: string;
    lateMinutes: number;
  }>;
}

export default function LeadershipAttendanceScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? bootstrap?.branch.authorizedBranches[0]?.id;
  const sessionId =
    bootstrap?.academicSession.currentSession?.id ?? bootstrap?.academicSession.availableSessions[0]?.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [tab, setTab] = useState<"STUDENTS" | "EMPLOYEES">("STUDENTS");
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [draftStatuses, setDraftStatuses] = useState<
    Record<string, "PRESENT" | "ABSENT" | "LATE" | "EXCUSED" | undefined>
  >({});
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const summaryQ = useQuery({
    queryKey: ["leadership-att-dash", schoolId, branchId ?? "ALL", todayIso, epoch],
    queryFn: () =>
      mobileApi.get<AttendanceDashboardRes>(
        buildQueryPath("/api/v1/school/attendance/dashboard", { date: todayIso }),
      ),
    enabled: caps.canViewAttendance,
  });

  const classesQ = useQuery({
    queryKey: ["leadership-att-classes", schoolId, branchId ?? "ALL", sessionId ?? "NONE", epoch],
    queryFn: () => mobileApi.get<ClassOption[]>("/api/v1/school/academics/classes"),
    enabled: caps.canViewAttendance && tab === "STUDENTS",
  });

  useEffect(() => {
    const firstId = classesQ.data?.[0]?.id ?? null;
    if (firstId && (!selectedClassId || !classesQ.data?.some((c) => c.id === selectedClassId))) {
      setSelectedClassId(firstId);
    }
  }, [classesQ.data, selectedClassId]);

  const activeClass = classesQ.data?.find((c) => c.id === selectedClassId) ?? classesQ.data?.[0];

  const studentRosterQ = useQuery({
    queryKey: ["leadership-stu-register", schoolId, activeClass?.id ?? "NONE", todayIso, epoch],
    queryFn: () =>
      mobileApi.get<StudentRosterRes>(
        buildQueryPath("/api/v1/school/attendance/students", {
          branchId: activeClass!.branch_id,
          academicSessionId: activeClass!.academic_session_id,
          academicClassId: activeClass!.id,
          attendanceDate: todayIso,
        }),
      ),
    enabled: caps.canViewAttendance && tab === "STUDENTS" && Boolean(activeClass?.id),
  });

  const employeeRegisterQ = useQuery({
    queryKey: ["leadership-emp-register", schoolId, branchId ?? "ALL", todayIso, epoch],
    queryFn: () =>
      mobileApi.get<EmployeeRegisterRes>(
        buildQueryPath("/api/v1/school/attendance/employees", { date: todayIso }),
      ),
    enabled: caps.canViewAttendance && tab === "EMPLOYEES",
  });

  const saveM = useMutation({
    mutationFn: async (submitImmediately: boolean) => {
      if (!activeClass || !studentRosterQ.data?.roster.length) {
        throw new Error("No eligible student roster loaded.");
      }
      const records = studentRosterQ.data.roster.map((r) => {
        const chosen =
          draftStatuses[r.studentId] ??
          (r.status === "PRESENT" || r.status === "ABSENT" || r.status === "LATE" || r.status === "EXCUSED"
            ? r.status
            : "PRESENT");
        return {
          studentId: r.studentId,
          studentEnrollmentId: r.studentEnrollmentId,
          status: chosen,
          lateMinutes: chosen === "LATE" ? 10 : 0,
        };
      });
      return mobileApi.post("/api/v1/school/attendance/students/bulk", {
        branchId: activeClass.branch_id,
        academicSessionId: activeClass.academic_session_id,
        academicClassId: activeClass.id,
        attendanceDate: todayIso,
        source: "MANUAL_TEACHER",
        submitImmediately,
        records,
      });
    },
    onSuccess: (_res, submitImmediately) => {
      setNotice({
        text: submitImmediately ? "Attendance submitted." : "Attendance saved.",
        tone: "success",
      });
      void queryClient.invalidateQueries({ queryKey: ["leadership-stu-register"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-att-dash"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-dashboard"] });
    },
    onError: (err) => {
      setNotice({ text: t(toConciseErrorMessage(err, "Could not save attendance.")), tone: "error" });
    },
  });

  if (!caps.canViewAttendance) {
    return (
      <AppScreen header={<AppHeader title={t("Attendance")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const sAtt = summaryQ.data?.studentAttendance;
  const stAtt = summaryQ.data?.staffAttendance;
  const pct =
    typeof sAtt?.percentage?.value === "number" ? `${Math.round(sAtt.percentage.value)}%` : "—";

  const cycleStatus = (studentId: string, currentRaw: string) => {
    const order = ["PRESENT", "ABSENT", "LATE", "EXCUSED"] as const;
    const curr =
      draftStatuses[studentId] ??
      (order.includes(currentRaw as (typeof order)[number]) ? (currentRaw as (typeof order)[number]) : "PRESENT");
    const next = order[(order.indexOf(curr) + 1) % order.length]!;
    setDraftStatuses((prev) => ({ ...prev, [studentId]: next }));
  };

  return (
    <AppScreen
      refreshing={summaryQ.isRefetching || studentRosterQ.isRefetching || employeeRegisterQ.isRefetching}
      onRefresh={() => {
        void summaryQ.refetch();
        if (tab === "STUDENTS") void studentRosterQ.refetch();
        else void employeeRegisterQ.refetch();
      }}
      header={<AppHeader title={t("Attendance")} subtitle={todayIso} showBack />}
    >
      <LeadershipContextBar />

      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <MetricTile
            label={t("Students")}
            value={pct}
            hint={`${sAtt?.presentCount ?? 0} present / ${sAtt?.absentCount ?? 0} absent`}
            tone="success"
          />
        </View>
        <View style={{ flex: 1 }}>
          <MetricTile
            label={t("Staff")}
            value={`${stAtt?.presentCount ?? 0}/${stAtt?.totalRecords ?? 0}`}
            hint={`${summaryQ.data?.pendingCorrections ?? 0} correction(s)`}
          />
        </View>
      </View>

      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "STUDENTS", label: t("Students") },
          { value: "EMPLOYEES", label: t("Employees") },
        ]}
      />

      {tab === "STUDENTS" ? (
        <View style={{ gap: spacing.md }}>
          {(classesQ.data?.length ?? 0) > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
              {classesQ.data!.map((cls) => (
                <FilterChip
                  key={cls.id}
                  label={cls.name}
                  selected={cls.id === activeClass?.id}
                  onPress={() => {
                    setSelectedClassId(cls.id);
                    setDraftStatuses({});
                  }}
                />
              ))}
            </ScrollView>
          ) : null}

          {studentRosterQ.isLoading ? (
            <DirectorySkeleton rows={5} />
          ) : studentRosterQ.isError ? (
            <ApiQueryErrorState
              error={studentRosterQ.error}
              onRetry={() => void studentRosterQ.refetch()}
              onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
            />
          ) : !studentRosterQ.data || studentRosterQ.data.roster.length === 0 ? (
            <EmptyState title="No enrolled students in selected class" />
          ) : (
            <View style={{ gap: spacing.md }}>
              <SectionHeader
                title={`Roster (${studentRosterQ.data.summary.markedCount}/${studentRosterQ.data.summary.totalEligible} marked)`}
              />
              <SurfaceGroup>
                {studentRosterQ.data.roster.map((stu, idx, arr) => {
                  const status: string = draftStatuses[stu.studentId] ?? stu.status;
                  return (
                    <ListRow
                      key={stu.studentId}
                      title={stu.studentName}
                      subtitle={`${stu.admissionNumber}${stu.rollNumber ? ` • Roll ${stu.rollNumber}` : ""}`}
                      trailing={
                        <StatusIndicator
                          label={status}
                          tone={
                            status === "PRESENT" || status === "APPROVED_LEAVE"
                              ? "success"
                              : status === "ABSENT"
                                ? "error"
                                : status === "LATE"
                                  ? "warning"
                                  : "neutral"
                          }
                        />
                      }
                      showDivider={idx < arr.length - 1}
                      onPress={
                        caps.canMarkAttendance ? () => cycleStatus(stu.studentId, stu.status) : undefined
                      }
                    />
                  );
                })}
              </SurfaceGroup>

              {caps.canMarkAttendance ? (
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={t("Save Draft")}
                      variant="outline"
                      loading={saveM.isPending}
                      disabled={saveM.isPending}
                      onPress={() => saveM.mutate(false)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={t("Submit")}
                      loading={saveM.isPending}
                      disabled={saveM.isPending}
                      onPress={() => saveM.mutate(true)}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          )}
        </View>
      ) : employeeRegisterQ.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : employeeRegisterQ.isError ? (
        <ApiQueryErrorState
          error={employeeRegisterQ.error}
          onRetry={() => void employeeRegisterQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : !employeeRegisterQ.data || employeeRegisterQ.data.rows.length === 0 ? (
        <EmptyState title="No employee attendance records" />
      ) : (
        <SurfaceGroup>
          {employeeRegisterQ.data.rows.map((emp, idx, arr) => (
            <ListRow
              key={emp.employeeId}
              title={emp.displayName}
              subtitle={`${emp.employeeCode} • ${emp.isTeacher ? "Faculty" : "Staff"}`}
              trailing={
                <StatusIndicator
                  label={emp.status}
                  tone={
                    emp.status === "PRESENT"
                      ? "success"
                      : emp.status === "ABSENT"
                        ? "error"
                        : emp.status === "LATE" || emp.status === "ON_LEAVE"
                          ? "warning"
                          : "neutral"
                  }
                />
              }
              showDivider={idx < arr.length - 1}
              onPress={() =>
                router.push({ pathname: "/(leadership)/employees/[id]", params: { id: emp.employeeId } } as never)
              }
            />
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
