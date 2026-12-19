import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { submitAttendanceAfterDraftSaved } from "@/features/academics/attendance-submission";
import { useTeacherDashboard } from "@/features/teacher/teacher-queries";
import {
  FastAttendanceRosterRow,
  type MarkAttendanceStatus,
} from "@/features/teacher/teacher-widgets";
import {
  ApiQueryErrorState,
  AppScreen,
  BottomSheet,
  ConfirmationDialog,
  DatePickerField,
  EmptyState,
  FilterChip,
  ListSkeleton,
  MetricTile,
  PrimaryButton,
  ScreenHeader,
  SearchInput,
  SecondaryButton,
  TextInputField,
  Toast,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";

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
    rollNumber?: string | null;
    status: MarkAttendanceStatus;
    remarks?: string | null;
  }>;
}

export default function TeacherAttendanceScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const upsertDraftOperation = useOfflineQueueStore((s) => s.upsertDraftOperation);
  const params = useLocalSearchParams<{ classId?: string; sectionId?: string }>();

  const dashQ = useTeacherDashboard();
  const assignedClasses = useMemo(() => {
    const seen = new Set<string>();
    return (dashQ.data?.assignedClasses ?? []).filter((c) => {
      const key = `${c.academicClassId}:${c.sectionId ?? "all"}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [dashQ.data?.assignedClasses]);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [attendanceDate, setAttendanceDate] = useState(
    dashQ.data?.todayDate ?? new Date().toISOString().slice(0, 10),
  );
  const [searchText, setSearchText] = useState("");
  const [localStatuses, setLocalStatuses] = useState<Record<string, MarkAttendanceStatus>>({});
  const [localRemarks, setLocalRemarks] = useState<Record<string, string>>({});
  const [remarkStudentId, setRemarkStudentId] = useState<string | null>(null);
  const [remarkInput, setRemarkInput] = useState("");
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "warning" | "error" } | null>(
    null,
  );

  useEffect(() => {
    if (dashQ.data?.todayDate && !attendanceDate) {
      setAttendanceDate(dashQ.data.todayDate);
    }
  }, [dashQ.data?.todayDate, attendanceDate]);

  useEffect(() => {
    if (params.classId && assignedClasses.length > 0) {
      const idx = assignedClasses.findIndex(
        (c) =>
          c.academicClassId === params.classId &&
          (!params.sectionId || (c.sectionId ?? "") === params.sectionId),
      );
      if (idx >= 0) setSelectedIdx(idx);
    }
  }, [params.classId, params.sectionId, assignedClasses]);

  const currentClass = assignedClasses[selectedIdx] ?? null;
  const academicSessionId = bootstrap?.academicSession.currentSession?.id;

  const registerQ = useQuery({
    queryKey: [
      "teacher-student-register",
      currentClass?.academicClassId,
      currentClass?.sectionId,
      attendanceDate,
      epoch,
    ],
    enabled: Boolean(currentClass && academicSessionId),
    queryFn: ({ signal }) =>
      mobileApi.get<StudentRegisterPayload>(
        buildQueryPath("/api/v1/school/attendance/students", {
          branchId: currentClass!.branchId,
          academicSessionId,
          academicClassId: currentClass!.academicClassId,
          sectionId: currentClass!.sectionId ?? undefined,
          attendanceDate,
        }),
        { signal },
      ),
  });

  useEffect(() => {
    if (registerQ.data?.roster) {
      const nextSt: Record<string, MarkAttendanceStatus> = {};
      const nextRem: Record<string, string> = {};
      for (const r of registerQ.data.roster) {
        nextSt[r.studentId] = r.status ?? "NOT_MARKED";
        if (r.remarks) nextRem[r.studentId] = r.remarks;
      }
      setLocalStatuses(nextSt);
      setLocalRemarks(nextRem);
    }
  }, [registerQ.data]);

  const roster = registerQ.data?.roster ?? [];
  const filteredRoster = roster.filter((r) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      r.studentName.toLowerCase().includes(q) ||
      r.admissionNumber.toLowerCase().includes(q) ||
      (r.rollNumber ?? "").toLowerCase().includes(q)
    );
  });

  const isLocked = registerQ.data?.session?.submissionState === "FINALIZED";

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let unmarked = 0;
    for (const r of roster) {
      const st = localStatuses[r.studentId] ?? r.status;
      if (st === "PRESENT") present += 1;
      else if (st === "ABSENT") absent += 1;
      else if (st === "LATE" || st === "HALF_DAY") late += 1;
      else if (st === "NOT_MARKED") unmarked += 1;
    }
    return { present, absent, late, unmarked };
  }, [roster, localStatuses]);

  const applyBulkStatus = (target: MarkAttendanceStatus, preserveLeave = true) => {
    const next: Record<string, MarkAttendanceStatus> = { ...localStatuses };
    for (const r of roster) {
      if (preserveLeave && r.status === "APPROVED_LEAVE") {
        next[r.studentId] = "APPROVED_LEAVE";
      } else {
        next[r.studentId] = target;
      }
    }
    setLocalStatuses(next);
  };

  const handleSave = async (submitAfter: boolean) => {
    if (!currentClass || !academicSessionId || roster.length === 0) return;
    setBusy(true);
    setToast(null);
    const payload = {
      branchId: currentClass.branchId,
      academicSessionId,
      academicClassId: currentClass.academicClassId,
      sectionId: currentClass.sectionId ?? null,
      attendanceDate,
      recordingMode: "DAILY_ONLY" as const,
      expectedVersion: registerQ.data?.session?.version ?? undefined,
      entries: roster.map((r) => ({
        studentId: r.studentId,
        studentEnrollmentId: r.studentEnrollmentId,
        status: localStatuses[r.studentId] ?? r.status,
        remarks: localRemarks[r.studentId] || undefined,
      })),
    };

    try {
      const saved = await mobileApi.post<{ session?: { id: string } }>(
        "/api/v1/school/attendance/students/bulk",
        payload,
      );
      if (submitAfter) {
        const sessionId = saved?.session?.id ?? registerQ.data?.session?.id;
        if (!sessionId) throw new Error("Attendance session identifier unavailable.");
        const submitted = await submitAttendanceAfterDraftSaved(
          () => Promise.resolve(sessionId),
          (id) =>
            mobileApi.post("/api/v1/school/attendance/students/submit", {
              sessionId: id,
            }),
        );
        if (!submitted) throw new Error("Attendance session identifier unavailable.");
        setToast({ text: t("Attendance submitted and confirmed by server."), tone: "success" });
      } else {
        setToast({ text: t("Attendance draft saved."), tone: "success" });
      }
      await qc.invalidateQueries({ queryKey: ["teacher-student-register"] });
      await qc.invalidateQueries({ queryKey: ["teacher-dashboard"] });
      await qc.invalidateQueries({ queryKey: ["teacher-att-history"] });
    } catch (err) {
      const schoolId = bootstrap?.school.id;
      const userId = bootstrap?.user.id;
      if (!submitAfter && schoolId && userId) {
        upsertDraftOperation({
          schoolId,
          userId,
          operationType: "TEACHER_ATTENDANCE_DRAFT",
          resourceId: `${currentClass.academicClassId}:${currentClass.sectionId ?? "all"}:${attendanceDate}`,
          payload,
          expectedVersion: registerQ.data?.session?.version ?? 0,
        });
        setToast({
          text: t("Saved offline to pending queue. Retry sync when connected."),
          tone: "warning",
        });
      } else {
        setToast({ text: toConciseErrorMessage(err), tone: "error" });
      }
    } finally {
      setBusy(false);
      setConfirmSubmitOpen(false);
    }
  };

  return (
    <AppScreen
      refreshing={registerQ.isRefetching}
      onRefresh={() => void registerQ.refetch()}
      header={
        <ScreenHeader
          title={t("Mark Attendance")}
          subtitle={currentClass ? `${currentClass.className}${currentClass.sectionName ? ` · ${currentClass.sectionName}` : ""}` : undefined}
        />
      }
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} /> : null}

      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <DatePickerField label={t("Date")} value={attendanceDate} onChange={setAttendanceDate} />
        </View>
        <SecondaryButton
          label={t("History")}
          compact
          onPress={() => router.push("/(teacher)/attendance-history")}
        />
      </View>

      {dashQ.isLoading ? (
        <ListSkeleton rows={4} />
      ) : assignedClasses.length === 0 ? (
        <EmptyState title={t("No assigned classes available for attendance")} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            {assignedClasses.map((cls, idx) => (
              <FilterChip
                key={`${cls.academicClassId}:${cls.sectionId ?? "all"}`}
                label={`${cls.className}${cls.sectionName ? ` ${cls.sectionName}` : ""}`}
                selected={idx === selectedIdx}
                onPress={() => setSelectedIdx(idx)}
              />
            ))}
          </ScrollView>

          {registerQ.isLoading ? (
            <ListSkeleton rows={6} />
          ) : registerQ.isError ? (
            <ApiQueryErrorState error={registerQ.error} onRetry={() => void registerQ.refetch()} />
          ) : roster.length === 0 ? (
            <EmptyState title={t("No eligible students in this class register")} />
          ) : (
            <View style={{ gap: spacing.md }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <View style={{ flex: 1, minWidth: 70 }}>
                  <MetricTile label={t("Present")} value={counts.present} tone="success" />
                </View>
                <View style={{ flex: 1, minWidth: 70 }}>
                  <MetricTile label={t("Absent")} value={counts.absent} tone="error" />
                </View>
                <View style={{ flex: 1, minWidth: 70 }}>
                  <MetricTile label={t("Late")} value={counts.late} tone="warning" />
                </View>
                <View style={{ flex: 1, minWidth: 70 }}>
                  <MetricTile label={t("Unmarked")} value={counts.unmarked} tone="primary" />
                </View>
              </View>

              {!isLocked ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
                  <SecondaryButton label={t("Mark All Present")} compact onPress={() => applyBulkStatus("PRESENT", true)} />
                  <SecondaryButton label={t("Mark All Absent")} compact onPress={() => applyBulkStatus("ABSENT", true)} />
                  <SecondaryButton label={t("Clear All")} compact onPress={() => applyBulkStatus("NOT_MARKED", false)} />
                </ScrollView>
              ) : null}

              <SearchInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder={t("Filter students...")}
              />

              <SurfaceGroup>
                {filteredRoster.map((row, idx, arr) => (
                  <FastAttendanceRosterRow
                    key={row.studentId}
                    studentName={row.studentName}
                    admissionNumber={row.admissionNumber}
                    rollNumber={row.rollNumber}
                    status={localStatuses[row.studentId] ?? row.status}
                    locked={isLocked}
                    isLast={idx === arr.length - 1}
                    onSelectStatus={(st) =>
                      setLocalStatuses((prev) => ({ ...prev, [row.studentId]: st }))
                    }
                    onOpenRemark={() => {
                      setRemarkStudentId(row.studentId);
                      setRemarkInput(localRemarks[row.studentId] ?? "");
                    }}
                  />
                ))}
              </SurfaceGroup>

              {!isLocked ? (
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <SecondaryButton
                      label={busy ? t("Saving...") : t("Save Draft")}
                      disabled={busy}
                      onPress={() => void handleSave(false)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton
                      label={t("Submit Register")}
                      disabled={busy}
                      onPress={() => setConfirmSubmitOpen(true)}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          )}
        </View>
      )}

      <ConfirmationDialog
        visible={confirmSubmitOpen}
        title={t("Submit attendance register?")}
        message={`${t("Present")}: ${counts.present} · ${t("Absent")}: ${counts.absent} · ${t("Late")}: ${counts.late} · ${t("Unmarked")}: ${counts.unmarked}`}
        confirmLabel={t("Submit")}
        busy={busy}
        onCancel={() => setConfirmSubmitOpen(false)}
        onConfirm={() => void handleSave(true)}
      />

      <BottomSheet
        visible={Boolean(remarkStudentId)}
        title={t("Student Attendance Remark")}
        onClose={() => setRemarkStudentId(null)}
      >
        <TextInputField
          label={t("Remark")}
          value={remarkInput}
          onChangeText={setRemarkInput}
          placeholder={t("Optional note (e.g., medical late arrival)")}
        />
        <PrimaryButton
          label={t("Save Note")}
          onPress={() => {
            if (remarkStudentId) {
              setLocalRemarks((prev) => ({ ...prev, [remarkStudentId]: remarkInput.trim() }));
            }
            setRemarkStudentId(null);
          }}
        />
      </BottomSheet>
    </AppScreen>
  );
}
