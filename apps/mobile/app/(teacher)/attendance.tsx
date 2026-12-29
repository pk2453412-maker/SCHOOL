import React, { useEffect, useMemo, useRef, useState } from "react";
import * as ReactNativeNs from "react-native";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  classifyAttendanceSaveError,
  computeRegisterStatusCounts,
} from "@/features/academics/attendance-submission";
import {
  useInvalidateTeacherAttendance,
  useTeacherClasses,
  useTeacherDailyRegister,
  useTeacherDashboard,
  useTeacherPeriodRegister,
  useTeacherSchedule,
} from "@/features/teacher/teacher-queries";
import type { StudentAttendanceRosterEntry } from "@/features/teacher/teacher-types";
import {
  FastAttendanceRosterRow,
  type MarkAttendanceStatus,
} from "@/features/teacher/teacher-widgets";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  DatePickerField,
  EmptyState,
  FilterChip,
  ListSkeleton,
  PrimaryButton,
  ProgressIndicator,
  ScreenHeader,
  SearchInput,
  SecondaryButton,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";

interface LocalRowEdit {
  status: MarkAttendanceStatus;
  lateMinutes: number;
  remarks: string;
}

interface PendingSwitchAction {
  label: string;
  apply: () => void;
}

export default function TeacherAttendanceScreen() {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const upsertDraftOperation = useOfflineQueueStore((s) => s.upsertDraftOperation);
  const queuedOpsCount = useOfflineQueueStore(
    (s) =>
      s.operations.filter(
        (op) =>
          bootstrap &&
          op.userId === bootstrap.user.id &&
          op.schoolId === bootstrap.school.id &&
          (op.status === "LOCAL_DRAFT" || op.status === "PENDING_SYNC"),
      ).length,
  );
  const params = useLocalSearchParams<{
    classId?: string;
    sectionId?: string;
    date?: string;
  }>();

  const dashQ = useTeacherDashboard();
  const classesQ = useTeacherClasses({ includeStudents: false });
  const invalidateAttendance = useInvalidateTeacherAttendance();

  const classList = useMemo(() => {
    const items = classesQ.data?.classes ?? [];
    if (items.length > 0) {
      return items.map((c) => ({
        academicClassId: c.academicClassId,
        className: c.className,
        sectionId: c.sectionId,
        sectionName: c.sectionName,
        branchId: c.branchId,
        academicSessionId: c.academicSessionId,
      }));
    }
    const seen = new Set<string>();
    return (dashQ.data?.assignedClasses ?? [])
      .filter((c) => {
        const key = `${c.academicClassId}:${c.sectionId ?? "all"}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((c) => ({
        academicClassId: c.academicClassId,
        className: c.className,
        sectionId: c.sectionId ?? null,
        sectionName: c.sectionName ?? null,
        branchId: bootstrap?.branch.currentBranch?.id ?? "",
        academicSessionId: bootstrap?.academicSession.currentSession?.id ?? "",
      }));
  }, [
    classesQ.data?.classes,
    dashQ.data?.assignedClasses,
    bootstrap?.branch.currentBranch?.id,
    bootstrap?.academicSession.currentSession?.id,
  ]);

  const [selectedClassKey, setSelectedClassKey] = useState<string>("");
  const [invalidScopeMsg, setInvalidScopeMsg] = useState<string | null>(null);
  const manualDateRef = useRef<boolean>(Boolean(params.date));
  const [attendanceDate, setAttendanceDate] = useState<string>(params.date || "");
  const [recordingMode, setRecordingMode] = useState<"DAILY" | "PERIOD">("DAILY");
  const [selectedPeriodEntryId, setSelectedPeriodEntryId] = useState<string>("");

  // Sync school timezone date once without overwriting user selections
  const schoolTodayDate =
    classesQ.data?.context.todayDate ?? dashQ.data?.todayDate ?? "";

  useEffect(() => {
    if (!manualDateRef.current && schoolTodayDate && !attendanceDate) {
      setAttendanceDate(schoolTodayDate);
    }
  }, [schoolTodayDate, attendanceDate]);

  useEffect(() => {
    if (params.date) {
      manualDateRef.current = true;
      setAttendanceDate(params.date);
    }
  }, [params.date]);

  useEffect(() => {
    if (classList.length === 0) return;
    if (params.classId) {
      const exact = classList.find(
        (c) =>
          c.academicClassId === params.classId &&
          (!params.sectionId || c.sectionId === params.sectionId),
      );
      if (exact) {
        setSelectedClassKey(`${exact.academicClassId}:${exact.sectionId ?? "all"}`);
        setInvalidScopeMsg(null);
      } else {
        setInvalidScopeMsg("This class or section is not assigned to you in this session.");
      }
      return;
    }
    setInvalidScopeMsg(null);
    if (
      !selectedClassKey ||
      !classList.some((c) => `${c.academicClassId}:${c.sectionId ?? "all"}` === selectedClassKey)
    ) {
      const first = classList[0]!;
      setSelectedClassKey(`${first.academicClassId}:${first.sectionId ?? "all"}`);
    }
  }, [classList, params.classId, params.sectionId, selectedClassKey]);

  const activeClass = useMemo(
    () =>
      classList.find((c) => `${c.academicClassId}:${c.sectionId ?? "all"}` === selectedClassKey) ??
      null,
    [classList, selectedClassKey],
  );

  const [canFetchPeriodSchedule, setCanFetchPeriodSchedule] = useState(false);
  const scheduleQ = useTeacherSchedule(attendanceDate || undefined, {
    enabled: canFetchPeriodSchedule && Boolean(attendanceDate),
  });
  const matchingPeriods = useMemo(() => {
    if (!scheduleQ.data || !activeClass) return [];
    return (scheduleQ.data.todayPeriods ?? []).filter(
      (p) =>
        p.academicClassId === activeClass.academicClassId &&
        (!activeClass.sectionId || !p.sectionId || p.sectionId === activeClass.sectionId) &&
        p.kind !== "CANCELLED" &&
        p.kind !== "REASSIGNED" &&
        !p.isReassignedAway,
    );
  }, [scheduleQ.data, activeClass]);

  useEffect(() => {
    if (recordingMode === "PERIOD") {
      if (selectedPeriodEntryId && matchingPeriods.some((p) => p.id === selectedPeriodEntryId)) {
        return;
      }
      setSelectedPeriodEntryId(matchingPeriods[0]?.id ?? "");
    }
  }, [recordingMode, matchingPeriods, selectedPeriodEntryId]);

  const dailyRegQ = useTeacherDailyRegister({
    branchId: activeClass?.branchId,
    academicSessionId: activeClass?.academicSessionId,
    academicClassId: activeClass?.academicClassId,
    sectionId: activeClass?.sectionId,
    attendanceDate: attendanceDate || undefined,
  });

  const periodRegQ = useTeacherPeriodRegister({
    branchId: activeClass?.branchId,
    academicSessionId: activeClass?.academicSessionId,
    academicClassId: activeClass?.academicClassId,
    sectionId: activeClass?.sectionId,
    timetableEntryId: recordingMode === "PERIOD" ? selectedPeriodEntryId : undefined,
    attendanceDate: attendanceDate || undefined,
  });

  useEffect(() => {
    const method = dailyRegQ.data?.policy?.recordingMethod;
    if (
      method === "PERIOD_ONLY" ||
      method === "DAILY_AND_PERIOD" ||
      method === "POLICY_DERIVED_FROM_PERIODS"
    ) {
      setCanFetchPeriodSchedule(true);
    }
    if (method === "PERIOD_ONLY") {
      setRecordingMode("PERIOD");
    }
  }, [dailyRegQ.data?.policy?.recordingMethod]);

  const registerQ = recordingMode === "PERIOD" ? periodRegQ : dailyRegQ;
  const register = registerQ.data;

  // Dirty-state isolated from React Query refetches (P0-10 fix)
  const [dirtyEdits, setDirtyEdits] = useState<Record<string, LocalRowEdit>>({});
  const [undoStack, setUndoStack] = useState<Array<Record<string, LocalRowEdit | undefined>>>([]);
  const dirtyCount = Object.keys(dirtyEdits).length;

  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Sheets & Modals
  const [remarkTarget, setRemarkTarget] = useState<StudentAttendanceRosterEntry | null>(null);
  const [remarkInput, setRemarkInput] = useState("");
  const [lateTarget, setLateTarget] = useState<StudentAttendanceRosterEntry | null>(null);
  const [lateInput, setLateInput] = useState("10");
  const [correctionTarget, setCorrectionTarget] = useState<StudentAttendanceRosterEntry | null>(null);
  const [corrStatus, setCorrStatus] = useState<MarkAttendanceStatus>("PRESENT");
  const [corrReason, setCorrReason] = useState("");
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [confirmMarkAllOpen, setConfirmMarkAllOpen] = useState(false);
  const [pendingSwitch, setPendingSwitch] = useState<PendingSwitchAction | null>(null);
  const [conflictState, setConflictState] = useState<{
    message: string;
    serverVersion: number | null;
    submissionState: string | null;
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "warning" | "error" | "info" } | null>(
    null,
  );

  // Android hardware BackHandler dirty-state guard
  useEffect(() => {
    if (Platform.OS !== "android" || !("BackHandler" in ReactNativeNs)) {
      return;
    }
    const bh = (
      ReactNativeNs as unknown as {
        BackHandler?: {
          addEventListener?: (event: string, cb: () => boolean) => { remove: () => void };
        };
      }
    ).BackHandler;
    if (!bh?.addEventListener) return;
    const sub = bh.addEventListener("hardwareBackPress", () => {
      if (dirtyCount > 0) {
        setPendingSwitch({
          label: "leave this register",
          apply: () => router.back(),
        });
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [dirtyCount, router]);

  const submissionState = register?.session?.submissionState ?? "DRAFT";
  const isLocked =
    Boolean(register?.isHoliday) ||
    submissionState === "SUBMITTED" ||
    submissionState === "FINALIZED" ||
    submissionState === "LOCKED";
  const canSwitchMode =
    dailyRegQ.data?.policy?.recordingMethod === "DAILY_AND_PERIOD" ||
    dailyRegQ.data?.policy?.recordingMethod === "POLICY_DERIVED_FROM_PERIODS";

  const mergedRoster = useMemo(() => {
    if (!register?.roster) return [];
    return register.roster.map((row) => {
      const edit = dirtyEdits[row.studentId];
      if (!edit) return row;
      return {
        ...row,
        status: edit.status,
        isLate: edit.status === "LATE",
        lateMinutes: edit.status === "LATE" ? edit.lateMinutes : 0,
        remarks: edit.remarks || null,
      };
    });
  }, [register?.roster, dirtyEdits]);

  const counts = useMemo(
    () => computeRegisterStatusCounts(mergedRoster.map((r) => r.status)),
    [mergedRoster],
  );
  const pct =
    counts.totalEligible > 0 ? Math.round((counts.markedCount / counts.totalEligible) * 100) : 0;

  const filteredRoster = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return mergedRoster.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.admissionNumber.toLowerCase().includes(q) ||
        (r.rollNumber ?? "").toLowerCase().includes(q)
      );
    });
  }, [mergedRoster, searchText, statusFilter]);

  const guardDirtySwitch = (action: PendingSwitchAction) => {
    if (dirtyCount > 0) {
      setPendingSwitch(action);
      return;
    }
    action.apply();
  };

  const applyRowEdits = (updates: Array<{ studentId: string; next: LocalRowEdit }>) => {
    if (isLocked || updates.length === 0) return;
    setUndoStack((prev) => {
      const snap: Record<string, LocalRowEdit | undefined> = {};
      for (const u of updates) snap[u.studentId] = dirtyEdits[u.studentId];
      return [...prev.slice(-20), snap];
    });
    setDirtyEdits((prev) => {
      const nextMap = { ...prev };
      for (const u of updates) nextMap[u.studentId] = u.next;
      return nextMap;
    });
  };

  const handleSelectStatus = (row: StudentAttendanceRosterEntry, status: MarkAttendanceStatus) => {
    if (isLocked || row.status === "APPROVED_LEAVE" || row.status === "NOT_REQUIRED") return;
    const defaultLate =
      status === "LATE"
        ? Math.max(5, row.lateMinutes || register?.policy?.lateThresholdMinutes || 10)
        : 0;
    applyRowEdits([
      {
        studentId: row.studentId,
        next: {
          status,
          lateMinutes: defaultLate,
          remarks: dirtyEdits[row.studentId]?.remarks ?? row.remarks ?? "",
        },
      },
    ]);
  };

  const handleMarkRemainingPresent = () => {
    if (isLocked) return;
    const updates = mergedRoster
      .filter((r) => r.status === "NOT_MARKED")
      .map((r) => ({
        studentId: r.studentId,
        next: {
          status: "PRESENT" as MarkAttendanceStatus,
          lateMinutes: 0,
          remarks: dirtyEdits[r.studentId]?.remarks ?? r.remarks ?? "",
        },
      }));
    applyRowEdits(updates);
  };

  const handleMarkAllPresentConfirmed = () => {
    setConfirmMarkAllOpen(false);
    if (isLocked) return;
    const updates = mergedRoster
      .filter((r) => r.status !== "APPROVED_LEAVE" && r.status !== "NOT_REQUIRED")
      .map((r) => ({
        studentId: r.studentId,
        next: {
          status: "PRESENT" as MarkAttendanceStatus,
          lateMinutes: 0,
          remarks: dirtyEdits[r.studentId]?.remarks ?? r.remarks ?? "",
        },
      }));
    applyRowEdits(updates);
  };

  const handleMarkAllPresentRequest = () => {
    const hasNonPresent = mergedRoster.some(
      (r) =>
        r.status !== "NOT_MARKED" &&
        r.status !== "PRESENT" &&
        r.status !== "APPROVED_LEAVE" &&
        r.status !== "NOT_REQUIRED",
    );
    if (hasNonPresent) setConfirmMarkAllOpen(true);
    else handleMarkAllPresentConfirmed();
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1]!;
    setUndoStack((prev) => prev.slice(0, -1));
    setDirtyEdits((prev) => {
      const next = { ...prev };
      for (const [stuId, prevVal] of Object.entries(last)) {
        if (prevVal === undefined) delete next[stuId];
        else next[stuId] = prevVal;
      }
      return next;
    });
  };

  const persistRegister = async (submitImmediately: boolean) => {
    if (!activeClass || !register || !attendanceDate) return;
    if (submitImmediately && counts.unmarkedCount > 0) {
      setConfirmSubmitOpen(false);
      setStatusFilter("NOT_MARKED");
      setToast({
        text: `${counts.unmarkedCount} student(s) remain unmarked. Complete register before submitting.`,
        tone: "warning",
      });
      return;
    }

    setBusy(true);
    setConflictState(null);
    const records = mergedRoster.map((r) => ({
      studentId: r.studentId,
      studentEnrollmentId: r.studentEnrollmentId,
      status: r.status,
      lateMinutes: r.status === "LATE" ? r.lateMinutes : 0,
      ...(r.remarks ? { remarks: r.remarks } : {}),
    }));
    const expectedVersion = register.session?.version ?? 0;
    const expectedRevisionToken = register.session?.revisionToken;

    try {
      if (recordingMode === "PERIOD" && periodRegQ.data) {
        await mobileApi.post(MOBILE_ENDPOINTS.attendancePeriods, {
          branchId: activeClass.branchId,
          academicSessionId: activeClass.academicSessionId,
          academicClassId: activeClass.academicClassId,
          sectionId: activeClass.sectionId ?? null,
          teachingGroupId: periodRegQ.data.teachingGroupId,
          timetableEntryId: periodRegQ.data.timetableEntryId,
          timetableVersionId: periodRegQ.data.timetableVersionId,
          subjectId: periodRegQ.data.subjectId,
          attendanceDate,
          submitImmediately,
          expectedVersion,
          ...(expectedRevisionToken ? { expectedRevisionToken } : {}),
          records,
        });
      } else if (
        submitImmediately &&
        dirtyCount === 0 &&
        register.session?.id &&
        register.session.submissionState === "DRAFT"
      ) {
        await mobileApi.post(MOBILE_ENDPOINTS.attendanceStudentsSubmit, {
          sessionId: register.session.id,
          action: "SUBMIT",
          expectedVersion,
          ...(expectedRevisionToken ? { expectedRevisionToken } : {}),
        });
      } else {
        await mobileApi.post(MOBILE_ENDPOINTS.attendanceStudentsBulk, {
          branchId: activeClass.branchId,
          academicSessionId: activeClass.academicSessionId,
          academicClassId: activeClass.academicClassId,
          sectionId: activeClass.sectionId ?? null,
          attendanceDate,
          source: "MANUAL_TEACHER",
          submitImmediately,
          expectedVersion,
          ...(expectedRevisionToken ? { expectedRevisionToken } : {}),
          records,
        });
      }

      setDirtyEdits({});
      setUndoStack([]);
      setConfirmSubmitOpen(false);
      invalidateAttendance();
      await registerQ.refetch();
      setToast({
        text: submitImmediately ? "Attendance submitted successfully." : t("Draft Saved"),
        tone: "success",
      });
    } catch (err) {
      const classified = classifyAttendanceSaveError(err);
      setConfirmSubmitOpen(false);

      if (classified.isConflict) {
        setConflictState({
          message: classified.message,
          serverVersion: classified.serverVersion,
          submissionState: classified.submissionState,
        });
      } else if (
        !submitImmediately &&
        recordingMode === "DAILY" &&
        classified.offlineEligible &&
        bootstrap
      ) {
        await upsertDraftOperation({
          userId: bootstrap.user.id,
          schoolId: bootstrap.school.id,
          operationType: "TEACHER_ATTENDANCE_DRAFT",
          resourceId: `${activeClass.academicClassId}:${activeClass.sectionId ?? "all"}:${attendanceDate}`,
          expectedVersion,
          readyToSync: true,
          payload: {
            branchId: activeClass.branchId,
            academicSessionId: activeClass.academicSessionId,
            academicClassId: activeClass.academicClassId,
            sectionId: activeClass.sectionId ?? null,
            attendanceDate,
            ...(expectedRevisionToken ? { expectedRevisionToken } : {}),
            records,
          },
        });
        setToast({
          text: "Saved offline — draft will sync automatically when connected.",
          tone: "warning",
        });
      } else {
        // Never enqueue or claim "Saved offline" on 4xx/auth/validation/server errors
        setToast({ text: classified.message, tone: "error" });
      }
    } finally {
      setBusy(false);
    }
  };

  const submitCorrectionRequest = async () => {
    if (!correctionTarget?.recordId || !activeClass) return;
    if (corrReason.trim().length < 4) {
      setToast({ text: "Enter at least 4 characters explaining why a correction is needed.", tone: "error" });
      return;
    }
    setBusy(true);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.attendanceCorrections, {
        branchId: activeClass.branchId,
        targetDomain: recordingMode === "PERIOD" ? "STUDENT_PERIOD" : "STUDENT_DAILY",
        targetRecordId: correctionTarget.recordId,
        attendanceDate,
        requestedStatus: corrStatus,
        reason: corrReason.trim(),
      });
      setCorrectionTarget(null);
      setCorrReason("");
      invalidateAttendance();
      setToast({ text: "Attendance correction request submitted.", tone: "success" });
    } catch (err) {
      const classified = classifyAttendanceSaveError(err);
      setToast({ text: classified.message, tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  const footerNode =
    register && !isLocked ? (
      <View
        style={{
          flexDirection: "row",
          gap: spacing.sm,
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.sm,
          paddingBottom: spacing.md,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label={t("Save Draft")}
            onPress={() => void persistRegister(false)}
            disabled={busy || mergedRoster.length === 0}
          />
        </View>
        <View style={{ flex: 1 }}>
          <PrimaryButton
            label={t("Review & Submit")}
            onPress={() => setConfirmSubmitOpen(true)}
            loading={busy}
            disabled={busy || mergedRoster.length === 0}
          />
        </View>
      </View>
    ) : null;

  return (
    <AppScreen
      scrollable={false}
      header={
        <ScreenHeader
          title={t("Student Attendance")}
          subtitle={
            activeClass
              ? `${[activeClass.className, activeClass.sectionName].filter(Boolean).join(" · ")}${
                  dirtyCount > 0 ? ` · ${dirtyCount} unsaved` : ""
                }`
              : undefined
          }
          showBack
          onBack={() =>
            guardDirtySwitch({
              label: "leave this register",
              apply: () => router.back(),
            })
          }
          rightAction={
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              {queuedOpsCount > 0 ? (
                <SecondaryButton
                  label={`Sync (${queuedOpsCount})`}
                  compact
                  onPress={() => router.push("/(shared)/offline-queue")}
                />
              ) : null}
              <SecondaryButton
                label={t("History")}
                compact
                onPress={() => router.push("/(teacher)/attendance-history")}
              />
            </View>
          }
        />
      }
      footer={footerNode}
    >
      <Toast
        message={toast?.text ?? null}
        tone={toast?.tone ?? "info"}
        onDismiss={() => setToast(null)}
      />

      {invalidScopeMsg ? (
        <View style={{ padding: spacing.lg }}>
          <EmptyState
            title="Class unavailable"
            description={invalidScopeMsg}
            actionLabel="My Classes"
            onAction={() => router.replace("/(teacher)/classes")}
          />
        </View>
      ) : (classesQ.isPending && dashQ.isPending) || !attendanceDate ? (
        <View style={{ padding: spacing.lg }}>
          <ListSkeleton rows={6} rowHeight={60} />
        </View>
      ) : classList.length === 0 ? (
        <View style={{ padding: spacing.lg }}>
          <EmptyState
            title={t("No classes assigned")}
            description={t("No teaching classes are currently assigned to your account in this session.")}
          />
        </View>
      ) : (
        <FlatList
          data={filteredRoster}
          keyExtractor={(item) => item.studentEnrollmentId}
          initialNumToRender={16}
          maxToRenderPerBatch={16}
          windowSize={7}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={registerQ.isRefetching}
              onRefresh={() => {
                if (dirtyCount > 0) {
                  setToast({
                    text: "Unsaved changes preserved. Save Draft or Clear Changes before reloading.",
                    tone: "warning",
                  });
                } else {
                  void registerQ.refetch();
                }
              }}
            />
          }
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}
          ListHeaderComponent={
            <View style={{ gap: spacing.md }}>
              {/* Class / Section Horizontal Picker */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: spacing.xs }}
              >
                {classList.map((cls) => {
                  const key = `${cls.academicClassId}:${cls.sectionId ?? "all"}`;
                  return (
                    <FilterChip
                      key={key}
                      label={[cls.className, cls.sectionName].filter(Boolean).join(" · ")}
                      selected={key === selectedClassKey}
                      onPress={() =>
                        guardDirtySwitch({
                          label: "switch class",
                          apply: () => {
                            setSelectedClassKey(key);
                            setDirtyEdits({});
                            setUndoStack([]);
                            setConflictState(null);
                          },
                        })
                      }
                    />
                  );
                })}
              </ScrollView>

              <DatePickerField
                label="Attendance Date"
                value={attendanceDate}
                onChange={(next) => {
                  if (!next || next === attendanceDate) return;
                  guardDirtySwitch({
                    label: "change date",
                    apply: () => {
                      manualDateRef.current = true;
                      setAttendanceDate(next);
                      setDirtyEdits({});
                      setUndoStack([]);
                      setConflictState(null);
                    },
                  });
                }}
              />

              {canSwitchMode ? (
                <SegmentedControl
                  value={recordingMode}
                  onChange={(next) =>
                    guardDirtySwitch({
                      label: "switch attendance mode",
                      apply: () => setRecordingMode(next),
                    })
                  }
                  options={[
                    { value: "DAILY", label: t("Daily Register") },
                    { value: "PERIOD", label: t("Period Attendance") },
                  ]}
                />
              ) : null}

              {recordingMode === "PERIOD" ? (
                matchingPeriods.length === 0 ? (
                  <EmptyState
                    title="No scheduled period"
                    description="No teaching period matches this class on the selected date."
                  />
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: spacing.xs }}
                  >
                    {matchingPeriods.map((p) => (
                      <FilterChip
                        key={p.id}
                        label={`${p.startTime} · ${p.subjectName}`}
                        selected={p.id === selectedPeriodEntryId}
                        onPress={() =>
                          guardDirtySwitch({
                            label: "switch period",
                            apply: () => {
                              setSelectedPeriodEntryId(p.id);
                              setDirtyEdits({});
                              setUndoStack([]);
                            },
                          })
                        }
                      />
                    ))}
                  </ScrollView>
                )
              ) : null}

              {conflictState ? (
                <View
                  style={{
                    backgroundColor: colors.warningSoft,
                    borderColor: colors.warning,
                    borderWidth: 1,
                    borderRadius: radius.md,
                    padding: spacing.md,
                    gap: spacing.xs,
                  }}
                >
                  <AppText variant="bodyMedium" color={colors.textPrimary}>
                    {t("Attendance has changed")}
                  </AppText>
                  <AppText variant="micro" tone="secondary">
                    {conflictState.message}
                  </AppText>
                  <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: 4 }}>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton
                        label="Keep Local Edits"
                        compact
                        onPress={() => void registerQ.refetch()}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <PrimaryButton
                        label={t("Reload Register")}
                        compact
                        onPress={() => {
                          setDirtyEdits({});
                          setUndoStack([]);
                          setConflictState(null);
                          void registerQ.refetch();
                        }}
                      />
                    </View>
                  </View>
                </View>
              ) : null}

              {registerQ.isPending ? (
                <ListSkeleton rows={4} rowHeight={58} />
              ) : registerQ.isError ? (
                <ApiQueryErrorState error={registerQ.error} onRetry={() => void registerQ.refetch()} />
              ) : register ? (
                <>
                  {/* Progress & Submission State */}
                  <View
                    style={{
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderWidth: 1,
                      borderRadius: radius.lg,
                      padding: spacing.md,
                      gap: spacing.sm,
                    }}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <AppText variant="bodyMedium" tabular>
                        {counts.markedCount} of {counts.totalEligible} marked
                      </AppText>
                      <StatusIndicator
                        label={register.isHoliday ? "Holiday · Locked" : submissionState}
                        tone={
                          register.isHoliday
                            ? "info"
                            : isLocked
                              ? "success"
                              : "warning"
                        }
                      />
                    </View>
                    <ProgressIndicator value={pct} />
                  </View>

                  {/* 6 Separate Semantic Counts Strip (P0-05 fixed) */}
                  <View
                    style={{
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderWidth: 1,
                      borderRadius: radius.lg,
                      padding: spacing.sm,
                      flexDirection: "row",
                      flexWrap: "wrap",
                    }}
                  >
                    {[
                      { label: t("Present"), count: counts.presentCount, clr: colors.success },
                      { label: t("Absent"), count: counts.absentCount, clr: colors.error },
                      { label: t("Late"), count: counts.lateCount, clr: colors.warningText },
                      { label: t("Half Day"), count: counts.halfDayCount, clr: colors.warningText },
                      { label: t("Leave"), count: counts.approvedLeaveCount, clr: colors.accent },
                      { label: t("Unmarked"), count: counts.unmarkedCount, clr: colors.textSecondary },
                    ].map((tile) => (
                      <View
                        key={tile.label}
                        style={{ width: "33.33%", alignItems: "center", paddingVertical: 6 }}
                      >
                        <AppText variant="micro" tone="secondary" numberOfLines={1}>
                          {tile.label}
                        </AppText>
                        <AppText variant="sectionTitle" color={tile.clr} tabular>
                          {String(tile.count).padStart(2, "0")}
                        </AppText>
                      </View>
                    ))}
                  </View>

                  <SearchInput
                    value={searchText}
                    onChangeText={setSearchText}
                    placeholder="Search name, roll or admission no..."
                  />

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: spacing.xs }}
                  >
                    {[
                      { k: "ALL", label: "All" },
                      { k: "NOT_MARKED", label: `${t("Unmarked")} (${counts.unmarkedCount})` },
                      { k: "PRESENT", label: t("Present") },
                      { k: "ABSENT", label: t("Absent") },
                      { k: "LATE", label: t("Late") },
                      { k: "HALF_DAY", label: t("Half Day") },
                      { k: "APPROVED_LEAVE", label: t("Leave") },
                    ].map((f) => (
                      <FilterChip
                        key={f.k}
                        label={f.label}
                        selected={statusFilter === f.k}
                        onPress={() => setStatusFilter(f.k)}
                      />
                    ))}
                  </ScrollView>

                  {!isLocked ? (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                      <View style={{ flex: 1, minWidth: 150 }}>
                        <SecondaryButton
                          label={t("Mark Remaining Present")}
                          compact
                          disabled={counts.unmarkedCount === 0}
                          onPress={handleMarkRemainingPresent}
                        />
                      </View>
                      <SecondaryButton
                        label={t("Mark All Present")}
                        compact
                        onPress={handleMarkAllPresentRequest}
                      />
                      {undoStack.length > 0 ? (
                        <SecondaryButton label={t("Undo")} compact onPress={handleUndo} />
                      ) : null}
                      {dirtyCount > 0 ? (
                        <SecondaryButton
                          label="Reset"
                          compact
                          onPress={() => {
                            setDirtyEdits({});
                            setUndoStack([]);
                          }}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            !registerQ.isPending && register ? (
              <EmptyState
                title={t("No Students Found")}
                description="Try clearing the search or status filter."
                actionLabel={t("Clear Filters")}
                onAction={() => {
                  setSearchText("");
                  setStatusFilter("ALL");
                }}
              />
            ) : undefined
          }
          renderItem={({ item, index }) => (
            <View
              style={{
                backgroundColor: colors.surface,
                borderLeftWidth: 1,
                borderRightWidth: 1,
                borderTopWidth: index === 0 ? 1 : 0,
                borderBottomWidth: index === filteredRoster.length - 1 ? 1 : 0,
                borderColor: colors.border,
                borderTopLeftRadius: index === 0 ? radius.lg : 0,
                borderTopRightRadius: index === 0 ? radius.lg : 0,
                borderBottomLeftRadius: index === filteredRoster.length - 1 ? radius.lg : 0,
                borderBottomRightRadius: index === filteredRoster.length - 1 ? radius.lg : 0,
                overflow: "hidden",
              }}
            >
              <FastAttendanceRosterRow
                studentName={item.studentName}
                admissionNumber={item.admissionNumber}
                rollNumber={item.rollNumber}
                status={item.status}
                lateMinutes={item.lateMinutes}
                remarks={item.remarks}
                leaveTypeName={item.leaveTypeName}
                hasLeaveConflict={item.hasLeaveConflict}
                canRequestCorrection={Boolean(isLocked && item.recordId)}
                isLast={index === filteredRoster.length - 1}
                locked={isLocked}
                onSelectStatus={(st) => handleSelectStatus(item, st)}
                onOpenRemark={() => {
                  setRemarkTarget(item);
                  setRemarkInput(item.remarks ?? "");
                }}
                onOpenLateMinutes={() => {
                  setLateTarget(item);
                  setLateInput(String(item.lateMinutes || 10));
                }}
                onOpenCorrection={() => {
                  setCorrectionTarget(item);
                  setCorrStatus(item.status === "PRESENT" ? "ABSENT" : "PRESENT");
                  setCorrReason("");
                }}
              />
            </View>
          )}
        />
      )}

      {/* Remark Sheet */}
      <BottomSheet
        visible={Boolean(remarkTarget)}
        title={`Note · ${remarkTarget?.studentName ?? ""}`}
        onClose={() => setRemarkTarget(null)}
      >
        <TextInputField
          label={t("Remarks")}
          value={remarkInput}
          onChangeText={setRemarkInput}
          placeholder="Optional classroom note..."
          multiline
          maxLength={400}
        />
        <PrimaryButton
          label="Apply Remark"
          onPress={() => {
            if (!remarkTarget) return;
            applyRowEdits([
              {
                studentId: remarkTarget.studentId,
                next: {
                  status: remarkTarget.status,
                  lateMinutes: remarkTarget.lateMinutes,
                  remarks: remarkInput.trim(),
                },
              },
            ]);
            setRemarkTarget(null);
          }}
        />
      </BottomSheet>

      {/* Late Minutes Sheet */}
      <BottomSheet
        visible={Boolean(lateTarget)}
        title={`Late Arrival · ${lateTarget?.studentName ?? ""}`}
        onClose={() => setLateTarget(null)}
      >
        <TextInputField
          label="Minutes Late (0 - 360)"
          value={lateInput}
          onChangeText={setLateInput}
          keyboardType="number-pad"
          placeholder="10"
        />
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          {["5", "10", "15", "30"].map((m) => (
            <FilterChip
              key={m}
              label={`${m}m`}
              selected={lateInput === m}
              onPress={() => setLateInput(m)}
            />
          ))}
        </View>
        <PrimaryButton
          label="Save Late Minutes"
          onPress={() => {
            if (!lateTarget) return;
            const parsed = Math.max(0, Math.min(360, Number.parseInt(lateInput, 10) || 0));
            applyRowEdits([
              {
                studentId: lateTarget.studentId,
                next: {
                  status: "LATE",
                  lateMinutes: parsed,
                  remarks: lateTarget.remarks ?? "",
                },
              },
            ]);
            setLateTarget(null);
          }}
        />
      </BottomSheet>

      {/* Request Correction Sheet */}
      <BottomSheet
        visible={Boolean(correctionTarget)}
        title={`${t("Request Correction")} · ${correctionTarget?.studentName ?? ""}`}
        onClose={() => setCorrectionTarget(null)}
      >
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {(
              [
                { k: "PRESENT", l: t("Present") },
                { k: "ABSENT", l: t("Absent") },
                { k: "LATE", l: t("Late") },
                { k: "HALF_DAY", l: t("Half Day") },
              ] as const
            ).map((st) => (
              <FilterChip
                key={st.k}
                label={st.l}
                selected={corrStatus === st.k}
                onPress={() => setCorrStatus(st.k)}
              />
            ))}
          </View>
          <TextInputField
            label="Reason"
            value={corrReason}
            onChangeText={setCorrReason}
            placeholder="Explain why the submitted record requires correction..."
            multiline
            maxLength={500}
          />
          <PrimaryButton
            label={t("Request Correction")}
            loading={busy}
            onPress={() => void submitCorrectionRequest()}
          />
        </KeyboardAvoidingView>
      </BottomSheet>

      {/* Review & Submit Dialog */}
      <ConfirmationDialog
        visible={confirmSubmitOpen}
        title={t("Confirm Submission")}
        message={`Present: ${counts.presentCount} · Absent: ${counts.absentCount} · Late: ${counts.lateCount} · Half Day: ${counts.halfDayCount} · Leave: ${counts.approvedLeaveCount} · Unmarked: ${counts.unmarkedCount}`}
        confirmLabel={counts.unmarkedCount > 0 ? t("Review Unmarked") : t("Submit Register")}
        busy={busy}
        onCancel={() => setConfirmSubmitOpen(false)}
        onConfirm={() => void persistRegister(true)}
      />

      {/* Mark All Present Confirmation */}
      <ConfirmationDialog
        visible={confirmMarkAllOpen}
        title={t("Mark All Present")}
        message="Replace existing marked statuses (excluding Approved Leave and Holiday rows) with Present?"
        confirmLabel="Confirm"
        onCancel={() => setConfirmMarkAllOpen(false)}
        onConfirm={handleMarkAllPresentConfirmed}
      />

      {/* Unsaved Dirty Navigation Guard */}
      <ConfirmationDialog
        visible={Boolean(pendingSwitch)}
        title={t("Unsaved Changes")}
        message={`You have ${dirtyCount} unsaved change(s). Discard changes to ${pendingSwitch?.label ?? "continue"}?`}
        confirmLabel={t("Discard Changes")}
        cancelLabel={t("Keep Editing")}
        destructive
        onCancel={() => setPendingSwitch(null)}
        onConfirm={() => {
          const act = pendingSwitch?.apply;
          setPendingSwitch(null);
          setDirtyEdits({});
          setUndoStack([]);
          act?.();
        }}
      />
    </AppScreen>
  );
}
