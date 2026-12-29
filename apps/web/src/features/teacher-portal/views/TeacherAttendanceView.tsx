"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardEdit,
  Clock3,
  History as HistoryIcon,
  Lock,
  MessageSquarePlus,
  MinusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  WifiOff,
  X,
  XCircle,
} from "lucide-react";
import {
  teacherWebApi,
  type StudentAttendanceRosterEntry,
  type StudentDailyRegisterResponse,
  type StudentPeriodRegisterResponse,
  type TeacherAttendanceHistoryResponse,
  type TeacherClassDetail,
  type TeacherClassesResponse,
  type TeacherScheduleResponse,
} from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  TeacherSectionCard,
  TeacherStatusIndicator,
  TeacherTabs,
  useTeacherT,
} from "../TeacherPrimitives";

type AttendanceStatus = StudentAttendanceRosterEntry["status"];

interface LocalRowEdit {
  status: AttendanceStatus;
  lateMinutes: number;
  remarks: string;
}

interface PendingSwitchAction {
  label: string;
  apply: () => void;
}

const OFFLINE_DRAFT_PREFIX = "arclivo.teacher.attendance.draft.v1:";

function isNetworkFailure(cause: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const err = (cause && typeof cause === "object" ? cause : {}) as {
    status?: number;
    code?: string;
    message?: string;
    name?: string;
  };
  if (err.status === 0 || err.status === 408 || err.status === 502 || err.status === 503 || err.status === 504) {
    return true;
  }
  const msg = (err.message ?? "").toLowerCase();
  return (
    err.name === "AbortError" ||
    msg.includes("failed to fetch") ||
    msg.includes("network") ||
    msg.includes("timeout") ||
    msg.includes("offline") ||
    msg.includes("unable to reach")
  );
}

function classKeyOf(c: { academicClassId: string; sectionId: string | null }): string {
  return `${c.academicClassId}::${c.sectionId ?? "ALL"}`;
}

function statusLabel(status: AttendanceStatus, t: (s: string) => string): string {
  switch (status) {
    case "PRESENT":
      return t("Present");
    case "ABSENT":
      return t("Absent");
    case "LATE":
      return t("Late");
    case "HALF_DAY":
      return t("Half Day");
    case "APPROVED_LEAVE":
      return t("Approved Leave Locked");
    case "EXCUSED_ABSENCE":
      return "Excused";
    case "NOT_REQUIRED":
      return t("Not Required");
    default:
      return t("Unmarked");
  }
}

export function TeacherAttendanceView() {
  const { t } = useTeacherT();
  const router = useRouter();

  const initialQuery = useMemo(() => {
    if (typeof window === "undefined") {
      return { tab: "mark", classId: "", sectionId: "", date: "" };
    }
    const sp = new URLSearchParams(window.location.search);
    return {
      tab: sp.get("tab") ?? "mark",
      classId: sp.get("classId") ?? "",
      sectionId: sp.get("sectionId") ?? "",
      date: sp.get("date") ?? "",
    };
  }, []);

  const [tab, setTab] = useState<"mark" | "history" | "corrections">(
    initialQuery.tab === "history"
      ? "history"
      : initialQuery.tab === "corrections"
        ? "corrections"
        : "mark",
  );

  // Authorized context & class list
  const [classesPayload, setClassesPayload] = useState<TeacherClassesResponse | null>(null);
  const [contextLoading, setContextLoading] = useState(true);
  const [contextError, setContextError] = useState<string | null>(null);

  // Selection state (Class + Section + Date + Period mode)
  const [selectedClassKey, setSelectedClassKey] = useState<string>("");
  const [invalidScopeMessage, setInvalidScopeMessage] = useState<string | null>(null);
  const [attendanceDate, setAttendanceDate] = useState<string>(initialQuery.date || "");
  const manualDateSelectedRef = useRef<boolean>(Boolean(initialQuery.date));
  const [recordingMode, setRecordingMode] = useState<"DAILY" | "PERIOD">("DAILY");
  const [scheduleData, setScheduleData] = useState<TeacherScheduleResponse | null>(null);
  const [selectedPeriodEntryId, setSelectedPeriodEntryId] = useState<string>("");

  // Register state
  const [dailyRegister, setDailyRegister] = useState<StudentDailyRegisterResponse | null>(null);
  const [periodRegister, setPeriodRegister] = useState<StudentPeriodRegisterResponse | null>(null);
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);

  // Dirty edits + undo history (preserved across background refetch & conflicts)
  const [dirtyEdits, setDirtyEdits] = useState<Record<string, LocalRowEdit>>({});
  const [undoStack, setUndoStack] = useState<Array<Record<string, LocalRowEdit | undefined>>>([]);

  // Filtering & search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Remarks inline editor & dialogs
  const [editingRemarkStudentId, setEditingRemarkStudentId] = useState<string | null>(null);
  const [remarkDraft, setRemarkDraft] = useState("");
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showConfirmMarkAll, setShowConfirmMarkAll] = useState(false);
  const [pendingSwitch, setPendingSwitch] = useState<PendingSwitchAction | null>(null);

  // Save / Submit / Conflict / Offline feedback
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<{
    message: string;
    submissionState: string | null;
  } | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [hasSavedOfflineDraft, setHasSavedOfflineDraft] = useState(false);

  // History & Corrections state
  const [historyData, setHistoryData] = useState<TeacherAttendanceHistoryResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [histClassId, setHistClassId] = useState("");
  const [histStatus, setHistStatus] = useState("");
  const [histFrom, setHistFrom] = useState("");
  const [histTo, setHistTo] = useState("");
  const [histPage, setHistPage] = useState(1);

  // Correction modal state
  const [correctionTarget, setCorrectionTarget] = useState<{
    row: StudentAttendanceRosterEntry;
    domain: "STUDENT_DAILY" | "STUDENT_PERIOD";
  } | null>(null);
  const [corrStatus, setCorrStatus] = useState<AttendanceStatus>("PRESENT");
  const [corrReason, setCorrReason] = useState("");
  const [corrSubmitting, setCorrSubmitting] = useState(false);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const dirtyCount = Object.keys(dirtyEdits).length;
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyCount > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirtyCount]);

  // Load authorized teacher classes & context
  const loadContext = useCallback(async (signal?: AbortSignal) => {
    setContextLoading(true);
    setContextError(null);
    try {
      const payload = await teacherWebApi.classes({ includeStudents: false }, signal);
      setClassesPayload(payload);

      if (!manualDateSelectedRef.current) {
        setAttendanceDate(payload.context.todayDate);
      }

      if (!selectedClassKey) {
        if (initialQuery.classId) {
          const exact = payload.classes.find(
            (c) =>
              c.academicClassId === initialQuery.classId &&
              (!initialQuery.sectionId || c.sectionId === initialQuery.sectionId),
          );
          if (exact) {
            setSelectedClassKey(classKeyOf(exact));
            setInvalidScopeMessage(null);
          } else {
            setInvalidScopeMessage(t("This class or section is not assigned to you in the active session."));
          }
        } else if (payload.classes.length > 0) {
          const preferred =
            payload.classes.find((c) => c.isClassTeacher) ?? payload.classes[0]!;
          setSelectedClassKey(classKeyOf(preferred));
        }
      }
    } catch (cause) {
      if (!signal?.aborted) {
        setContextError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setContextLoading(false);
    }
  }, [initialQuery.classId, initialQuery.sectionId, selectedClassKey, t]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void loadContext(controller.signal);
    });
    return () => controller.abort();
  }, [loadContext]);

  const selectedClass: TeacherClassDetail | null = useMemo(() => {
    if (!classesPayload || !selectedClassKey) return null;
    return classesPayload.classes.find((c) => classKeyOf(c) === selectedClassKey) ?? null;
  }, [classesPayload, selectedClassKey]);

  const offlineDraftStorageKey = useMemo(() => {
    if (!selectedClass || !attendanceDate) return null;
    return `${OFFLINE_DRAFT_PREFIX}${selectedClass.branchId}:${selectedClass.academicSessionId}:${selectedClass.academicClassId}:${selectedClass.sectionId ?? "ALL"}:${recordingMode}:${attendanceDate}`;
  }, [selectedClass, attendanceDate, recordingMode]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      if (!offlineDraftStorageKey || typeof window === "undefined") {
        setHasSavedOfflineDraft(false);
        return;
      }
      try {
        const raw = window.localStorage.getItem(offlineDraftStorageKey);
        setHasSavedOfflineDraft(Boolean(raw));
      } catch {
        setHasSavedOfflineDraft(false);
      }
    });
    return () => {
      active = false;
    };
  }, [offlineDraftStorageKey]);

  // Load effective timetable slots for date (enables Period Attendance selector cleanly)
  useEffect(() => {
    if (!attendanceDate || tab !== "mark") return;
    const controller = new AbortController();
    void teacherWebApi
      .schedule(attendanceDate, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setScheduleData(res);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [attendanceDate, tab]);

  const matchingPeriods = useMemo(() => {
    if (!scheduleData || !selectedClass) return [];
    return (scheduleData.todayPeriods ?? []).filter(
      (p) =>
        p.academicClassId === selectedClass.academicClassId &&
        (!selectedClass.sectionId || !p.sectionId || p.sectionId === selectedClass.sectionId) &&
        p.kind !== "CANCELLED" &&
        p.kind !== "REASSIGNED" &&
        !p.isReassignedAway,
    );
  }, [scheduleData, selectedClass]);

  const activePeriodEntryId = useMemo(() => {
    if (recordingMode !== "PERIOD") return selectedPeriodEntryId;
    if (selectedPeriodEntryId && matchingPeriods.some((p) => p.id === selectedPeriodEntryId)) {
      return selectedPeriodEntryId;
    }
    return matchingPeriods[0]?.id ?? "";
  }, [recordingMode, matchingPeriods, selectedPeriodEntryId]);

  const loadRegister = useCallback(
    async (signal?: AbortSignal, options?: { clearDirty?: boolean }) => {
      if (!selectedClass || !attendanceDate) return;
      if (recordingMode === "PERIOD" && !activePeriodEntryId) {
        setPeriodRegister(null);
        return;
      }
      setRegisterLoading(true);
      setRegisterError(null);
      setConflictBanner(null);
      try {
        if (recordingMode === "PERIOD" && activePeriodEntryId) {
          const data = await teacherWebApi.periodAttendanceRegister(
            {
              branchId: selectedClass.branchId,
              academicSessionId: selectedClass.academicSessionId,
              academicClassId: selectedClass.academicClassId,
              sectionId: selectedClass.sectionId,
              timetableEntryId: activePeriodEntryId,
              attendanceDate,
            },
            signal,
          );
          if (!signal?.aborted) {
            setPeriodRegister(data);
            if (options?.clearDirty) {
              setDirtyEdits({});
              setUndoStack([]);
            }
          }
        } else {
          const data = await teacherWebApi.dailyAttendanceRegister(
            {
              branchId: selectedClass.branchId,
              academicSessionId: selectedClass.academicSessionId,
              academicClassId: selectedClass.academicClassId,
              sectionId: selectedClass.sectionId,
              attendanceDate,
            },
            signal,
          );
          if (!signal?.aborted) {
            setDailyRegister(data);
            if (data.policy.recordingMethod === "PERIOD_ONLY") {
              setRecordingMode("PERIOD");
            }
            if (options?.clearDirty) {
              setDirtyEdits({});
              setUndoStack([]);
            }
          }
        }
      } catch (cause) {
        if (!signal?.aborted) {
          setRegisterError(cause instanceof Error ? cause.message : t("Unable to load data"));
        }
      } finally {
        if (!signal?.aborted) setRegisterLoading(false);
      }
    },
    [selectedClass, attendanceDate, recordingMode, activePeriodEntryId, t],
  );

  useEffect(() => {
    if (tab !== "mark" || !selectedClass || !attendanceDate) return;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void loadRegister(controller.signal);
    });
    return () => controller.abort();
  }, [tab, selectedClass, attendanceDate, recordingMode, activePeriodEntryId, loadRegister]);

  const activeRegister = recordingMode === "PERIOD" ? periodRegister : dailyRegister;
  const sessionState = activeRegister?.session?.submissionState ?? "DRAFT";
  const isLocked =
    Boolean(activeRegister?.isHoliday) ||
    sessionState === "SUBMITTED" ||
    sessionState === "FINALIZED" ||
    sessionState === "LOCKED";
  const canSwitchToPeriod =
    activeRegister?.policy.recordingMethod === "DAILY_AND_PERIOD" ||
    activeRegister?.policy.recordingMethod === "POLICY_DERIVED_FROM_PERIODS" ||
    activeRegister?.policy.recordingMethod === "PERIOD_ONLY";

  const mergedRoster = useMemo(() => {
    if (!activeRegister) return [];
    return activeRegister.roster.map((row) => {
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
  }, [activeRegister, dirtyEdits]);

  const liveCounts = useMemo(() => {
    let markedCount = 0;
    let unmarkedCount = 0;
    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    let halfDayCount = 0;
    let approvedLeaveCount = 0;
    let notRequiredCount = 0;
    for (const r of mergedRoster) {
      if (r.status === "NOT_MARKED") {
        unmarkedCount += 1;
        continue;
      }
      markedCount += 1;
      if (r.status === "PRESENT") presentCount += 1;
      else if (r.status === "ABSENT") absentCount += 1;
      else if (r.status === "LATE") lateCount += 1;
      else if (r.status === "HALF_DAY") halfDayCount += 1;
      else if (r.status === "APPROVED_LEAVE") approvedLeaveCount += 1;
      else if (r.status === "NOT_REQUIRED") notRequiredCount += 1;
    }
    const totalEligible = mergedRoster.length;
    const pct = totalEligible > 0 ? Math.round((markedCount / totalEligible) * 100) : 0;
    return {
      totalEligible,
      markedCount,
      unmarkedCount,
      presentCount,
      absentCount,
      lateCount,
      halfDayCount,
      approvedLeaveCount,
      notRequiredCount,
      pct,
    };
  }, [mergedRoster]);

  const leaveConflicts = useMemo(
    () => mergedRoster.filter((r) => r.hasLeaveConflict),
    [mergedRoster],
  );

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedRoster.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.admissionNumber.toLowerCase().includes(q) ||
        (r.rollNumber ?? "").toLowerCase().includes(q)
      );
    });
  }, [mergedRoster, searchQuery, statusFilter]);

  const applyRowEdits = (updates: Array<{ studentId: string; next: LocalRowEdit }>) => {
    if (isLocked || updates.length === 0) return;
    setNotice(null);
    setActionError(null);
    setUndoStack((prev) => {
      const snapshot: Record<string, LocalRowEdit | undefined> = {};
      for (const u of updates) {
        snapshot[u.studentId] = dirtyEdits[u.studentId];
      }
      return [...prev.slice(-24), snapshot];
    });
    setDirtyEdits((prev) => {
      const nextMap = { ...prev };
      for (const u of updates) {
        nextMap[u.studentId] = u.next;
      }
      return nextMap;
    });
  };

  const setStudentStatus = (row: StudentAttendanceRosterEntry, status: AttendanceStatus) => {
    if (isLocked || row.status === "APPROVED_LEAVE" || row.status === "NOT_REQUIRED") return;
    const defaultLate =
      status === "LATE"
        ? Math.max(5, row.lateMinutes || activeRegister?.policy.lateThresholdMinutes || 10)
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

  const setStudentLateMinutes = (row: StudentAttendanceRosterEntry, mins: number) => {
    if (isLocked || row.status === "APPROVED_LEAVE" || row.status === "NOT_REQUIRED") return;
    const clamped = Math.max(0, Math.min(360, Number.isFinite(mins) ? mins : 0));
    applyRowEdits([
      {
        studentId: row.studentId,
        next: {
          status: "LATE",
          lateMinutes: clamped,
          remarks: dirtyEdits[row.studentId]?.remarks ?? row.remarks ?? "",
        },
      },
    ]);
  };

  const saveRowRemark = (row: StudentAttendanceRosterEntry) => {
    if (isLocked) return;
    applyRowEdits([
      {
        studentId: row.studentId,
        next: {
          status: row.status,
          lateMinutes: row.lateMinutes,
          remarks: remarkDraft.trim().slice(0, 400),
        },
      },
    ]);
    setEditingRemarkStudentId(null);
    setRemarkDraft("");
  };

  const handleMarkRemainingPresent = () => {
    if (isLocked) return;
    const updates = mergedRoster
      .filter((r) => r.status === "NOT_MARKED")
      .map((r) => ({
        studentId: r.studentId,
        next: {
          status: "PRESENT" as AttendanceStatus,
          lateMinutes: 0,
          remarks: dirtyEdits[r.studentId]?.remarks ?? r.remarks ?? "",
        },
      }));
    applyRowEdits(updates);
  };

  const handleMarkAllPresentConfirmed = () => {
    setShowConfirmMarkAll(false);
    if (isLocked) return;
    const updates = mergedRoster
      .filter((r) => r.status !== "APPROVED_LEAVE" && r.status !== "NOT_REQUIRED")
      .map((r) => ({
        studentId: r.studentId,
        next: {
          status: "PRESENT" as AttendanceStatus,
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
    if (hasNonPresent) {
      setShowConfirmMarkAll(true);
    } else {
      handleMarkAllPresentConfirmed();
    }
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

  const handleClearChanges = () => {
    setDirtyEdits({});
    setUndoStack([]);
    setNotice(null);
    setActionError(null);
  };

  const guardContextSwitch = (action: PendingSwitchAction) => {
    if (dirtyCount > 0) {
      setPendingSwitch(action);
      return;
    }
    action.apply();
  };

  const saveOfflineLocalDraft = () => {
    if (!offlineDraftStorageKey || typeof window === "undefined") return false;
    try {
      window.localStorage.setItem(
        offlineDraftStorageKey,
        JSON.stringify({
          savedAt: new Date().toISOString(),
          edits: dirtyEdits,
        }),
      );
      setHasSavedOfflineDraft(true);
      return true;
    } catch {
      return false;
    }
  };

  const restoreOfflineLocalDraft = () => {
    if (!offlineDraftStorageKey || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(offlineDraftStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { edits?: Record<string, LocalRowEdit> };
      if (parsed.edits) {
        setDirtyEdits(parsed.edits);
        setNotice("Restored locally stored offline edits. Save draft when online.");
      }
    } catch {
      // ignore corrupted draft
    }
  };

  const clearOfflineLocalDraft = () => {
    if (!offlineDraftStorageKey || typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(offlineDraftStorageKey);
      setHasSavedOfflineDraft(false);
    } catch {
      // ignore
    }
  };

  const persistRegister = async (submitImmediately: boolean) => {
    if (!selectedClass || !activeRegister || !attendanceDate) return;
    if (submitImmediately && liveCounts.unmarkedCount > 0) {
      setActionError(
        `${liveCounts.unmarkedCount} student(s) remain unmarked. Mark all eligible students before submitting.`,
      );
      setShowReviewModal(false);
      setStatusFilter("NOT_MARKED");
      return;
    }

    setSaving(true);
    setActionError(null);
    setNotice(null);
    setConflictBanner(null);

    if (!isOnline) {
      if (submitImmediately) {
        setActionError("Final attendance submission requires an active network connection.");
      } else if (saveOfflineLocalDraft()) {
        setNotice(t("Saved Offline"));
      } else {
        setActionError("Unable to store draft on this device while offline.");
      }
      setSaving(false);
      setShowReviewModal(false);
      return;
    }

    try {
      const expectedVersion = activeRegister.session?.version ?? 0;
      const expectedRevisionToken = activeRegister.session?.revisionToken;
      const records = mergedRoster.map((r) => ({
        studentId: r.studentId,
        studentEnrollmentId: r.studentEnrollmentId,
        status: r.status,
        lateMinutes: r.status === "LATE" ? r.lateMinutes : 0,
        ...(r.remarks ? { remarks: r.remarks } : {}),
      }));

      if (recordingMode === "PERIOD" && periodRegister) {
        await teacherWebApi.savePeriodAttendanceBatch({
          branchId: selectedClass.branchId,
          academicSessionId: selectedClass.academicSessionId,
          academicClassId: selectedClass.academicClassId,
          sectionId: selectedClass.sectionId,
          teachingGroupId: periodRegister.teachingGroupId,
          timetableEntryId: periodRegister.timetableEntryId,
          timetableVersionId: periodRegister.timetableVersionId,
          subjectId: periodRegister.subjectId,
          attendanceDate,
          submitImmediately,
          expectedVersion,
          ...(expectedRevisionToken ? { expectedRevisionToken } : {}),
          records,
        });
      } else if (
        submitImmediately &&
        dirtyCount === 0 &&
        activeRegister.session?.id &&
        activeRegister.session.submissionState === "DRAFT"
      ) {
        await teacherWebApi.transitionAttendanceSession({
          sessionId: activeRegister.session.id,
          action: "SUBMIT",
          expectedVersion,
          ...(expectedRevisionToken ? { expectedRevisionToken } : {}),
        });
      } else {
        await teacherWebApi.saveDailyAttendanceBatch({
          branchId: selectedClass.branchId,
          academicSessionId: selectedClass.academicSessionId,
          academicClassId: selectedClass.academicClassId,
          sectionId: selectedClass.sectionId,
          attendanceDate,
          source: "MANUAL_TEACHER",
          submitImmediately,
          expectedVersion,
          ...(expectedRevisionToken ? { expectedRevisionToken } : {}),
          records,
        });
      }

      clearOfflineLocalDraft();
      setDirtyEdits({});
      setUndoStack([]);
      setShowReviewModal(false);
      setNotice(submitImmediately ? "Attendance submitted successfully." : t("Draft Saved"));
      await loadRegister(undefined, { clearDirty: true });
      router.refresh();
    } catch (cause) {
      const errObj = (cause && typeof cause === "object" ? cause : {}) as {
        status?: number;
        code?: string;
        message?: string;
        details?: { submissionState?: string };
      };
      if (
        errObj.status === 409 ||
        errObj.code === "VERSION_CONFLICT" ||
        errObj.code === "SESSION_FINALIZED" ||
        errObj.code === "SESSION_ALREADY_SUBMITTED"
      ) {
        setConflictBanner({
          message:
            errObj.message ??
            "Attendance was modified by another user or device. Reload register while keeping your unsaved notes.",
          submissionState: errObj.details?.submissionState ?? null,
        });
      } else if (!submitImmediately && isNetworkFailure(cause)) {
        if (saveOfflineLocalDraft()) {
          setNotice("Network interrupted — draft saved locally on this device.");
        } else {
          setActionError(errObj.message ?? "Network failure while saving draft.");
        }
      } else {
        setActionError(cause instanceof Error ? cause.message : "Unable to save attendance.");
      }
      setShowReviewModal(false);
    } finally {
      setSaving(false);
    }
  };

  // Load History & Corrections
  const loadHistory = useCallback(
    async (signal?: AbortSignal) => {
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const data = await teacherWebApi.attendanceHistory(
          {
            classId: histClassId || undefined,
            status: histStatus || undefined,
            from: histFrom || undefined,
            to: histTo || undefined,
            page: histPage,
            pageSize: 20,
          },
          signal,
        );
        if (!signal?.aborted) setHistoryData(data);
      } catch (cause) {
        if (!signal?.aborted) {
          setHistoryError(cause instanceof Error ? cause.message : t("Unable to load data"));
        }
      } finally {
        if (!signal?.aborted) setHistoryLoading(false);
      }
    },
    [histClassId, histStatus, histFrom, histTo, histPage, t],
  );

  useEffect(() => {
    if (tab !== "history" && tab !== "corrections") return;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void loadHistory(controller.signal);
    });
    return () => controller.abort();
  }, [tab, loadHistory]);

  const submitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionTarget || !correctionTarget.row.recordId || !selectedClass) return;
    if (corrReason.trim().length < 4) {
      setActionError("Enter at least 4 characters explaining the correction reason.");
      return;
    }
    setCorrSubmitting(true);
    setActionError(null);
    try {
      await teacherWebApi.createAttendanceCorrection({
        branchId: selectedClass.branchId,
        targetDomain: correctionTarget.domain,
        targetRecordId: correctionTarget.row.recordId,
        attendanceDate,
        requestedStatus: corrStatus,
        reason: corrReason.trim(),
      });
      setCorrectionTarget(null);
      setCorrReason("");
      setNotice("Attendance correction request submitted for approval.");
      void loadHistory();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not submit correction request.");
    } finally {
      setCorrSubmitting(false);
    }
  };

  if (contextLoading && !classesPayload) {
    return <TeacherLoadingState rows={6} />;
  }
  if (contextError && !classesPayload) {
    return <TeacherErrorState message={contextError} onRetry={() => void loadContext()} />;
  }

  const uniqueClassesForFilter = Array.from(
    new Map(
      (classesPayload?.classes ?? []).map((c) => [c.academicClassId, { id: c.academicClassId, name: c.className }]),
    ).values(),
  );

  return (
    <div className="space-y-5 pb-24 md:pb-8">
      <TeacherPageHeader
        title={t("Student Attendance")}
        subtitle={t("Manage attendance for your assigned classes.")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {!isOnline ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-2.5 py-1 text-xs font-medium text-[var(--warning)]">
                <WifiOff className="size-3.5" aria-hidden="true" />
                Offline
              </span>
            ) : null}
            {canSwitchToPeriod && activeRegister?.policy.recordingMethod !== "PERIOD_ONLY" ? (
              <div
                role="group"
                aria-label="Recording mode"
                className="inline-flex rounded-md border border-border bg-card p-0.5"
              >
                <button
                  type="button"
                  onClick={() =>
                    guardContextSwitch({
                      label: "switch to daily register",
                      apply: () => setRecordingMode("DAILY"),
                    })
                  }
                  className={`min-h-8 rounded px-2.5 text-xs font-medium transition-colors ${
                    recordingMode === "DAILY"
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t("Daily Register")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    guardContextSwitch({
                      label: "switch to period attendance",
                      apply: () => setRecordingMode("PERIOD"),
                    })
                  }
                  className={`min-h-8 rounded px-2.5 text-xs font-medium transition-colors ${
                    recordingMode === "PERIOD"
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t("Period Attendance")}
                </button>
              </div>
            ) : null}
            <button
              type="button"
              onClick={() =>
                guardContextSwitch({
                  label: "reload register",
                  apply: () => void loadRegister(undefined, { clearDirty: true }),
                })
              }
              aria-label="Reload register"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <RefreshCw className={`size-3.5 ${registerLoading ? "animate-spin" : ""}`} aria-hidden="true" />
              <span className="hidden sm:inline">{t("Reload Register")}</span>
            </button>
          </div>
        }
      />

      <TeacherTabs
        value={tab}
        onChange={setTab}
        label="Attendance workspace sections"
        items={[
          { value: "mark", label: t("Mark Attendance") },
          { value: "history", label: t("History") },
          {
            value: "corrections",
            label: t("Corrections"),
            count: historyData?.corrections.filter((c) => c.status === "PENDING").length,
          },
        ]}
      />

      {notice ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--success)]/30 bg-[var(--success)]/10 px-4 py-2.5 text-xs font-medium text-[var(--success)]"
        >
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-4 py-2.5 text-xs font-medium text-[var(--destructive)]"
        >
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss error">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {conflictBanner ? (
        <div
          role="alert"
          data-slot="surface"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-4 py-3 text-xs"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[var(--warning)]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-foreground">{t("Attendance has changed")}</p>
              <p className="text-muted-foreground">{conflictBanner.message}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadRegister(undefined, { clearDirty: false })}
              className="inline-flex min-h-8 items-center rounded-md border border-border bg-card px-3 font-medium text-foreground hover:bg-muted"
            >
              Keep Edits &amp; Refresh Server
            </button>
            <button
              type="button"
              onClick={() => void loadRegister(undefined, { clearDirty: true })}
              className="inline-flex min-h-8 items-center rounded-md bg-primary px-3 font-medium text-primary-foreground hover:opacity-90"
            >
              {t("Reload Register")}
            </button>
          </div>
        </div>
      ) : null}

      {hasSavedOfflineDraft && dirtyCount === 0 && tab === "mark" ? (
        <div
          role="status"
          data-slot="surface"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-primary/30 bg-[var(--accent)]/60 px-4 py-2.5 text-xs"
        >
          <span className="font-medium text-foreground">
            An offline draft is stored on this device for this class and date.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={restoreOfflineLocalDraft}
              className="rounded-md bg-primary px-2.5 py-1 font-medium text-primary-foreground"
            >
              Restore Offline Edits
            </button>
            <button
              type="button"
              onClick={clearOfflineLocalDraft}
              className="rounded-md border border-border bg-card px-2.5 py-1 font-medium text-muted-foreground"
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      {tab === "mark" ? (
        invalidScopeMessage ? (
          <TeacherEmptyState
            icon={<ShieldAlert className="size-5" aria-hidden="true" />}
            title={t("Class or section unavailable")}
            description={invalidScopeMessage}
            action={
              <Link
                href="/portal/teacher/classes"
                className="inline-flex min-h-9 items-center rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground"
              >
                {t("Back to My Classes")}
              </Link>
            }
          />
        ) : (classesPayload?.classes.length ?? 0) === 0 ? (
          <TeacherEmptyState
            icon={<CalendarDays className="size-5" aria-hidden="true" />}
            title={t("No classes assigned")}
            description={t("No teaching classes are currently assigned to your account in this session.")}
          />
        ) : (
          <div className="space-y-5">
            {/* Selection Controls */}
            <section
              data-slot="surface"
              aria-label="Class and date selector"
              className="grid grid-cols-1 gap-3 rounded-[10px] border border-border bg-card p-3.5 sm:grid-cols-2 lg:grid-cols-4 sm:p-4"
            >
              <label className="grid min-w-0 gap-1 text-xs font-medium text-muted-foreground">
                {t("Academic Session")}
                <select
                  aria-label={t("Academic Session")}
                  value={classesPayload?.context.academicSessionId ?? ""}
                  onChange={(e) => {
                    const nextSess = e.target.value;
                    if (!nextSess) return;
                    guardContextSwitch({
                      label: "switch academic session",
                      apply: () => {
                        void teacherWebApi.switchSession(nextSess).then(() => {
                          setSelectedClassKey("");
                          void loadContext();
                        });
                      },
                    });
                  }}
                  className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {(classesPayload?.context.availableSessions ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid min-w-0 gap-1 text-xs font-medium text-muted-foreground">
                {t("Class & Section")}
                <select
                  aria-label={t("Class & Section")}
                  value={selectedClassKey}
                  onChange={(e) => {
                    const nextKey = e.target.value;
                    guardContextSwitch({
                      label: "switch class or section",
                      apply: () => {
                        setSelectedClassKey(nextKey);
                        setDirtyEdits({});
                        setUndoStack([]);
                      },
                    });
                  }}
                  className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {(classesPayload?.classes ?? []).map((cls) => (
                    <option key={classKeyOf(cls)} value={classKeyOf(cls)}>
                      {[cls.className, cls.sectionName].filter(Boolean).join(" · ")}
                      {cls.branchName ? ` (${cls.branchName})` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid min-w-0 gap-1 text-xs font-medium text-muted-foreground">
                {t("Date")}
                <input
                  type="date"
                  aria-label={t("Date")}
                  value={attendanceDate}
                  max={classesPayload?.context.todayDate}
                  onChange={(e) => {
                    const nextDt = e.target.value;
                    if (!nextDt) return;
                    guardContextSwitch({
                      label: "change attendance date",
                      apply: () => {
                        manualDateSelectedRef.current = true;
                        setAttendanceDate(nextDt);
                        setDirtyEdits({});
                        setUndoStack([]);
                      },
                    });
                  }}
                  className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-sm text-foreground tabular-nums focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                />
              </label>

              {recordingMode === "PERIOD" ? (
                <label className="grid min-w-0 gap-1 text-xs font-medium text-muted-foreground">
                  {t("Period Attendance")}
                  <select
                    aria-label={t("Period Attendance")}
                    value={activePeriodEntryId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      guardContextSwitch({
                        label: "change period",
                        apply: () => {
                          setSelectedPeriodEntryId(nextId);
                          setDirtyEdits({});
                          setUndoStack([]);
                        },
                      });
                    }}
                    className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {matchingPeriods.length === 0 ? (
                      <option value="">No scheduled periods on this date</option>
                    ) : (
                      matchingPeriods.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.startTime}–{p.endTime} · {p.subjectName}
                        </option>
                      ))
                    )}
                  </select>
                </label>
              ) : (
                <div className="flex flex-col justify-end text-xs text-muted-foreground">
                  <span className="font-medium text-foreground truncate">
                    {selectedClass?.branchName ?? ""}
                  </span>
                  <span className="truncate">
                    {selectedClass?.isClassTeacher ? t("Class Teacher") : t("Subject Teacher")}
                  </span>
                </div>
              )}
            </section>

            {registerLoading && !activeRegister ? (
              <TeacherLoadingState rows={6} />
            ) : registerError && !activeRegister ? (
              <TeacherErrorState message={registerError} onRetry={() => void loadRegister()} />
            ) : recordingMode === "PERIOD" && matchingPeriods.length === 0 ? (
              <TeacherEmptyState
                icon={<Clock3 className="size-5" aria-hidden="true" />}
                title="No scheduled teaching period"
                description="No published period slot matches this class and section on the selected date."
              />
            ) : activeRegister ? (
              <>
                {/* Status & Completion Progress Card */}
                <section
                  data-slot="surface"
                  className="space-y-3 rounded-[10px] border border-border bg-card p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <h2 className="text-base font-semibold text-foreground">
                        {[selectedClass?.className, selectedClass?.sectionName].filter(Boolean).join(" · ")}
                      </h2>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {liveCounts.totalEligible} eligible students · {liveCounts.markedCount} /{" "}
                        {liveCounts.totalEligible} marked
                        {activeRegister.policy.name ? ` · ${activeRegister.policy.name}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {dirtyCount > 0 ? (
                        <TeacherStatusIndicator label={`${dirtyCount} unsaved`} tone="warning" />
                      ) : null}
                      {activeRegister.isHoliday ? (
                        <TeacherStatusIndicator label="Holiday · Read Only" tone="neutral" />
                      ) : (
                        <TeacherStatusIndicator
                          label={sessionState.replace(/_/g, " ")}
                          tone={
                            sessionState === "FINALIZED" ||
                            sessionState === "LOCKED" ||
                            sessionState === "SUBMITTED"
                              ? "success"
                              : "warning"
                          }
                        />
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={liveCounts.pct}
                      className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${liveCounts.pct}%` }}
                      />
                    </div>
                    <span className="tabular-nums text-xs font-semibold text-foreground">
                      {liveCounts.pct}%
                    </span>
                  </div>
                  {leaveConflicts.length > 0 ? (
                    <p
                      role="status"
                      className="rounded-md border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-3 py-2 text-xs text-foreground"
                    >
                      Approved student leave overlaps existing attendance for{" "}
                      <strong>{leaveConflicts.map((c) => c.studentName).join(", ")}</strong>. Review
                      before finalizing.
                    </p>
                  ) : null}
                </section>

                {/* Horizontal 6-Metric Summary Strip */}
                <section
                  data-slot="surface"
                  aria-label="Attendance summary metrics"
                  className="grid grid-cols-3 divide-x divide-y divide-border rounded-[10px] border border-border bg-card sm:grid-cols-6 sm:divide-y-0"
                >
                  {[
                    { label: t("Present"), count: liveCounts.presentCount, cls: "text-[var(--success)]" },
                    { label: t("Absent"), count: liveCounts.absentCount, cls: "text-[var(--destructive)]" },
                    { label: t("Late"), count: liveCounts.lateCount, cls: "text-[var(--warning)]" },
                    { label: t("Half Day"), count: liveCounts.halfDayCount, cls: "text-[var(--warning)]" },
                    { label: t("Leave"), count: liveCounts.approvedLeaveCount, cls: "text-primary" },
                    { label: t("Unmarked"), count: liveCounts.unmarkedCount, cls: "text-muted-foreground" },
                  ].map((item) => (
                    <div key={item.label} className="flex min-w-0 flex-col items-center px-2 py-2.5 text-center">
                      <span className="truncate text-[11px] font-medium text-muted-foreground">
                        {item.label}
                      </span>
                      <strong className={`tabular-nums text-lg font-semibold sm:text-xl ${item.cls}`}>
                        {String(item.count).padStart(2, "0")}
                      </strong>
                    </div>
                  ))}
                </section>

                {/* Fast Controls & Search */}
                <section
                  data-slot="surface"
                  className="space-y-3 rounded-[10px] border border-border bg-card p-3.5 sm:p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="relative min-w-0 flex-1 sm:max-w-xs">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t("Search student or roll number...")}
                        aria-label={t("Search student or roll number...")}
                        className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      />
                    </div>
                    <select
                      aria-label={t("Filter Status")}
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="NOT_MARKED">{t("Unmarked")}</option>
                      <option value="PRESENT">{t("Present")}</option>
                      <option value="ABSENT">{t("Absent")}</option>
                      <option value="LATE">{t("Late")}</option>
                      <option value="HALF_DAY">{t("Half Day")}</option>
                      <option value="APPROVED_LEAVE">{t("Leave")}</option>
                    </select>
                  </div>

                  {!isLocked ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleMarkRemainingPresent}
                        disabled={liveCounts.unmarkedCount === 0}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-foreground)] hover:opacity-90 disabled:opacity-50"
                      >
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        {t("Mark Remaining Present")}
                      </button>
                      <button
                        type="button"
                        onClick={handleMarkAllPresentRequest}
                        className="inline-flex min-h-8 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        {t("Mark All Present")}
                      </button>
                      {liveCounts.unmarkedCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => setStatusFilter("NOT_MARKED")}
                          className="inline-flex min-h-8 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          {t("Review Unmarked")} ({liveCounts.unmarkedCount})
                        </button>
                      ) : null}
                      {undoStack.length > 0 ? (
                        <button
                          type="button"
                          onClick={handleUndo}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          <RotateCcw className="size-3.5" aria-hidden="true" />
                          {t("Undo")}
                        </button>
                      ) : null}
                      {dirtyCount > 0 ? (
                        <button
                          type="button"
                          onClick={handleClearChanges}
                          className="inline-flex min-h-8 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
                        >
                          {t("Clear Changes")}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </section>

                {/* Roster List / Table */}
                {filteredRoster.length === 0 ? (
                  <TeacherEmptyState
                    icon={<Search className="size-5" aria-hidden="true" />}
                    title={t("No Students Found")}
                    description="Adjust your search or status filter."
                    action={
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setStatusFilter("ALL");
                        }}
                        className="inline-flex min-h-9 items-center rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground"
                      >
                        {t("Clear Filters")}
                      </button>
                    }
                  />
                ) : (
                  <section
                    data-slot="surface"
                    className="overflow-hidden rounded-[10px] border border-border bg-card"
                  >
                    {/* Desktop Register Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-border bg-[var(--teacher-surface-subtle)] text-xs font-medium text-muted-foreground">
                          <tr>
                            <th className="w-16 px-4 py-2.5">Roll</th>
                            <th className="px-4 py-2.5">Student</th>
                            <th className="px-4 py-2.5">Attendance Status</th>
                            <th className="px-4 py-2.5 text-right">{t("Remarks")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {filteredRoster.map((row) => {
                            const rowProtected =
                              isLocked ||
                              row.status === "APPROVED_LEAVE" ||
                              row.status === "NOT_REQUIRED";
                            return (
                              <tr key={row.studentEnrollmentId} className="hover:bg-[var(--teacher-surface-subtle)]">
                                <td className="tabular-nums px-4 py-3 text-xs font-medium text-muted-foreground">
                                  {row.rollNumber ?? "—"}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="font-medium text-foreground">{row.studentName}</div>
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                                    <span>{row.admissionNumber}</span>
                                    {row.percentageSummary?.status === "AVAILABLE" ? (
                                      <span>· {row.percentageSummary.percentage}% att.</span>
                                    ) : null}
                                    {row.hasLeaveConflict ? (
                                      <span className="font-medium text-[var(--warning)]">
                                        · Approved Leave ({row.leaveTypeName})
                                      </span>
                                    ) : null}
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  {row.status === "APPROVED_LEAVE" || row.status === "NOT_REQUIRED" ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                                      <Lock className="size-3.5 text-primary" aria-hidden="true" />
                                      {statusLabel(row.status, t)}
                                    </span>
                                  ) : (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {(
                                        [
                                          { code: "PRESENT", short: "P", full: t("Present"), Icon: CheckCircle2 },
                                          { code: "ABSENT", short: "A", full: t("Absent"), Icon: XCircle },
                                          { code: "LATE", short: "L", full: t("Late"), Icon: Clock3 },
                                          { code: "HALF_DAY", short: "HD", full: t("Half Day"), Icon: MinusCircle },
                                        ] as const
                                      ).map((btn) => {
                                        const active = row.status === btn.code;
                                        const activeStyle =
                                          btn.code === "PRESENT"
                                            ? "border-[var(--success)] bg-[var(--success)] text-white"
                                            : btn.code === "ABSENT"
                                              ? "border-[var(--destructive)] bg-[var(--destructive)] text-white"
                                              : "border-[var(--warning)] bg-[var(--warning)] text-white";
                                        return (
                                          <button
                                            key={btn.code}
                                            type="button"
                                            disabled={rowProtected}
                                            aria-pressed={active}
                                            aria-label={`${row.studentName}: ${btn.full}`}
                                            onClick={() => setStudentStatus(row, btn.code)}
                                            className={`inline-flex min-h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                                              active
                                                ? activeStyle
                                                : "border-border bg-background text-foreground hover:bg-muted"
                                            }`}
                                          >
                                            <btn.Icon className="size-3.5 shrink-0" aria-hidden="true" />
                                            <span>{btn.short}</span>
                                          </button>
                                        );
                                      })}
                                      {row.status === "LATE" && !rowProtected ? (
                                        <label className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                          <span className="sr-only">{t("Late Minutes")}</span>
                                          <input
                                            type="number"
                                            min={0}
                                            max={360}
                                            aria-label={`${row.studentName} ${t("Late Minutes")}`}
                                            value={row.lateMinutes}
                                            onChange={(e) =>
                                              setStudentLateMinutes(row, Number(e.target.value))
                                            }
                                            className="h-8 w-16 rounded border border-input bg-background px-1.5 text-center tabular-nums text-xs text-foreground"
                                          />
                                          <span>m</span>
                                        </label>
                                      ) : row.status === "LATE" && row.lateMinutes > 0 ? (
                                        <span className="tabular-nums text-xs text-muted-foreground">
                                          +{row.lateMinutes}m
                                        </span>
                                      ) : null}
                                    </div>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  {editingRemarkStudentId === row.studentId && !isLocked ? (
                                    <div className="flex items-center justify-end gap-1.5">
                                      <input
                                        type="text"
                                        maxLength={400}
                                        value={remarkDraft}
                                        onChange={(e) => setRemarkDraft(e.target.value)}
                                        placeholder="Optional note..."
                                        aria-label={`Remark for ${row.studentName}`}
                                        className="h-8 w-44 rounded border border-input bg-background px-2 text-xs text-foreground"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => saveRowRemark(row)}
                                        className="rounded bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
                                      >
                                        Save
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingRemarkStudentId(null)}
                                        className="rounded border border-border px-2 py-1 text-xs text-muted-foreground"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : isLocked && row.recordId ? (
                                    <div className="flex items-center justify-end gap-2">
                                      {row.remarks ? (
                                        <span className="max-w-36 truncate text-xs text-muted-foreground">
                                          {row.remarks}
                                        </span>
                                      ) : null}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCorrectionTarget({
                                            row,
                                            domain:
                                              recordingMode === "PERIOD"
                                                ? "STUDENT_PERIOD"
                                                : "STUDENT_DAILY",
                                          });
                                          setCorrStatus(
                                            row.status === "PRESENT" ? "ABSENT" : "PRESENT",
                                          );
                                          setCorrReason("");
                                        }}
                                        className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-primary hover:bg-muted"
                                      >
                                        {t("Request Correction")}
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={rowProtected}
                                      onClick={() => {
                                        setEditingRemarkStudentId(row.studentId);
                                        setRemarkDraft(row.remarks ?? "");
                                      }}
                                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline disabled:opacity-50"
                                    >
                                      <MessageSquarePlus className="size-3.5" aria-hidden="true" />
                                      <span className="max-w-28 truncate">
                                        {row.remarks ? row.remarks : t("Add Remark")}
                                      </span>
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Touch Card Rows (320px+) */}
                    <ul className="divide-y divide-border md:hidden">
                      {filteredRoster.map((row) => {
                        const rowProtected =
                          isLocked ||
                          row.status === "APPROVED_LEAVE" ||
                          row.status === "NOT_REQUIRED";
                        return (
                          <li key={row.studentEnrollmentId} className="space-y-2.5 p-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {row.rollNumber ? `${row.rollNumber}. ` : ""}
                                  {row.studentName}
                                </p>
                                <p className="tabular-nums text-xs text-muted-foreground">
                                  {row.admissionNumber}
                                </p>
                              </div>
                              {isLocked && row.recordId ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCorrectionTarget({
                                      row,
                                      domain:
                                        recordingMode === "PERIOD"
                                          ? "STUDENT_PERIOD"
                                          : "STUDENT_DAILY",
                                    });
                                    setCorrStatus(row.status === "PRESENT" ? "ABSENT" : "PRESENT");
                                    setCorrReason("");
                                  }}
                                  className="shrink-0 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-primary"
                                >
                                  Correct
                                </button>
                              ) : !rowProtected ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editingRemarkStudentId === row.studentId) {
                                      setEditingRemarkStudentId(null);
                                    } else {
                                      setEditingRemarkStudentId(row.studentId);
                                      setRemarkDraft(row.remarks ?? "");
                                    }
                                  }}
                                  className="shrink-0 text-xs font-medium text-primary"
                                >
                                  {row.remarks ? "Note*" : "Note"}
                                </button>
                              ) : null}
                            </div>

                            {row.status === "APPROVED_LEAVE" || row.status === "NOT_REQUIRED" ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                                <Lock className="size-3.5 text-primary" aria-hidden="true" />
                                {statusLabel(row.status, t)}
                              </span>
                            ) : (
                              <div className="grid grid-cols-4 gap-1.5">
                                {(
                                  [
                                    { code: "PRESENT", short: "P", Icon: CheckCircle2 },
                                    { code: "ABSENT", short: "A", Icon: XCircle },
                                    { code: "LATE", short: "L", Icon: Clock3 },
                                    { code: "HALF_DAY", short: "HD", Icon: MinusCircle },
                                  ] as const
                                ).map((btn) => {
                                  const active = row.status === btn.code;
                                  const activeStyle =
                                    btn.code === "PRESENT"
                                      ? "border-[var(--success)] bg-[var(--success)] text-white"
                                      : btn.code === "ABSENT"
                                        ? "border-[var(--destructive)] bg-[var(--destructive)] text-white"
                                        : "border-[var(--warning)] bg-[var(--warning)] text-white";
                                  return (
                                    <button
                                      key={btn.code}
                                      type="button"
                                      disabled={rowProtected}
                                      onClick={() => setStudentStatus(row, btn.code)}
                                      className={`inline-flex min-h-10 items-center justify-center gap-1 rounded-md border text-xs font-semibold ${
                                        active
                                          ? activeStyle
                                          : "border-border bg-background text-foreground"
                                      }`}
                                    >
                                      <btn.Icon className="size-3.5 shrink-0" aria-hidden="true" />
                                      <span>{btn.short}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {row.status === "LATE" && !rowProtected ? (
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <span>{t("Late Minutes")}:</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={360}
                                  value={row.lateMinutes}
                                  onChange={(e) =>
                                    setStudentLateMinutes(row, Number(e.target.value))
                                  }
                                  className="h-8 w-20 rounded border border-input bg-background px-2 tabular-nums text-xs text-foreground"
                                />
                              </div>
                            ) : null}

                            {editingRemarkStudentId === row.studentId && !rowProtected ? (
                              <div className="flex items-center gap-1.5 pt-1">
                                <input
                                  type="text"
                                  maxLength={400}
                                  value={remarkDraft}
                                  onChange={(e) => setRemarkDraft(e.target.value)}
                                  placeholder="Optional remark..."
                                  className="h-9 min-w-0 flex-1 rounded border border-input bg-background px-2 text-xs text-foreground"
                                />
                                <button
                                  type="button"
                                  onClick={() => saveRowRemark(row)}
                                  className="h-9 rounded bg-primary px-3 text-xs font-medium text-primary-foreground"
                                >
                                  Save
                                </button>
                              </div>
                            ) : row.remarks ? (
                              <p className="text-xs text-muted-foreground">{row.remarks}</p>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}

                {/* Sticky Footer Action Bar */}
                {!isLocked ? (
                  <div className="sticky bottom-16 z-20 rounded-[10px] border border-border bg-card/95 px-4 py-3 shadow-sm backdrop-blur md:bottom-3">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {liveCounts.unmarkedCount > 0 ? (
                          <span>
                            <strong className="text-foreground">{liveCounts.unmarkedCount}</strong>{" "}
                            student(s) remaining
                          </span>
                        ) : (
                          <span className="font-medium text-[var(--success)]">
                            All eligible students marked
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={saving || registerLoading}
                          onClick={() => void persistRegister(false)}
                          className="inline-flex min-h-9 items-center rounded-md border border-border bg-background px-3.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                        >
                          {saving ? "Saving..." : t("Save Draft")}
                        </button>
                        <button
                          type="button"
                          disabled={saving || registerLoading || liveCounts.totalEligible === 0}
                          onClick={() => setShowReviewModal(true)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                        >
                          <Send className="size-3.5" aria-hidden="true" />
                          {t("Review & Submit")}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        )
      ) : tab === "history" ? (
        <div className="space-y-4">
          <section
            data-slot="surface"
            className="grid grid-cols-1 gap-2.5 rounded-[10px] border border-border bg-card p-3.5 sm:grid-cols-2 lg:grid-cols-5 sm:p-4"
          >
            <select
              aria-label={t("Class")}
              value={histClassId}
              onChange={(e) => {
                setHistClassId(e.target.value);
                setHistPage(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="">All Classes</option>
              {uniqueClassesForFilter.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              aria-label={t("Filter Status")}
              value={histStatus}
              onChange={(e) => {
                setHistStatus(e.target.value);
                setHistPage(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="">All States</option>
              <option value="DRAFT">Draft</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="FINALIZED">Finalized</option>
              <option value="LOCKED">Locked</option>
            </select>
            <input
              type="date"
              aria-label="From date"
              value={histFrom}
              onChange={(e) => {
                setHistFrom(e.target.value);
                setHistPage(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground tabular-nums"
            />
            <input
              type="date"
              aria-label="To date"
              value={histTo}
              onChange={(e) => {
                setHistTo(e.target.value);
                setHistPage(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground tabular-nums"
            />
            <button
              type="button"
              onClick={() => {
                setHistClassId("");
                setHistStatus("");
                setHistFrom("");
                setHistTo("");
                setHistPage(1);
              }}
              className="inline-flex h-9 items-center justify-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              {t("Clear Filters")}
            </button>
          </section>

          {historyLoading && !historyData ? (
            <TeacherLoadingState rows={4} />
          ) : historyError ? (
            <TeacherErrorState message={historyError} onRetry={() => void loadHistory()} />
          ) : (historyData?.sessions.length ?? 0) === 0 ? (
            <TeacherEmptyState
              icon={<HistoryIcon className="size-5" aria-hidden="true" />}
              title="No attendance registers recorded"
              description="Submitted or draft attendance registers matching your filters appear here."
            />
          ) : (
            <TeacherSectionCard title={t("Attendance History")}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Class</th>
                      <th className="px-4 py-2.5">Mode</th>
                      <th className="px-4 py-2.5">Marked</th>
                      <th className="px-4 py-2.5">State</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {historyData!.sessions.map((s) => (
                      <tr key={s.id} className="hover:bg-[var(--teacher-surface-subtle)]">
                        <td className="tabular-nums px-4 py-2.5 text-xs text-foreground">
                          {s.attendanceDate}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-foreground">
                          {[s.className, s.sectionName].filter(Boolean).join(" · ")}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">
                          {s.recordingMode}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-xs text-muted-foreground">
                          {s.markedCount}/{s.totalEligible}
                        </td>
                        <td className="px-4 py-2.5">
                          <TeacherStatusIndicator
                            label={s.submissionState.replace(/_/g, " ")}
                            tone={
                              s.submissionState === "FINALIZED" ||
                              s.submissionState === "SUBMITTED"
                                ? "success"
                                : "warning"
                            }
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              manualDateSelectedRef.current = true;
                              setAttendanceDate(s.attendanceDate);
                              setSelectedClassKey(`${s.classId}::${s.sectionId ?? "ALL"}`);
                              setRecordingMode(s.recordingMode === "PERIOD" ? "PERIOD" : "DAILY");
                              setDirtyEdits({});
                              setTab("mark");
                            }}
                            className="text-xs font-semibold text-primary hover:underline"
                          >
                            Open Register
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                <span className="tabular-nums">
                  Page {historyData!.pagination.page} of {historyData!.pagination.totalPages} (
                  {historyData!.pagination.totalCount} total)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={historyData!.pagination.page <= 1}
                    onClick={() => setHistPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-8 items-center gap-1 rounded border border-border px-2.5 disabled:opacity-40"
                  >
                    <ChevronLeft className="size-3.5" aria-hidden="true" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={!historyData!.pagination.hasMore}
                    onClick={() => setHistPage((p) => p + 1)}
                    className="inline-flex h-8 items-center gap-1 rounded border border-border px-2.5 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </TeacherSectionCard>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {historyLoading && !historyData ? (
            <TeacherLoadingState rows={4} />
          ) : historyError ? (
            <TeacherErrorState message={historyError} onRetry={() => void loadHistory()} />
          ) : (historyData?.corrections.length ?? 0) === 0 ? (
            <TeacherEmptyState
              icon={<AlertCircle className="size-5" aria-hidden="true" />}
              title="No correction requests yet"
              description="Open a submitted or finalized register and select Request Correction on any student row."
            />
          ) : (
            <TeacherSectionCard title={t("Correction History")}>
              <div className="divide-y divide-border">
                {historyData!.corrections.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-foreground tabular-nums">
                        {c.attendanceDate} · {c.previousStatus} → {c.requestedStatus}
                      </p>
                      <p className="text-xs text-muted-foreground">{c.reason}</p>
                      {c.reviewNotes ? (
                        <p className="text-xs text-foreground">Reviewer note: {c.reviewNotes}</p>
                      ) : null}
                    </div>
                    <TeacherStatusIndicator
                      label={c.status}
                      tone={
                        c.status === "APPROVED"
                          ? "success"
                          : c.status === "REJECTED"
                            ? "error"
                            : "warning"
                      }
                    />
                  </div>
                ))}
              </div>
            </TeacherSectionCard>
          )}
        </div>
      )}

      {/* Review & Submit Modal */}
      {showReviewModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-submit-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-[12px] border border-border bg-card p-5 shadow-lg">
            <h3 id="review-submit-title" className="text-base font-semibold text-foreground">
              {t("Confirm Submission")}
            </h3>
            <p className="text-xs text-muted-foreground">
              Review daily counts for {[selectedClass?.className, selectedClass?.sectionName].filter(Boolean).join(" · ")}{" "}
              on {attendanceDate}.
            </p>
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/30 p-3 text-center text-xs">
              <div>
                <div className="text-muted-foreground">{t("Present")}</div>
                <strong className="tabular-nums text-base text-[var(--success)]">{liveCounts.presentCount}</strong>
              </div>
              <div>
                <div className="text-muted-foreground">{t("Absent")}</div>
                <strong className="tabular-nums text-base text-[var(--destructive)]">{liveCounts.absentCount}</strong>
              </div>
              <div>
                <div className="text-muted-foreground">{t("Late")} / {t("Half Day")}</div>
                <strong className="tabular-nums text-base text-[var(--warning)]">
                  {liveCounts.lateCount} / {liveCounts.halfDayCount}
                </strong>
              </div>
            </div>
            {liveCounts.unmarkedCount > 0 ? (
              <p className="rounded-md border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-3 py-2 text-xs font-medium text-[var(--destructive)]">
                {liveCounts.unmarkedCount} student(s) remain unmarked. Mark remaining students before
                submitting attendance.
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="inline-flex min-h-9 items-center rounded-md border border-border px-3 text-xs font-medium text-foreground"
              >
                Cancel
              </button>
              {liveCounts.unmarkedCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowReviewModal(false);
                    setStatusFilter("NOT_MARKED");
                  }}
                  className="inline-flex min-h-9 items-center rounded-md bg-primary px-3.5 text-xs font-semibold text-primary-foreground"
                >
                  {t("Review Unmarked")}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void persistRegister(true)}
                  className="inline-flex min-h-9 items-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? "Submitting..." : t("Submit Register")}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Mark All Present Confirmation */}
      {showConfirmMarkAll ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm space-y-4 rounded-[12px] border border-border bg-card p-5 shadow-lg">
            <h3 className="text-base font-semibold text-foreground">{t("Mark All Present")}</h3>
            <p className="text-xs text-muted-foreground">
              Replace existing marked statuses (excluding Approved Leave and Holiday rows) with
              Present?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmMarkAll(false)}
                className="min-h-9 rounded-md border border-border px-3 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleMarkAllPresentConfirmed}
                className="min-h-9 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Unsaved Changes Guard Modal */}
      {pendingSwitch ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm space-y-4 rounded-[12px] border border-border bg-card p-5 shadow-lg">
            <h3 className="text-base font-semibold text-foreground">{t("Unsaved Changes")}</h3>
            <p className="text-xs text-muted-foreground">
              You have {dirtyCount} unsaved attendance change(s). Discard changes to {pendingSwitch.label}?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingSwitch(null)}
                className="min-h-9 rounded-md border border-border px-3 text-xs font-medium text-foreground"
              >
                {t("Keep Editing")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const act = pendingSwitch.apply;
                  setPendingSwitch(null);
                  act();
                }}
                className="min-h-9 rounded-md bg-[var(--destructive)] px-3.5 text-xs font-semibold text-white"
              >
                {t("Discard Changes")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Request Correction Modal */}
      {correctionTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={(e) => void submitCorrection(e)}
            className="w-full max-w-md space-y-4 rounded-[12px] border border-border bg-card p-5 shadow-lg"
          >
            <h3 className="text-base font-semibold text-foreground">{t("Request Correction")}</h3>
            <p className="text-xs text-muted-foreground">
              {correctionTarget.row.studentName} · Current:{" "}
              <strong>{correctionTarget.row.status}</strong> ({attendanceDate})
            </p>
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Requested Status
              <select
                value={corrStatus}
                onChange={(e) => setCorrStatus(e.target.value as AttendanceStatus)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
              >
                <option value="PRESENT">{t("Present")}</option>
                <option value="ABSENT">{t("Absent")}</option>
                <option value="LATE">{t("Late")}</option>
                <option value="HALF_DAY">{t("Half Day")}</option>
                <option value="EXCUSED_ABSENCE">Excused Absence</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Reason
              <textarea
                rows={3}
                required
                minLength={4}
                maxLength={500}
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
                placeholder="Explain why the submitted record requires correction..."
                className="rounded-md border border-input bg-background p-2.5 text-sm text-foreground"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectionTarget(null)}
                className="min-h-9 rounded-md border border-border px-3 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={corrSubmitting}
                className="min-h-9 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:opacity-50"
              >
                {corrSubmitting ? "Submitting..." : t("Request Correction")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
