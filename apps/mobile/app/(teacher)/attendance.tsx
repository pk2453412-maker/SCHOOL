import React, { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AttendanceRegister } from "@/components/forms/learning-attendance-widgets";
import { submitAttendanceAfterDraftSaved } from "@/features/academics/attendance-submission";
import {
  ApiQueryErrorState,
  AppScreen,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ListSkeleton,
  MetricTile,
  PrimaryButton,
  ScreenHeader,
  SearchInput,
  SecondaryButton,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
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
  const { spacing } = useAppTheme();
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

  const persistDraft = async (): Promise<string | null> => {
    if (!currentClass || !bootstrap || !academicSessionId) {
      setStatusMessage("Select an assigned class before saving attendance.");
      return null;
    }
    const records = roster.map((r) => ({
      studentId: r.studentId,
      studentEnrollmentId: r.studentEnrollmentId,
      status: localStatuses[r.studentId] ?? r.status,
    }));

    try {
      const saved = await mobileApi.post<{ session: { id: string } }>("/api/v1/school/attendance/students/bulk", {
        branchId: currentClass.branchId,
        academicSessionId,
        academicClassId: currentClass.academicClassId,
        sectionId: currentClass.sectionId,
        attendanceDate: todayDate,
        source: "MANUAL_TEACHER",
        submitImmediately: false,
        records,
      });
      await queryClient.invalidateQueries({ queryKey: ["teacher-student-register"] });
      setStatusMessage("Draft saved.");
      return saved.session.id;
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
        setStatusMessage("Saved to offline queue.");
        return null;
      } else {
        setStatusMessage(err instanceof Error ? err.message : "Could not save draft.");
        return null;
      }
    }
  };

  const handleSaveDraft = async () => {
    setBusy(true);
    setStatusMessage(null);
    try {
      await persistDraft();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSubmit = async () => {
    setBusy(true);
    setStatusMessage(null);
    try {
      const didSubmit = await submitAttendanceAfterDraftSaved(
        persistDraft,
        async (sessionId) => {
          await mobileApi.post("/api/v1/school/attendance/students/submit", {
            sessionId,
            action: "SUBMIT",
          });
        },
      );
      if (!didSubmit) {
        setConfirmSubmitVisible(false);
        return;
      }
      setStatusMessage("Attendance submitted.");
      setConfirmSubmitVisible(false);
      await queryClient.invalidateQueries({ queryKey: ["teacher-student-register"] });
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen
      refreshing={registerQuery.isRefetching}
      onRefresh={() => void registerQuery.refetch()}
      header={
        <ScreenHeader
          title={t("Attendance")}
          subtitle={`${todayDate}${finalized ? " · Finalized" : ""}`}
        />
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {assignedClasses.map((cls, idx) => (
          <FilterChip
            key={cls.id}
            label={`${cls.className}${cls.sectionName ? `–${cls.sectionName}` : ""}`}
            selected={idx === selectedIndex}
            onPress={() => setSelectedIndex(idx)}
          />
        ))}
      </ScrollView>

      <Toast message={statusMessage} tone="info" onDismiss={() => setStatusMessage(null)} />

      {!currentClass ? (
        <EmptyState title="No assigned classes" />
      ) : registerQuery.isLoading ? (
        <ListSkeleton rows={6} />
      ) : registerQuery.isError ? (
        <ApiQueryErrorState error={registerQuery.error} onRetry={() => void registerQuery.refetch()} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile label="Present" value={presentCount} tone="success" />
            <MetricTile label="Absent" value={absentCount} tone="error" />
            <MetricTile label="Late" value={lateCount} tone="warning" />
            <MetricTile label="Unmarked" value={unmarkedCount} />
          </View>

          <SearchInput
            value={search}
            onChangeText={setSearch}
            placeholder="Filter student or admission #"
          />

          {!finalized ? (
            <SecondaryButton
              label="Mark remaining present"
              compact
              onPress={markRemainingPresent}
            />
          ) : null}

          <AttendanceRegister
            rows={rows}
            finalized={finalized}
            onChangeStatus={(studentId, next) =>
              setLocalStatuses((prev) => ({ ...prev, [studentId]: next }))
            }
          />

          {!finalized ? (
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <SecondaryButton label="Save draft" onPress={() => void handleSaveDraft()} loading={busy} />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label="Submit"
                  onPress={() => setConfirmSubmitVisible(true)}
                  disabled={busy || roster.length === 0}
                />
              </View>
            </View>
          ) : null}
        </View>
      )}

      <ConfirmationDialog
        visible={confirmSubmitVisible}
        title="Submit attendance register?"
        message={`Present: ${presentCount} · Absent: ${absentCount} · Late: ${lateCount} · Unmarked: ${unmarkedCount}`}
        confirmLabel="Submit"
        busy={busy}
        onCancel={() => setConfirmSubmitVisible(false)}
        onConfirm={() => void handleConfirmSubmit()}
      />
    </AppScreen>
  );
}
