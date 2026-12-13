import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AttendanceRegister } from "@/components/forms/learning-attendance-widgets";
import { AppButton, AppCard, AppHeader, AppInput, AppModal, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { useAppTheme } from "@/theme/ThemeProvider";
import type { TeacherDashboardPayload } from "./index";

type AttendanceStatus =
  | "NOT_MARKED"
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "HALF_DAY"
  | "APPROVED_LEAVE"
  | "EXCUSED_ABSENCE"
  | "NOT_REQUIRED";

interface StudentRegisterPayload {
  session: {
    id: string;
    submissionState: string;
    version?: number;
  } | null;
  roster: Array<{
    studentId: string;
    studentEnrollmentId: string;
    studentName: string;
    admissionNumber: string;
    status: AttendanceStatus;
  }>;
}

export default function TeacherAttendanceScreen() {
  const queryClient = useQueryClient();
  const { colors, radius } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const upsertDraftOperation = useOfflineQueueStore((s) => s.upsertDraftOperation);
  const params = useLocalSearchParams<{ branchId?: string; classId?: string; sectionId?: string }>();

  const teacherDash = useQuery({
    queryKey: ["teacher-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TeacherDashboardPayload>(MOBILE_ENDPOINTS.dashboard("teacher")),
  });

  const assignedClasses = teacherDash.data?.assignedClasses ?? [];
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [search, setSearch] = useState("");
  const [localStatuses, setLocalStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [confirmSubmitVisible, setConfirmSubmitVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (params.classId && assignedClasses.length > 0) {
      const idx = assignedClasses.findIndex(
        (c) =>
          c.academicClassId === params.classId &&
          (!params.sectionId || c.sectionId === params.sectionId),
      );
      if (idx >= 0) setSelectedIndex(idx);
    }
  }, [params.classId, params.sectionId, assignedClasses]);

  const currentClass = assignedClasses[selectedIndex] ?? null;
  const academicSessionId = bootstrap?.academicSession.currentSession?.id;
  const todayDate = new Date().toISOString().slice(0, 10);

  const registerQuery = useQuery({
    queryKey: [
      "teacher-student-register",
      currentClass?.academicClassId,
      currentClass?.sectionId,
      todayDate,
      epoch,
    ],
    queryFn: () =>
      mobileApi.get<StudentRegisterPayload>(
        buildQueryPath("/api/v1/school/attendance/students", {
          branchId: currentClass!.branchId,
          academicSessionId,
          academicClassId: currentClass!.academicClassId,
          sectionId: currentClass!.sectionId,
          attendanceDate: todayDate,
        }),
      ),
    enabled: Boolean(currentClass && academicSessionId),
  });

  useEffect(() => {
    if (registerQuery.data?.roster) {
      const next: Record<string, AttendanceStatus> = {};
      for (const r of registerQuery.data.roster) {
        next[r.studentId] = r.status;
      }
      setLocalStatuses(next);
    }
  }, [registerQuery.data]);

  const roster = registerQuery.data?.roster ?? [];
  const finalized = registerQuery.data?.session?.submissionState === "FINALIZED";

  const rows = roster
    .map((r) => ({ ...r, status: localStatuses[r.studentId] ?? r.status }))
    .filter((r) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.admissionNumber.toLowerCase().includes(q)
      );
    });

  const presentCount = roster.filter((r) => (localStatuses[r.studentId] ?? r.status) === "PRESENT").length;
  const absentCount = roster.filter((r) => (localStatuses[r.studentId] ?? r.status) === "ABSENT").length;
  const lateCount = roster.filter((r) => (localStatuses[r.studentId] ?? r.status) === "LATE").length;
  const unmarkedCount = roster.filter((r) => (localStatuses[r.studentId] ?? r.status) === "NOT_MARKED").length;

  const markRemainingPresent = () => {
    setLocalStatuses((prev) => {
      const next = { ...prev };
      for (const r of roster) {
        if ((next[r.studentId] ?? r.status) === "NOT_MARKED") {
          next[r.studentId] = "PRESENT";
        }
      }
      return next;
    });
  };

  const handleSaveDraft = async () => {
    if (!currentClass || !bootstrap || !academicSessionId) return;
    setBusy(true);
    setStatusMessage(null);
    const records = roster.map((r) => ({
      studentId: r.studentId,
      studentEnrollmentId: r.studentEnrollmentId,
      status: localStatuses[r.studentId] ?? r.status,
    }));

    try {
      await mobileApi.post("/api/v1/school/attendance/students/bulk", {
        branchId: currentClass.branchId,
        academicSessionId,
        academicClassId: currentClass.academicClassId,
        sectionId: currentClass.sectionId,
        attendanceDate: todayDate,
        source: "MANUAL_TEACHER",
        submitImmediately: false,
        records,
      });
      setStatusMessage("Attendance draft saved on server.");
      await queryClient.invalidateQueries({ queryKey: ["teacher-student-register"] });
    } catch (err) {
      if (
        err instanceof MobileApiError &&
        err.code === "NETWORK_UNREACHABLE" &&
        bootstrap.capabilities.mobilePolicy.offlineDraftsEnabled
      ) {
        upsertDraftOperation({
          userId: bootstrap.user.id,
          schoolId: bootstrap.school.id,
          operationType: "TEACHER_ATTENDANCE_DRAFT",
          resourceId: registerQuery.data?.session?.id ?? currentClass.academicClassId,
          expectedVersion: registerQuery.data?.session?.version ?? 1,
          readyToSync: true,
          payload: {
            branchId: currentClass.branchId,
            academicSessionId,
            academicClassId: currentClass.academicClassId,
            sectionId: currentClass.sectionId,
            attendanceDate: todayDate,
            records,
          },
        });
        setStatusMessage("Saved locally to offline sync queue (not finalized until synced & submitted online).");
      } else {
        setStatusMessage(err instanceof Error ? err.message : "Could not save draft.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSubmit = async () => {
    if (!registerQuery.data?.session?.id) {
      setStatusMessage("Save the register draft first so a server session exists.");
      setConfirmSubmitVisible(false);
      return;
    }
    setBusy(true);
    try {
      await handleSaveDraft();
      await mobileApi.post("/api/v1/school/attendance/students/submit", {
        sessionId: registerQuery.data.session.id,
        action: "SUBMIT",
      });
      setStatusMessage("Attendance session submitted for school review.");
      setConfirmSubmitVisible(false);
      await queryClient.invalidateQueries({ queryKey: ["teacher-student-register"] });
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Attendance submission failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen
      refreshing={registerQuery.isRefetching}
      onRefresh={() => void registerQuery.refetch()}
      header={
        <AppHeader
          title={t("Attendance")}
          subtitle={`${todayDate}${finalized ? " • FINALIZED" : ""}`}
        />
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {assignedClasses.map((cls, idx) => {
          const active = idx === selectedIndex;
          return (
            <Pressable
              key={cls.id}
              onPress={() => setSelectedIndex(idx)}
              style={{
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.border,
                backgroundColor: active ? colors.accent : colors.card,
                borderRadius: radius.pill,
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: active ? colors.accentForeground : colors.text }}>
                {cls.className}
                {cls.sectionName ? `-${cls.sectionName}` : ""}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {statusMessage ? (
        <Text style={{ fontSize: 13, fontWeight: "600", color: colors.accent }}>{statusMessage}</Text>
      ) : null}

      {!currentClass ? (
        <AppEmptyState
          title="No assigned classes"
          description="Only classes mapped to your teaching profile can be marked."
        />
      ) : registerQuery.isLoading ? (
        <AppSkeleton lines={6} height={46} />
      ) : registerQuery.isError ? (
        <AppErrorState
          message="Could not load student roster for attendance."
          onRetry={() => void registerQuery.refetch()}
        />
      ) : (
        <View style={{ gap: 12 }}>
          <AppCard
            title="Review Totals"
            subtitle={`Present: ${presentCount} • Absent: ${absentCount} • Late: ${lateCount} • Unmarked: ${unmarkedCount}`}
          >
            <AppInput
              value={search}
              onChangeText={setSearch}
              placeholder="Filter student name or admission #"
            />
            {!finalized ? (
              <AppButton
                label="Bulk Mark Remaining Present"
                variant="secondary"
                onPress={markRemainingPresent}
              />
            ) : (
              <Text style={{ fontSize: 12, color: colors.danger, fontWeight: "600" }}>
                This session is finalized and protected from mobile modifications.
              </Text>
            )}
          </AppCard>

          <AttendanceRegister
            rows={rows}
            finalized={finalized}
            onChangeStatus={(studentId, next) =>
              setLocalStatuses((prev) => ({ ...prev, [studentId]: next }))
            }
          />

          {!finalized ? (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <AppButton label="Save Draft" variant="secondary" onPress={handleSaveDraft} loading={busy} />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Submit Register"
                  onPress={() => setConfirmSubmitVisible(true)}
                  disabled={busy}
                />
              </View>
            </View>
          ) : null}
        </View>
      )}

      <AppModal
        visible={confirmSubmitVisible}
        title="Confirm Attendance Submission"
        onClose={() => setConfirmSubmitVisible(false)}
      >
        <Text style={{ fontSize: 14, color: colors.text }}>
          Present: {presentCount} | Absent: {absentCount} | Late: {lateCount} | Unmarked: {unmarkedCount}
        </Text>
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          Verify counts carefully before submitting to school records.
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <AppButton
              label="Review Again"
              variant="outline"
              onPress={() => setConfirmSubmitVisible(false)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <AppButton label="Confirm Submit" onPress={handleConfirmSubmit} loading={busy} />
          </View>
        </View>
      </AppModal>
    </AppScreen>
  );
}
