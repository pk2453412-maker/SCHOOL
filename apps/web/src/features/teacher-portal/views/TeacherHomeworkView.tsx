"use client";

import { loadTeacherRoster } from "@arclivo/portal-core";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  Eye,
  FileText,
  Paperclip,
  Plus,
  Send,
  Trash2,
  Upload,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import {
  CANONICAL_ASSIGNMENT_TYPES,
  CANONICAL_SUBMISSION_MODES,
  PENDING_TEACHER_REVIEW_STATUSES,
  formatZonedDateTimeLabel,
  getSubmissionModeLabel,
  resolveRequestedClassroomSelection,
  utcIsoToZonedDateAndTime,
  validateTeacherEvaluationMarks,
  zonedDateTimeToUtcIso,
} from "@arclivo/portal-core";
import {
  teacherWebApi,
  type TeacherClassSummary,
  type TeacherLmsAssignmentItem,
  type TeacherLmsClassroomItem,
  type TeacherLmsRubricItem,
  type TeacherLmsSubmissionItem,
  type TeacherStudentDirectoryItem,
} from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherMetricCard,
  TeacherPageHeader,
  TeacherSearchInput,
  TeacherStatusIndicator,
  TeacherTabs,
  useTeacherT,
} from "../TeacherPrimitives";

type HomeworkTabKey =
  | "ALL"
  | "PUBLISHED"
  | "SCHEDULED"
  | "DRAFT"
  | "CLOSED"
  | "submissions";

interface LocalHomeworkDraft {
  editingId: string | null;
  classroomId: string;
  assignmentType: string;
  title: string;
  instructions: string;
  submissionMode: string;
  isGraded: boolean;
  maxMarks: string;
  rubricId: string;
  allowLateSubmission: boolean;
  gracePeriodMinutes: string;
  allowResubmission: boolean;
  publishFeedbackImmediately: boolean;
  scheduleRelease: boolean;
  availableDate: string;
  availableTime: string;
  dueDate: string;
  dueTime: string;
  targetAll: boolean;
  audienceStudentIds: string[];
  attachments: Array<{ fileAssetId: string; label: string }>;
  savedAtIso: string;
}

const DRAFT_STORAGE_PREFIX = "arclivo:teacher-portal:hw-draft:v1";

function statusTone(status: string): "success" | "warning" | "accent" | "error" | "neutral" {
  switch (status) {
    case "PUBLISHED":
    case "GRADED":
      return "success";
    case "SCHEDULED":
    case "RETURNED":
    case "SUBMITTED_LATE":
      return "warning";
    case "SUBMITTED":
    case "RESUBMITTED":
    case "UNDER_REVIEW":
      return "accent";
    case "CANCELLED":
      return "error";
    default:
      return "neutral";
  }
}

function defaultTomorrowDateIso(schoolToday?: string): string {
  const base = schoolToday ? new Date(`${schoolToday}T12:00:00Z`) : new Date();
  const next = new Date(base.getTime() + 86_400_000);
  return next.toISOString().slice(0, 10);
}

export function TeacherHomeworkView({
  initialAssignmentId,
  defaultTab,
}: {
  initialAssignmentId?: string;
  defaultTab?: HomeworkTabKey;
}) {
  const { t, locale } = useTeacherT();
  const sp = useSearchParams();

  const urlTabRaw = sp.get("tab");
  const urlAssignmentId = sp.get("assignmentId") ?? initialAssignmentId ?? "";
  const urlClassId = sp.get("classId") ?? "";
  const urlSectionId = sp.get("sectionId") ?? "";
  const urlSubjectId = sp.get("subjectId") ?? "";
  const urlAction = sp.get("action") ?? "";

  const resolvedDefaultTab: HomeworkTabKey =
    defaultTab ??
    (urlTabRaw === "submissions"
      ? "submissions"
      : urlTabRaw === "DRAFT" || urlTabRaw === "PUBLISHED" || urlTabRaw === "SCHEDULED" || urlTabRaw === "CLOSED"
        ? urlTabRaw
        : "ALL");

  const [tab, setTab] = useState<HomeworkTabKey>(resolvedDefaultTab);
  const [classrooms, setClassrooms] = useState<TeacherLmsClassroomItem[]>([]);
  const [teacherClasses, setTeacherClasses] = useState<TeacherClassSummary[]>([]);
  const [assignments, setAssignments] = useState<TeacherLmsAssignmentItem[]>([]);
  const [submissions, setSubmissions] = useState<TeacherLmsSubmissionItem[]>([]);
  const [rubrics, setRubrics] = useState<TeacherLmsRubricItem[]>([]);
  const [schoolTimezone, setSchoolTimezone] = useState("Asia/Kolkata");
  const [schoolToday, setSchoolToday] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState(urlClassId || "ALL");
  const [subjectFilter, setSubjectFilter] = useState(urlSubjectId || "ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [subFilterAssignmentId, setSubFilterAssignmentId] = useState(urlAssignmentId);
  const [subStatusFilter, setSubStatusFilter] = useState<
    "ALL" | "PENDING" | "GRADED" | "RETURNED" | "LATE"
  >("ALL");
  const [subSearch, setSubSearch] = useState("");
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);

  // Detail modal/panel state
  const [detailAssignmentId, setDetailAssignmentId] = useState<string | null>(
    !urlTabRaw && urlAssignmentId ? urlAssignmentId : null,
  );
  const [detailSubTab, setDetailSubTab] = useState<"overview" | "submissions" | "settings">("overview");
  const [extendDueDate, setExtendDueDate] = useState("");
  const [extendDueTime, setExtendDueTime] = useState("23:59");
  const [extensionStudentIds, setExtensionStudentIds] = useState<string[]>([]);
  const [extensionOpen, setExtensionOpen] = useState(false);

  // Create / Edit Homework state
  const [editorOpen, setEditorOpen] = useState(urlAction === "create");
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [classroomId, setClassroomId] = useState("");
  const [classroomSelectionError, setClassroomSelectionError] = useState<string | null>(null);
  const [assignmentType, setAssignmentType] = useState("HOMEWORK");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [submissionMode, setSubmissionMode] = useState("TEXT");
  const [isGraded, setIsGraded] = useState(true);
  const [maxMarks, setMaxMarks] = useState("20");
  const [rubricId, setRubricId] = useState("");
  const [allowLateSubmission, setAllowLateSubmission] = useState(false);
  const [gracePeriodMinutes, setGracePeriodMinutes] = useState("0");
  const [allowResubmission, setAllowResubmission] = useState(true);
  const [publishFeedbackImmediately, setPublishFeedbackImmediately] = useState(false);
  const [scheduleRelease, setScheduleRelease] = useState(false);
  const [availableDate, setAvailableDate] = useState("");
  const [availableTime, setAvailableTime] = useState("08:00");
  const [dueDate, setDueDate] = useState(() => defaultTomorrowDateIso());
  const [dueTime, setDueTime] = useState("23:59");
  const [targetAll, setTargetAll] = useState(true);
  const [audienceStudentIds, setAudienceStudentIds] = useState<string[]>([]);
  const [classStudents, setClassStudents] = useState<TeacherStudentDirectoryItem[]>([]);
  const [rosterFailed, setRosterFailed] = useState(false);
  const [reloadRoster, setReloadRoster] = useState(0);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [attachments, setAttachments] = useState<Array<{ fileAssetId: string; label: string }>>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [savingForm, setSavingForm] = useState(false);
  const [confirmPublishId, setConfirmPublishId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [recoveredLocalDraft, setRecoveredLocalDraft] = useState<LocalHomeworkDraft | null>(null);

  // Rubric builder mini-modal
  const [rubricModalOpen, setRubricModalOpen] = useState(false);
  const [rubricTitle, setRubricTitle] = useState("");
  const [rubricCriteria, setRubricCriteria] = useState<Array<{ title: string; maxMarks: string }>>([
    { title: "Accuracy & Completeness", maxMarks: "10" },
    { title: "Presentation & Clarity", maxMarks: "10" },
  ]);

  // Submission evaluation state
  const [evalDraftState, setEvalDraftState] = useState<{
    key: string;
    marks?: string;
    feedback?: string;
    criterionScores?: Record<string, string>;
  } | null>(null);
  const [savingEval, setSavingEval] = useState(false);

  // Sync URL query params if navigation changes while mounted
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      if (urlTabRaw === "submissions") {
        setTab("submissions");
        setDetailAssignmentId(null);
      } else if (urlAssignmentId && !urlTabRaw) {
        setDetailAssignmentId(urlAssignmentId);
      }
      if (urlAssignmentId) {
        setSubFilterAssignmentId(urlAssignmentId);
      }
    });
    return () => {
      active = false;
    };
  }, [urlTabRaw, urlAssignmentId]);

  const loadAll = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [clsRoomsRes, classesRes, asgRes, subRes, rubRes] = await Promise.all([
        teacherWebApi.lmsClassrooms(signal),
        teacherWebApi.classes({}, signal).catch(() => null),
        teacherWebApi.lmsAssignments(undefined, signal),
        teacherWebApi.lmsSubmissions(undefined, signal).catch(() => ({ submissions: [] })),
        teacherWebApi.lmsRubrics(signal).catch(() => ({ rubrics: [] })),
      ]);
      if (signal?.aborted) return;

      const rooms = clsRoomsRes.classrooms ?? [];
      setClassrooms(rooms);
      setTeacherClasses(classesRes?.classes ?? []);
      const tz = classesRes?.context.schoolTimezone ?? asgRes.assignments[0]?.schoolTimezone ?? "Asia/Kolkata";
      const td = classesRes?.context.todayDate ?? new Date().toISOString().slice(0, 10);
      setSchoolTimezone(tz);
      setSchoolToday(td);
      setAssignments(asgRes.assignments ?? []);
      setSubmissions(subRes.submissions ?? []);
      setRubrics(rubRes.rubrics ?? []);

      setDueDate((prev) => (prev ? prev : defaultTomorrowDateIso(td)));
      setAvailableDate((prev) => (prev ? prev : td));

      const selection = resolveRequestedClassroomSelection({
        classrooms: rooms,
        currentSelectedId: classroomId,
        requestedClassId: urlClassId || undefined,
        requestedSectionId: urlSectionId || undefined,
        requestedSubjectId: urlSubjectId || undefined,
      });
      if (selection.selectedId) setClassroomId(selection.selectedId);
      setClassroomSelectionError(urlClassId ? selection.error : null);
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [classroomId, urlClassId, urlSectionId, urlSubjectId, t]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void loadAll(controller.signal);
    });
    return () => controller.abort();
  }, [loadAll]);

  // Check localStorage offline draft on open
  useEffect(() => {
    if (typeof window === "undefined" || !editorOpen) return;
    let active = true;
    const key = `${DRAFT_STORAGE_PREFIX}:${editingAssignmentId ?? "new"}`;
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as LocalHomeworkDraft;
          if (parsed && (parsed.title || parsed.instructions)) {
            setRecoveredLocalDraft(parsed);
          }
        }
      } catch {
        // Ignore corrupt local draft
      }
    });
    return () => {
      active = false;
    };
  }, [editorOpen, editingAssignmentId]);

  const selectedClassroom = useMemo(
    () => classrooms.find((c) => c.id === classroomId) ?? null,
    [classrooms, classroomId],
  );

  // Load classroom students when classroom changes or targeting selected students
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setClassStudents([]);
      setRosterFailed(false);
      setLoadingStudents(Boolean(selectedClassroom));
      if (!selectedClassroom) return;
      void loadTeacherRoster<TeacherStudentDirectoryItem>((page, pageSize) =>
        teacherWebApi.students({
          classId: selectedClassroom.academicClassId,
          sectionId: selectedClassroom.classSectionId ?? undefined,
          branchId: selectedClassroom.branchId,
          page, pageSize,
        }, signal),
      ).then((students) => {
        if (!signal.aborted) setClassStudents(students);
      }).catch(() => {
        if (!signal.aborted) setRosterFailed(true);
      }).finally(() => {
        if (!signal.aborted) setLoadingStudents(false);
      });
    });
    return () => controller.abort();
  }, [selectedClassroom, reloadRoster]);

  // Unprovisioned class/subject pairs from Phase 2 assignments that don't yet have a digital classroom
  const missingClassroomCandidates = useMemo(() => {
    const existingKeys = new Set(
      classrooms.map(
        (c) => `${c.academicClassId}:${c.classSectionId ?? "all"}:${c.subjectId}`,
      ),
    );
    const missing: Array<{
      academicSessionId: string;
      academicClassId: string;
      className: string;
      sectionId: string | null;
      sectionName: string | null;
      subjectId: string;
      subjectName: string;
    }> = [];
    for (const cls of teacherClasses) {
      for (const sub of cls.subjects) {
        const key = `${cls.academicClassId}:${cls.sectionId ?? "all"}:${sub.subjectId}`;
        if (!existingKeys.has(key)) {
          missing.push({
            academicSessionId: cls.academicSessionId,
            academicClassId: cls.academicClassId,
            className: cls.className,
            sectionId: cls.sectionId,
            sectionName: cls.sectionName,
            subjectId: sub.subjectId,
            subjectName: sub.subjectName,
          });
        }
      }
    }
    return missing;
  }, [classrooms, teacherClasses]);

  const metrics = useMemo(() => {
    const published = assignments.filter((a) => a.status === "PUBLISHED").length;
    const scheduled = assignments.filter((a) => a.status === "SCHEDULED").length;
    const drafts = assignments.filter((a) => a.status === "DRAFT").length;
    const pendingReviews = submissions.filter((s) =>
      (PENDING_TEACHER_REVIEW_STATUSES as readonly string[]).includes(s.status),
    ).length;
    return { published, scheduled, drafts, pendingReviews };
  }, [assignments, submissions]);

  const filterClasses = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assignments) {
      if (a.academicClass?.id && a.academicClass?.name) {
        map.set(a.academicClass.id, a.academicClass.name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [assignments]);

  const filterSubjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assignments) {
      if (a.subject?.id && a.subject?.name) {
        map.set(a.subject.id, a.subject.name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [assignments]);

  const visibleAssignments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assignments.filter((a) => {
      if (tab !== "ALL" && tab !== "submissions" && a.status !== tab) return false;
      if (classFilter !== "ALL" && a.academicClassId !== classFilter) return false;
      if (subjectFilter !== "ALL" && a.subjectId !== subjectFilter) return false;
      if (typeFilter !== "ALL" && a.assignmentType !== typeFilter) return false;
      if (q) {
        const hay = [a.title, a.subject?.name, a.academicClass?.name, a.classroom?.classSection?.name]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assignments, tab, classFilter, subjectFilter, typeFilter, searchQuery]);

  const filteredSubmissions = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return submissions.filter((s) => {
      if (subFilterAssignmentId && s.assignmentId !== subFilterAssignmentId) return false;
      if (subStatusFilter === "PENDING" && !(PENDING_TEACHER_REVIEW_STATUSES as readonly string[]).includes(s.status)) {
        return false;
      }
      if (subStatusFilter === "GRADED" && s.status !== "GRADED") return false;
      if (subStatusFilter === "RETURNED" && s.status !== "RETURNED") return false;
      if (subStatusFilter === "LATE" && !s.isLate) return false;
      if (q) {
        const full = `${s.student.firstName} ${s.student.lastName} ${s.student.admissionNumber} ${s.assignment.title}`.toLowerCase();
        if (!full.includes(q)) return false;
      }
      return true;
    });
  }, [submissions, subFilterAssignmentId, subStatusFilter, subSearch]);

  const selectedSubmission = useMemo(() => {
    if (filteredSubmissions.length === 0) return null;
    return filteredSubmissions.find((s) => s.id === selectedSubId) ?? filteredSubmissions[0]!;
  }, [filteredSubmissions, selectedSubId]);

  const selectedSubmissionKey = selectedSubmission
    ? `${selectedSubmission.id}:${selectedSubmission.status}:${selectedSubmission.revisionNumber}:${selectedSubmission.grade?.obtainedMarks ?? ""}:${selectedSubmission.feedbacks[0]?.feedbackText ?? ""}`
    : "";
  const defaultEvalMarks =
    selectedSubmission?.grade?.obtainedMarks !== null &&
    selectedSubmission?.grade?.obtainedMarks !== undefined
      ? String(selectedSubmission.grade.obtainedMarks)
      : "";
  const defaultEvalFeedback = selectedSubmission?.feedbacks[0]?.feedbackText ?? "";
  const defaultCriterionScores = useMemo(() => {
    const critInit: Record<string, string> = {};
    for (const c of selectedSubmission?.grade?.rubricScoresJson ?? []) {
      critInit[c.criterionId] = String(c.marks);
    }
    return critInit;
  }, [selectedSubmission]);

  const activeEvalDraft = evalDraftState?.key === selectedSubmissionKey ? evalDraftState : null;
  const evalMarks = activeEvalDraft?.marks ?? defaultEvalMarks;
  const evalFeedback = activeEvalDraft?.feedback ?? defaultEvalFeedback;
  const evalCriterionScores = activeEvalDraft?.criterionScores ?? defaultCriterionScores;

  const setEvalMarks = (val: string) =>
    setEvalDraftState((prev) => ({
      ...(prev?.key === selectedSubmissionKey ? prev : {}),
      key: selectedSubmissionKey,
      marks: val,
    }));
  const setEvalFeedback = (val: string) =>
    setEvalDraftState((prev) => ({
      ...(prev?.key === selectedSubmissionKey ? prev : {}),
      key: selectedSubmissionKey,
      feedback: val,
    }));
  const setEvalCriterionScores = (
    updater: (prev: Record<string, string>) => Record<string, string>,
  ) =>
    setEvalDraftState((prev) => {
      const base =
        prev?.key === selectedSubmissionKey && prev.criterionScores
          ? prev.criterionScores
          : defaultCriterionScores;
      return {
        ...(prev?.key === selectedSubmissionKey ? prev : {}),
        key: selectedSubmissionKey,
        criterionScores: updater(base),
      };
    });

  const detailAssignment = useMemo(
    () => (detailAssignmentId ? assignments.find((a) => a.id === detailAssignmentId) ?? null : null),
    [detailAssignmentId, assignments],
  );

  function saveLocalDraftSnapshot(draft: LocalHomeworkDraft) {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        `${DRAFT_STORAGE_PREFIX}:${draft.editingId ?? "new"}`,
        JSON.stringify(draft),
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  function clearLocalDraftSnapshot(editId: string | null) {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}:${editId ?? "new"}`);
    } catch {
      // Ignore
    }
  }

  function openCreateEditor() {
    setEditingAssignmentId(null);
    setAssignmentType("HOMEWORK");
    setTitle("");
    setInstructions("");
    setSubmissionMode("TEXT");
    setIsGraded(true);
    setMaxMarks("20");
    setRubricId("");
    setAllowLateSubmission(false);
    setGracePeriodMinutes("0");
    setAllowResubmission(true);
    setPublishFeedbackImmediately(false);
    setScheduleRelease(false);
    setAvailableDate(schoolToday);
    setAvailableTime("08:00");
    setDueDate(defaultTomorrowDateIso(schoolToday));
    setDueTime("23:59");
    setTargetAll(true);
    setAudienceStudentIds([]);
    setAttachments([]);
    setActionError(null);
    setEditorOpen(true);
    setDetailAssignmentId(null);
  }

  function openEditAssignment(a: TeacherLmsAssignmentItem) {
    const dueParts = utcIsoToZonedDateAndTime(a.dueAt, schoolTimezone);
    const availParts = utcIsoToZonedDateAndTime(a.availableFrom, schoolTimezone);
    const audienceEntry = a.audiences?.find((au) => !au.extendedDueAt);
    const selectedIds = Array.isArray(audienceEntry?.studentIdsJson)
      ? (audienceEntry.studentIdsJson as string[])
      : [];
    setEditingAssignmentId(a.id);
    setClassroomId(a.classroomId ?? "");
    setAssignmentType(a.assignmentType);
    setTitle(a.title);
    setInstructions(a.instructions);
    setSubmissionMode(a.submissionMode);
    const numMarks = Number(a.maxMarks ?? 0);
    setIsGraded(numMarks > 0);
    setMaxMarks(numMarks > 0 ? String(numMarks) : "0");
    setRubricId(a.rubricId ?? "");
    setAllowLateSubmission(Boolean(a.allowLateSubmission));
    setGracePeriodMinutes(String(a.gracePeriodMinutes ?? 0));
    setAllowResubmission(Boolean(a.allowResubmission));
    setPublishFeedbackImmediately(Boolean(a.feedbackVisible));
    setScheduleRelease(a.status === "SCHEDULED" || Boolean(a.availableFrom));
    setAvailableDate(availParts.dateIso || schoolToday);
    setAvailableTime(availParts.timeHhmm || "08:00");
    setDueDate(dueParts.dateIso || defaultTomorrowDateIso(schoolToday));
    setDueTime(dueParts.timeHhmm || "23:59");
    setTargetAll(audienceEntry?.audienceType !== "SELECTED_STUDENTS");
    setAudienceStudentIds(selectedIds);
    setAttachments(
      (a.attachments ?? []).map((att) => ({
        fileAssetId: att.fileAssetId,
        label: att.fileAsset?.originalFilename ?? att.label,
      })),
    );
    setActionError(null);
    setEditorOpen(true);
    setDetailAssignmentId(null);
  }

  async function handleFileUpload(file: File) {
    if (uploadingFile) return;
    setUploadingFile(true);
    setActionError(null);
    try {
      const uploaded = await teacherWebApi.uploadLmsFile(file, "assignments");
      setAttachments((prev) => [
        ...prev.filter((p) => p.fileAssetId !== uploaded.fileAssetId),
        { fileAssetId: uploaded.fileAssetId, label: uploaded.originalName },
      ]);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t("Upload Failed"));
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleSubmitAssignment(targetStatus: "DRAFT" | "SCHEDULED" | "PUBLISHED") {
    if (savingForm) return;
    setActionError(null);
    setNotice(null);

    if (!selectedClassroom) {
      setActionError(t("Select a class, section and subject before saving."));
      return;
    }
    if (title.trim().length < 2 || instructions.trim().length < 2) {
      setActionError(t("Enter assignment title (min 2 chars) and clear instructions."));
      return;
    }
    const parsedMax = isGraded ? Number(maxMarks) : 0;
    if (!Number.isFinite(parsedMax) || parsedMax < 0 || parsedMax > 1000) {
      setActionError(t("Enter maximum marks between 0 and 1000."));
      return;
    }
    if (isGraded && parsedMax <= 0) {
      setActionError(t("Graded assignments require maximum marks above 0, or choose Ungraded."));
      return;
    }
    if (!targetAll && audienceStudentIds.length === 0) {
      setActionError(t("Select at least one student, or assign to the entire class."));
      return;
    }

    let dueAtIso: string;
    let availableFromIso: string | null = null;
    try {
      dueAtIso = zonedDateTimeToUtcIso(dueDate, dueTime, schoolTimezone);
      if (scheduleRelease || targetStatus === "SCHEDULED") {
        availableFromIso = zonedDateTimeToUtcIso(
          availableDate || schoolToday,
          availableTime || "08:00",
          schoolTimezone,
        );
        if (new Date(availableFromIso) >= new Date(dueAtIso)) {
          setActionError(t("Release date/time must be earlier than the homework deadline."));
          return;
        }
      }
    } catch {
      setActionError(t("Invalid date or time selected."));
      return;
    }

    const localSnapshot: LocalHomeworkDraft = {
      editingId: editingAssignmentId,
      classroomId: selectedClassroom.id,
      assignmentType,
      title: title.trim(),
      instructions: instructions.trim(),
      submissionMode,
      isGraded,
      maxMarks,
      rubricId,
      allowLateSubmission,
      gracePeriodMinutes,
      allowResubmission,
      publishFeedbackImmediately,
      scheduleRelease,
      availableDate,
      availableTime,
      dueDate,
      dueTime,
      targetAll,
      audienceStudentIds,
      attachments,
      savedAtIso: new Date().toISOString(),
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      saveLocalDraftSnapshot(localSnapshot);
      setActionError(
        t("You are offline. Draft saved locally on this device — submit again once reconnected."),
      );
      return;
    }

    setSavingForm(true);
    try {
      const grace = Math.max(0, Math.min(10080, Number(gracePeriodMinutes) || 0));
      if (editingAssignmentId) {
        await teacherWebApi.updateAssignment(editingAssignmentId, {
          assignmentType,
          title: title.trim(),
          instructions: instructions.trim(),
          submissionMode,
          maxMarks: parsedMax,
          rubricId: rubricId || null,
          availableFromIso,
          dueAtIso,
          allowLateSubmission,
          gracePeriodMinutes: grace,
          allowResubmission,
          publishFeedbackImmediately,
          status: targetStatus,
          audienceStudentIds: targetAll ? [] : audienceStudentIds,
          attachmentAssetIds: attachments.map((a) => a.fileAssetId),
        });
      } else {
        await teacherWebApi.createAssignment({
          digitalClassroomId: selectedClassroom.id,
          subjectId: selectedClassroom.subjectId,
          academicSessionId: selectedClassroom.academicSessionId,
          assignmentType,
          title: title.trim(),
          instructions: instructions.trim(),
          submissionMode,
          maxMarks: parsedMax,
          rubricId: rubricId || null,
          assignedAtIso: new Date().toISOString(),
          availableFromIso,
          dueAtIso,
          allowLateSubmission,
          gracePeriodMinutes: grace,
          allowResubmission,
          isGroupSubmission: false,
          publishFeedbackImmediately,
          status: targetStatus,
          audienceStudentIds: targetAll ? [] : audienceStudentIds,
          attachmentAssetIds: attachments.map((a) => a.fileAssetId),
        });
      }
      clearLocalDraftSnapshot(editingAssignmentId);
      setRecoveredLocalDraft(null);
      setEditorOpen(false);
      setEditingAssignmentId(null);
      setNotice(
        targetStatus === "PUBLISHED"
          ? t("Homework published for its authorized classroom audience.")
          : targetStatus === "SCHEDULED"
            ? t("Homework scheduled and will automatically release at the configured school time.")
            : t("Homework draft saved to server."),
      );
      await loadAll();
      setEvalDraftState(null);
    } catch (cause) {
      if (cause instanceof TypeError || (typeof navigator !== "undefined" && !navigator.onLine)) {
        saveLocalDraftSnapshot(localSnapshot);
        setActionError(t("Network interrupted. Saved local recovery draft — not yet synced to server."));
      } else {
        setActionError(cause instanceof Error ? cause.message : t("Unable to save homework."));
      }
    } finally {
      setSavingForm(false);
    }
  }

  async function handlePublishAssignment(id: string) {
    setBusyId(id);
    setActionError(null);
    setNotice(null);
    try {
      await teacherWebApi.publishAssignment(id);
      setConfirmPublishId(null);
      setNotice(t("Homework published to students and parents."));
      await loadAll();
      setEvalDraftState(null);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t("Publish failed."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteDraft(id: string) {
    setBusyId(id);
    setActionError(null);
    try {
      await teacherWebApi.deleteAssignmentDraft(id);
      setConfirmDeleteId(null);
      setNotice(t("Draft deleted."));
      if (detailAssignmentId === id) setDetailAssignmentId(null);
      await loadAll();
      setEvalDraftState(null);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t("Could not delete draft."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleTransition(id: string, action: "CLOSE" | "ARCHIVE") {
    setBusyId(id);
    setActionError(null);
    try {
      await teacherWebApi.transitionAssignment(id, { action });
      setNotice(action === "CLOSE" ? t("Assignment closed.") : t("Assignment archived."));
      await loadAll();
      setEvalDraftState(null);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t("Action failed."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateClassroom(c: (typeof missingClassroomCandidates)[number]) {
    setBusyId(`mk:${c.academicClassId}:${c.subjectId}`);
    setActionError(null);
    try {
      const res = await teacherWebApi.createDigitalClassroom({
        academicSessionId: c.academicSessionId,
        academicClassId: c.academicClassId,
        classSectionId: c.sectionId,
        subjectId: c.subjectId,
        title: `${c.className}${c.sectionName ? ` ${c.sectionName}` : ""} · ${c.subjectName}`,
      });
      await loadAll();
      setEvalDraftState(null);
      if (res.classroom?.id) setClassroomId(res.classroom.id);
      setNotice(t("Digital classroom activated for homework and resources."));
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t("Could not activate classroom."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateRubric() {
    const cleanCrit = rubricCriteria.map((c) => ({
      title: c.title.trim(),
      maxMarks: Number(c.maxMarks) || 0,
    }));
    const sum = cleanCrit.reduce((s, c) => s + c.maxMarks, 0);
    if (rubricTitle.trim().length < 2 || cleanCrit.some((c) => !c.title || c.maxMarks <= 0)) {
      setActionError(t("Provide rubric title and valid positive marks for each criterion."));
      return;
    }
    try {
      const res = await teacherWebApi.createRubric({
        title: rubricTitle.trim(),
        totalMaxMarks: sum,
        criteria: cleanCrit,
      });
      setRubricModalOpen(false);
      setRubricTitle("");
      if (res.rubric?.id) {
        setRubricId(res.rubric.id);
        setMaxMarks(String(sum));
        setIsGraded(true);
      }
      await loadAll();
      setEvalDraftState(null);
      setNotice(t("Grading rubric created."));
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t("Rubric could not be created."));
    }
  }

  async function handleEvaluate(action: "GRADE_DRAFT" | "PUBLISH_FEEDBACK" | "RETURN_FOR_CORRECTION" | "MARK_REVIEWED") {
    if (!selectedSubmission || savingEval) return;
    setActionError(null);
    setNotice(null);

    if (action === "RETURN_FOR_CORRECTION" && evalFeedback.trim().length < 2) {
      setActionError(t("Provide clear revision instructions before returning work."));
      return;
    }

    const asgMax =
      selectedSubmission.assignment.maxMarks !== null &&
      selectedSubmission.assignment.maxMarks !== undefined
        ? Number(selectedSubmission.assignment.maxMarks)
        : null;
    const criteria = selectedSubmission.assignment.rubric?.criteria ?? [];
    const criterionScores: Array<{ criterionId: string; marks: number }> = [];

    let obtainedMarks: number | null = null;
    if (action === "GRADE_DRAFT" || action === "PUBLISH_FEEDBACK") {
      if (criteria.length > 0 && (asgMax === null || asgMax > 0)) {
        for (const c of criteria) {
          const check = validateTeacherEvaluationMarks(
            evalCriterionScores[c.id] ?? "",
            Number(c.maxMarks),
          );
          if (!check.valid) {
            setActionError(`${c.title}: ${check.message}`);
            return;
          }
          if (check.value !== null) {
            criterionScores.push({ criterionId: c.id, marks: check.value });
          }
        }
      } else {
        const check = validateTeacherEvaluationMarks(evalMarks, asgMax);
        if (!check.valid) {
          setActionError(check.message);
          return;
        }
        obtainedMarks = check.value;
      }
    }

    setSavingEval(true);
    try {
      await teacherWebApi.gradeSubmission(selectedSubmission.id, {
        action,
        obtainedMarks,
        feedbackText: evalFeedback.trim() || undefined,
        criterionScores: criterionScores.length > 0 ? criterionScores : undefined,
      });
      setNotice(
        action === "PUBLISH_FEEDBACK"
          ? t("Evaluation and feedback published to student.")
          : action === "RETURN_FOR_CORRECTION"
            ? t("Returned to student for revision.")
            : action === "MARK_REVIEWED"
              ? t("Submission marked reviewed.")
              : t("Evaluation draft saved privately."),
      );
      await loadAll();
      setEvalDraftState(null);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t("Evaluation could not be saved."));
    } finally {
      setSavingEval(false);
    }
  }

  async function handleGrantDeadlineExtension(targetAssignment: TeacherLmsAssignmentItem) {
    if (!extendDueDate) return;
    try {
      const iso = zonedDateTimeToUtcIso(extendDueDate, extendDueTime || "23:59", schoolTimezone);
      if (extensionStudentIds.length > 0) {
        await teacherWebApi.transitionAssignment(targetAssignment.id, {
          action: "EXTEND_STUDENT_DEADLINE",
          studentIds: extensionStudentIds,
          dueAtIso: iso,
        });
        setNotice(t("Individual student deadline extension granted."));
      } else {
        await teacherWebApi.transitionAssignment(targetAssignment.id, {
          action: "EXTEND_DEADLINE",
          dueAtIso: iso,
        });
        setNotice(t("Classroom homework deadline extended."));
      }
      setExtensionOpen(false);
      setExtensionStudentIds([]);
      await loadAll();
      setEvalDraftState(null);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t("Extension failed."));
    }
  }

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Homework & Review")}
        subtitle={t("Create assignments, schedule releases, and evaluate student submissions.")}
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openCreateEditor}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-95"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              {t("Create Homework")}
            </button>
            <button
              type="button"
              onClick={() => {
                setDetailAssignmentId(null);
                setEditorOpen(false);
                setTab("submissions");
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <ClipboardCheck className="size-3.5" aria-hidden="true" />
              {t("Review Submissions")} ({metrics.pendingReviews})
            </button>
          </div>
        }
      />

      {notice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--success)]/30 bg-[var(--success)]/10 px-4 py-2.5 text-xs text-foreground"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">
            <X className="size-3.5 text-muted-foreground" />
          </button>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-4 py-2.5 text-xs text-foreground"
        >
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss error">
            <X className="size-3.5 text-muted-foreground" />
          </button>
        </div>
      ) : null}

      {/* Horizontal KPI Summary Strip matching Student Portal */}
      <section aria-label="Homework summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TeacherMetricCard
          label={t("Active Homework")}
          value={metrics.published}
          meta={t("Published")}
          onClick={() => {
            setDetailAssignmentId(null);
            setEditorOpen(false);
            setTab("PUBLISHED");
          }}
        />
        <TeacherMetricCard
          label={t("Pending Review")}
          value={metrics.pendingReviews}
          tone={metrics.pendingReviews > 0 ? "warning" : "default"}
          meta={t("Awaiting evaluation")}
          onClick={() => {
            setDetailAssignmentId(null);
            setEditorOpen(false);
            setTab("submissions");
          }}
        />
        <TeacherMetricCard
          label={t("Scheduled")}
          value={metrics.scheduled}
          meta={t("Upcoming release")}
          onClick={() => {
            setDetailAssignmentId(null);
            setEditorOpen(false);
            setTab("SCHEDULED");
          }}
        />
        <TeacherMetricCard
          label={t("Drafts")}
          value={metrics.drafts}
          meta={t("Not visible to students")}
          onClick={() => {
            setDetailAssignmentId(null);
            setEditorOpen(false);
            setTab("DRAFT");
          }}
        />
      </section>

      {loading && assignments.length === 0 ? (
        <TeacherLoadingState rows={5} />
      ) : error && assignments.length === 0 ? (
        <TeacherErrorState message={error} onRetry={() => void loadAll()} />
      ) : editorOpen ? (
        /* CREATE / EDIT HOMEWORK FORM */
        <section
          aria-labelledby="hw-editor-heading"
          data-slot="surface"
          className="space-y-5 rounded-[10px] border border-border bg-card p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                {t("Homework")}
              </button>
              <h2 id="hw-editor-heading" className="text-base font-semibold text-foreground">
                {editingAssignmentId ? t("Continue Editing") : t("Create Homework")}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-foreground)]">
              <CalendarClock className="size-3.5" aria-hidden="true" />
              {schoolTimezone}
            </span>
          </div>

          {recoveredLocalDraft ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-2 font-medium text-foreground">
                <WifiOff className="size-4 text-[var(--warning)]" aria-hidden="true" />
                Unsaved local recovery draft from {formatZonedDateTimeLabel(recoveredLocalDraft.savedAtIso, schoolTimezone, locale)}.
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const d = recoveredLocalDraft;
                    if (d.classroomId) setClassroomId(d.classroomId);
                    setAssignmentType(d.assignmentType);
                    setTitle(d.title);
                    setInstructions(d.instructions);
                    setSubmissionMode(d.submissionMode);
                    setIsGraded(d.isGraded);
                    setMaxMarks(d.maxMarks);
                    setRubricId(d.rubricId);
                    setAllowLateSubmission(d.allowLateSubmission);
                    setGracePeriodMinutes(d.gracePeriodMinutes);
                    setAllowResubmission(d.allowResubmission);
                    setPublishFeedbackImmediately(d.publishFeedbackImmediately);
                    setScheduleRelease(d.scheduleRelease);
                    setAvailableDate(d.availableDate);
                    setAvailableTime(d.availableTime);
                    setDueDate(d.dueDate);
                    setDueTime(d.dueTime);
                    setTargetAll(d.targetAll);
                    setAudienceStudentIds(d.audienceStudentIds);
                    setAttachments(d.attachments);
                    setRecoveredLocalDraft(null);
                  }}
                  className="rounded border border-primary bg-primary px-2.5 py-1 font-medium text-primary-foreground"
                >
                  Restore Draft
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearLocalDraftSnapshot(editingAssignmentId);
                    setRecoveredLocalDraft(null);
                  }}
                  className="rounded border border-border px-2.5 py-1 font-medium text-foreground hover:bg-muted"
                >
                  Discard
                </button>
              </div>
            </div>
          ) : null}

          {classroomSelectionError ? (
            <div className="rounded-md border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-3.5 py-2.5 text-xs text-foreground">
              {classroomSelectionError}
            </div>
          ) : null}

          {missingClassroomCandidates.length > 0 && classrooms.length === 0 ? (
            <div className="space-y-2 rounded-md border border-border bg-muted/30 p-3.5">
              <p className="text-xs font-semibold text-foreground">
                Activate a Digital Classroom for your assigned subject to create homework:
              </p>
              <div className="flex flex-wrap gap-2">
                {missingClassroomCandidates.map((cand) => (
                  <button
                    key={`${cand.academicClassId}:${cand.sectionId ?? "all"}:${cand.subjectId}`}
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => void handleCreateClassroom(cand)}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Plus className="size-3.5 text-primary" aria-hidden="true" />
                    {cand.className} {cand.sectionName ?? ""} · {cand.subjectName}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left main form */}
            <div className="space-y-4 lg:col-span-8">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-medium text-foreground">
                  Class, Section & Subject *
                  <select
                    disabled={Boolean(editingAssignmentId)}
                    value={classroomId}
                    onChange={(e) => {
                      setClassroomId(e.target.value);
                      setAudienceStudentIds([]);
                      setClassroomSelectionError(null);
                    }}
                    className="min-h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60"
                  >
                    <option value="">Select assigned classroom…</option>
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {[c.academicClass?.name, c.classSection?.name, c.subject?.name]
                          .filter(Boolean)
                          .join(" · ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-medium text-foreground">
                  {t("Assignment Type")}
                  <select
                    value={assignmentType}
                    onChange={(e) => setAssignmentType(e.target.value)}
                    className="min-h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {CANONICAL_ASSIGNMENT_TYPES.map((tp) => (
                      <option key={tp.value} value={tp.value}>
                        {t(tp.label)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="grid gap-1 text-xs font-medium text-foreground">
                Title *
                <input
                  type="text"
                  minLength={2}
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Chapter 6 — Linear Equations Practice"
                  className="min-h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                />
              </label>

              <label className="grid gap-1 text-xs font-medium text-foreground">
                {t("Instructions")} *
                <textarea
                  rows={5}
                  minLength={2}
                  maxLength={20000}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Provide clear instructions, exercises, or evaluation criteria for students..."
                  className="rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                />
              </label>

              {/* Attachments uploader */}
              <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    Reference Worksheets & Attachments
                  </span>
                  <label className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted">
                    <Upload className="size-3.5 text-primary" aria-hidden="true" />
                    {uploadingFile ? "Uploading…" : t("Upload File")}
                    <input
                      type="file"
                      className="sr-only"
                      disabled={uploadingFile}
                      accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                      onChange={(e) => {
                        const f = e.currentTarget.files?.[0];
                        e.currentTarget.value = "";
                        if (f) void handleFileUpload(f);
                      }}
                    />
                  </label>
                </div>
                {attachments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Optional PDF worksheets, diagrams, or reference documents (stored privately).
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {attachments.map((att) => (
                      <li
                        key={att.fileAssetId}
                        className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs"
                      >
                        <a
                          href={`/api/v1/school/lms/files/${encodeURIComponent(att.fileAssetId)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-w-0 items-center gap-2 font-medium text-primary hover:underline"
                        >
                          <Paperclip className="size-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{att.label}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) =>
                              prev.filter((x) => x.fileAssetId !== att.fileAssetId),
                            )
                          }
                          aria-label={`Remove ${att.label}`}
                          className="text-muted-foreground hover:text-[var(--destructive)]"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Audience Targeting */}
              <div className="space-y-3 rounded-lg border border-border p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Users className="size-3.5 text-primary" aria-hidden="true" />
                    Recipients
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTargetAll(true)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        targetAll
                          ? "border-primary bg-[var(--accent)] text-primary"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      {t("Entire Class")}{loadingStudents || rosterFailed ? "" : " (" + classStudents.length + ")"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetAll(false)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        !targetAll
                          ? "border-primary bg-[var(--accent)] text-primary"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      Selected Students ({audienceStudentIds.length})
                    </button>
                  </div>
                </div>
                {!targetAll ? (
                  loadingStudents ? (
                    <p className="text-xs text-muted-foreground">Loading class roster…</p>
                  ) : rosterFailed ? (
                    <button type="button" onClick={() => setReloadRoster((v) => v + 1)} className="min-h-11 text-sm text-primary">
                      {t("Unable to load data")} · {t("Retry")}
                    </button>
                  ) : classStudents.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No enrolled students found in this classroom.</p>
                  ) : (
                    <div className="grid max-h-48 gap-1.5 overflow-y-auto sm:grid-cols-2">
                      {classStudents.map((stu) => {
                        const checked = audienceStudentIds.includes(stu.id);
                        return (
                          <label
                            key={stu.id}
                            className="flex cursor-pointer items-center gap-2 rounded border border-border px-2.5 py-1.5 text-xs hover:bg-muted/40"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const on = e.currentTarget.checked;
                                setAudienceStudentIds((prev) =>
                                  on ? [...prev, stu.id] : prev.filter((id) => id !== stu.id),
                                );
                              }}
                            />
                            <span className="truncate font-medium text-foreground">{stu.name}</span>
                            {stu.rollNumber ? (
                              <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                                #{stu.rollNumber}
                              </span>
                            ) : null}
                          </label>
                        );
                      })}
                    </div>
                  )
                ) : null}
              </div>
            </div>

            {/* Right compact settings */}
            <div className="space-y-4 rounded-lg border border-border bg-muted/20 p-4 lg:col-span-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Submission & Schedule
              </h3>

              <label className="grid gap-1 text-xs font-medium text-foreground">
                {t("Submission Method")}
                <select
                  value={submissionMode}
                  onChange={(e) => setSubmissionMode(e.target.value)}
                  className="min-h-9 rounded-md border border-input bg-card px-2.5 text-xs text-foreground"
                >
                  {CANONICAL_SUBMISSION_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] font-normal text-muted-foreground">
                  {CANONICAL_SUBMISSION_MODES.find((m) => m.value === submissionMode)?.description}
                </span>
              </label>

              <div className="space-y-2 border-t border-border pt-3">
                <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={isGraded}
                    onChange={(e) => {
                      setIsGraded(e.currentTarget.checked);
                      if (!e.currentTarget.checked) setRubricId("");
                    }}
                  />
                  Graded Assignment ({t("Maximum Marks")})
                </label>
                {isGraded ? (
                  <div className="space-y-2">
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={maxMarks}
                      onChange={(e) => setMaxMarks(e.target.value)}
                      aria-label={t("Maximum Marks")}
                      className="min-h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs tabular-nums text-foreground"
                    />
                    <div className="flex items-center gap-2">
                      <select
                        value={rubricId}
                        onChange={(e) => {
                          const rid = e.target.value;
                          setRubricId(rid);
                          const rub = rubrics.find((r) => r.id === rid);
                          if (rub) setMaxMarks(String(Number(rub.totalMaxMarks)));
                        }}
                        className="min-h-8 min-w-0 flex-1 rounded-md border border-input bg-card px-2 text-xs text-foreground"
                      >
                        <option value="">No grading rubric</option>
                        {rubrics.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.title} ({Number(r.totalMaxMarks)} marks)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setRubricModalOpen(true)}
                        className="shrink-0 rounded border border-border bg-card px-2 py-1 text-[11px] font-medium text-primary hover:bg-muted"
                      >
                        + Rubric
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Ungraded (completion review & feedback only).
                  </p>
                )}
              </div>

              <div className="space-y-2 border-t border-border pt-3 text-xs">
                <label className="flex items-center gap-2 font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={allowLateSubmission}
                    onChange={(e) => setAllowLateSubmission(e.currentTarget.checked)}
                  />
                  {t("Allow Late Submission")}
                </label>
                <label className="grid gap-1 font-medium text-foreground">
                  {t("Grace Period")} (minutes)
                  <input
                    type="number"
                    min={0}
                    max={10080}
                    value={gracePeriodMinutes}
                    onChange={(e) => setGracePeriodMinutes(e.target.value)}
                    className="min-h-8 rounded-md border border-input bg-card px-2.5 text-xs tabular-nums"
                  />
                </label>
                <label className="flex items-center gap-2 font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={allowResubmission}
                    onChange={(e) => setAllowResubmission(e.currentTarget.checked)}
                  />
                  {t("Allow Resubmission")}
                </label>
              </div>

              <div className="space-y-2 border-t border-border pt-3 text-xs">
                <label className="flex items-center gap-2 font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={scheduleRelease}
                    onChange={(e) => setScheduleRelease(e.currentTarget.checked)}
                  />
                  {t("Schedule Later")} ({t("Available From")})
                </label>
                {scheduleRelease ? (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={availableDate}
                      onChange={(e) => setAvailableDate(e.target.value)}
                      className="min-h-8 rounded-md border border-input bg-card px-2 text-xs tabular-nums"
                    />
                    <input
                      type="time"
                      value={availableTime}
                      onChange={(e) => setAvailableTime(e.target.value)}
                      className="min-h-8 rounded-md border border-input bg-card px-2 text-xs tabular-nums"
                    />
                  </div>
                ) : null}
                <div className="grid grid-cols-2 gap-2">
                  <label className="grid gap-1 font-medium text-foreground">
                    {t("Due Date")}
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="min-h-8 rounded-md border border-input bg-card px-2 text-xs tabular-nums"
                    />
                  </label>
                  <label className="grid gap-1 font-medium text-foreground">
                    {t("Due Time")}
                    <input
                      type="time"
                      value={dueTime}
                      onChange={(e) => setDueTime(e.target.value)}
                      className="min-h-8 rounded-md border border-input bg-card px-2 text-xs tabular-nums"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  disabled={savingForm || uploadingFile}
                  onClick={() => void handleSubmitAssignment("DRAFT")}
                  className="inline-flex min-h-9 w-full items-center justify-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                >
                  {savingForm ? "Saving…" : t("Save Draft")}
                </button>
                {scheduleRelease ? (
                  <button
                    type="button"
                    disabled={savingForm || uploadingFile}
                    onClick={() => void handleSubmitAssignment("SCHEDULED")}
                    className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50"
                  >
                    <CalendarClock className="size-3.5" aria-hidden="true" />
                    {t("Schedule Later")}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={savingForm || uploadingFile}
                    onClick={() => void handleSubmitAssignment("PUBLISHED")}
                    className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50"
                  >
                    <Send className="size-3.5" aria-hidden="true" />
                    {t("Publish Now")}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : detailAssignment ? (
        /* ASSIGNMENT DETAIL VIEW */
        <section
          aria-labelledby="hw-detail-heading"
          data-slot="surface"
          className="space-y-5 rounded-[10px] border border-border bg-card p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setDetailAssignmentId(null)}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                {t("Homework")}
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="hw-detail-heading" className="text-lg font-semibold text-foreground">
                  {detailAssignment.title}
                </h2>
                <TeacherStatusIndicator
                  label={detailAssignment.status}
                  tone={statusTone(detailAssignment.status)}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {[
                  detailAssignment.subject?.name,
                  detailAssignment.academicClass?.name,
                  detailAssignment.classroom?.classSection?.name,
                  `${t("Due Date")}: ${formatZonedDateTimeLabel(detailAssignment.dueAt, schoolTimezone, locale)}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {detailAssignment.status === "DRAFT" || detailAssignment.status === "SCHEDULED" ? (
                <>
                  <button
                    type="button"
                    onClick={() => openEditAssignment(detailAssignment)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Edit3 className="size-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busyId === detailAssignment.id}
                    onClick={() => void handlePublishAssignment(detailAssignment.id)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
                  >
                    <Send className="size-3.5" aria-hidden="true" />
                    {t("Publish Now")}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSubFilterAssignmentId(detailAssignment.id);
                    setDetailAssignmentId(null);
                    setTab("submissions");
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
                >
                  <ClipboardCheck className="size-3.5" aria-hidden="true" />
                  {t("Review Submissions")} ({detailAssignment.pendingReviewCount ?? 0})
                </button>
              )}
              {detailAssignment.status === "PUBLISHED" ? (
                <button
                  type="button"
                  onClick={() => {
                    const dueParts = utcIsoToZonedDateAndTime(detailAssignment.dueAt, schoolTimezone);
                    setExtendDueDate(dueParts.dateIso);
                    setExtendDueTime(dueParts.timeHhmm);
                    setExtensionOpen((v) => !v);
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                >
                  Extend Deadline
                </button>
              ) : null}
            </div>
          </div>

          {extensionOpen ? (
            <div className="space-y-3 rounded-md border border-border bg-muted/20 p-3.5 text-xs">
              <p className="font-semibold text-foreground">
                Grant Classroom or Individual Student Extension ({schoolTimezone})
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 font-medium">
                  Extended Date
                  <input
                    type="date"
                    value={extendDueDate}
                    onChange={(e) => setExtendDueDate(e.target.value)}
                    className="min-h-8 rounded border border-input bg-card px-2"
                  />
                </label>
                <label className="grid gap-1 font-medium">
                  Extended Time
                  <input
                    type="time"
                    value={extendDueTime}
                    onChange={(e) => setExtendDueTime(e.target.value)}
                    className="min-h-8 rounded border border-input bg-card px-2"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleGrantDeadlineExtension(detailAssignment)}
                  className="rounded bg-primary px-3 py-1.5 font-medium text-primary-foreground"
                >
                  Save Extension
                </button>
                <button
                  type="button"
                  onClick={() => setExtensionOpen(false)}
                  className="rounded border border-border bg-card px-3 py-1.5 font-medium text-foreground"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}

          <TeacherTabs
            label="Assignment sections"
            value={detailSubTab}
            onChange={setDetailSubTab}
            items={[
              { value: "overview", label: t("Overview") },
              { value: "submissions", label: t("Submissions"), count: detailAssignment._count?.submissions ?? 0 },
              { value: "settings", label: "Rules & Settings" },
            ]}
          />

          {detailSubTab === "overview" ? (
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-3 md:col-span-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("Instructions")}
                </h3>
                <p className="whitespace-pre-line rounded-lg border border-border bg-muted/20 p-4 text-sm text-foreground">
                  {detailAssignment.instructions}
                </p>
                {detailAssignment.attachments && detailAssignment.attachments.length > 0 ? (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Attachments
                    </h3>
                    <div className="space-y-1.5">
                      {detailAssignment.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                            <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
                            <span className="truncate">{att.fileAsset?.originalFilename ?? att.label}</span>
                          </span>
                          <a
                            href={`/api/v1/school/lms/files/${encodeURIComponent(att.fileAssetId)}?download=1`}
                            className="inline-flex shrink-0 items-center gap-1 rounded border border-border px-2.5 py-1 font-medium text-primary hover:bg-muted"
                          >
                            <Download className="size-3.5" aria-hidden="true" />
                            {t("Download File")}
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
              <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-4 text-xs">
                <h3 className="font-semibold uppercase tracking-wide text-muted-foreground">Summary</h3>
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">{t("Submitted")}</span>
                  <span className="font-semibold tabular-nums">{detailAssignment.submittedCount ?? 0}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">{t("Pending Review")}</span>
                  <span className="font-semibold tabular-nums">{detailAssignment.pendingReviewCount ?? 0}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">Graded</span>
                  <span className="font-semibold tabular-nums">{detailAssignment.gradedCount ?? 0}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">{t("Returned for Correction")}</span>
                  <span className="font-semibold tabular-nums">{detailAssignment.returnedCount ?? 0}</span>
                </div>
              </div>
            </div>
          ) : detailSubTab === "submissions" ? (
            <div className="space-y-3">
              <div className="flex justify-between">
                <p className="text-xs text-muted-foreground">
                  Open full evaluation split view to review responses, rubric scores, and return revisions.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubFilterAssignmentId(detailAssignment.id);
                    setDetailAssignmentId(null);
                    setTab("submissions");
                  }}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Open in Submission Review Queue →
                </button>
              </div>
              {submissions.filter((s) => s.assignmentId === detailAssignment.id).length === 0 ? (
                <TeacherEmptyState title="No submissions recorded yet" />
              ) : (
                <div className="divide-y divide-border rounded-lg border border-border">
                  {submissions
                    .filter((s) => s.assignmentId === detailAssignment.id)
                    .map((s) => (
                      <div
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                      >
                        <div>
                          <p className="font-medium text-foreground">
                            {s.student.firstName} {s.student.lastName}
                          </p>
                          <p className="text-muted-foreground">
                            Rev {s.revisionNumber}
                            {s.submittedAt
                              ? ` · ${formatZonedDateTimeLabel(s.submittedAt, schoolTimezone, locale)}`
                              : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <TeacherStatusIndicator label={s.status} tone={statusTone(s.status)} />
                          <button
                            type="button"
                            onClick={() => {
                              setSubFilterAssignmentId(detailAssignment.id);
                              setSelectedSubId(s.id);
                              setDetailAssignmentId(null);
                              setTab("submissions");
                            }}
                            className="rounded border border-border px-2.5 py-1 font-medium text-primary hover:bg-muted"
                          >
                            Review
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          ) : (
            <dl className="grid gap-3 rounded-lg border border-border bg-muted/20 p-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">{t("Submission Method")}</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {getSubmissionModeLabel(detailAssignment.submissionMode)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("Maximum Marks")}</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {Number(detailAssignment.maxMarks ?? 0) > 0
                    ? String(detailAssignment.maxMarks)
                    : "Ungraded"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("Allow Late Submission")}</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {detailAssignment.allowLateSubmission ? "Allowed" : "Disabled"} (Grace{" "}
                  {detailAssignment.gracePeriodMinutes} min)
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("Allow Resubmission")}</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {detailAssignment.allowResubmission ? "Allowed" : "Disabled"}
                </dd>
              </div>
              {detailAssignment.availableFrom ? (
                <div>
                  <dt className="text-muted-foreground">{t("Available From")}</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {formatZonedDateTimeLabel(detailAssignment.availableFrom, schoolTimezone, locale)}
                  </dd>
                </div>
              ) : null}
            </dl>
          )}
        </section>
      ) : (
        /* MAIN DASHBOARD OR SUBMISSION REVIEW QUEUE */
        <>
          <TeacherTabs
            label="Homework workspace tabs"
            value={tab}
            onChange={(next) => {
              setTab(next);
              if (next !== "submissions") setSubFilterAssignmentId("");
            }}
            items={[
              { value: "ALL", label: t("All"), count: assignments.length },
              { value: "PUBLISHED", label: t("Published"), count: metrics.published },
              { value: "SCHEDULED", label: t("Scheduled"), count: metrics.scheduled },
              { value: "DRAFT", label: t("Drafts"), count: metrics.drafts },
              {
                value: "CLOSED",
                label: t("Closed"),
                count: assignments.filter((a) => a.status === "CLOSED").length,
              },
              { value: "submissions", label: t("Review Submissions"), count: metrics.pendingReviews },
            ]}
          />

          {tab === "submissions" ? (
            /* SPLIT-PANE SUBMISSION REVIEW WORKSPACE */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-border bg-card p-3">
                <TeacherSearchInput
                  value={subSearch}
                  onChange={setSubSearch}
                  placeholder={t("Search student or assignment...")}
                  label="Search student submissions"
                  className="w-full sm:w-64"
                />
                <select
                  aria-label="Filter by assignment"
                  value={subFilterAssignmentId}
                  onChange={(e) => setSubFilterAssignmentId(e.target.value)}
                  className="min-h-9 min-w-0 max-w-full flex-1 rounded-md border border-input bg-background px-2.5 text-xs text-foreground sm:flex-initial"
                >
                  <option value="">All assignments</option>
                  {assignments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({a.subject?.name})
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["ALL", "All"],
                      ["PENDING", "Pending Review"],
                      ["LATE", "Submitted Late"],
                      ["GRADED", "Graded"],
                      ["RETURNED", "Returned"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setSubStatusFilter(k)}
                      className={`min-h-8 rounded-full border px-2.5 text-xs font-medium ${
                        subStatusFilter === k
                          ? "border-primary bg-[var(--accent)] text-primary"
                          : "border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {t(lbl)}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSubmissions.length === 0 ? (
                <TeacherEmptyState
                  icon={<ClipboardCheck className="size-4.5" />}
                  title="No student submissions match the current filter"
                />
              ) : (
                <div className="grid gap-4 lg:grid-cols-12">
                  {/* List */}
                  <div
                    data-slot="surface"
                    className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card lg:col-span-5"
                  >
                    {filteredSubmissions.map((s) => {
                      const active = selectedSubmission?.id === s.id;
                      const marksSnapshot =
                        s.grade?.obtainedMarks != null
                          ? `${String(s.grade.obtainedMarks)}/${String(s.assignment.maxMarks ?? s.grade.maxMarksSnapshot ?? 0)}`
                          : null;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedSubId(s.id)}
                          className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors ${
                            active ? "bg-[var(--accent)]/60" : "hover:bg-muted/40"
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {s.student.firstName} {s.student.lastName}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {s.assignment.title} · {s.student.admissionNumber}
                            </p>
                            <p className="text-[11px] tabular-nums text-muted-foreground">
                              {s.submittedAt
                                ? formatZonedDateTimeLabel(s.submittedAt, schoolTimezone, locale)
                                : "Draft saved"}
                              {marksSnapshot ? ` · ${marksSnapshot}` : ""}
                            </p>
                          </div>
                          <TeacherStatusIndicator
                            label={s.isLate ? t("Submitted Late") : s.status.replace(/_/g, " ")}
                            tone={statusTone(s.isLate ? "SUBMITTED_LATE" : s.status)}
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected student detail & evaluation */}
                  {selectedSubmission ? (
                    <div
                      data-slot="surface"
                      className="space-y-4 rounded-[10px] border border-border bg-card p-5 lg:col-span-7"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                        <div>
                          <h3 className="text-base font-semibold text-foreground">
                            {selectedSubmission.student.firstName} {selectedSubmission.student.lastName}
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            {selectedSubmission.assignment.title} ·{" "}
                            {selectedSubmission.assignment.subject?.name} · Rev{" "}
                            {selectedSubmission.revisionNumber}
                          </p>
                        </div>
                        <TeacherStatusIndicator
                          label={selectedSubmission.status.replace(/_/g, " ")}
                          tone={statusTone(selectedSubmission.status)}
                        />
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Student Response
                        </h4>
                        <p className="whitespace-pre-line rounded-md border border-border bg-muted/20 p-3 text-sm text-foreground">
                          {selectedSubmission.textResponse?.trim()
                            ? selectedSubmission.textResponse
                            : "No written response provided."}
                        </p>
                        {selectedSubmission.externalRefUrl ? (
                          <a
                            href={selectedSubmission.externalRefUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                          >
                            Open submitted reference URL →
                          </a>
                        ) : null}
                      </div>

                      {/* Submission Attachments via authorized private file endpoint */}
                      {(() => {
                        const directAtts = selectedSubmission.attachments ?? [];
                        const revisionIds = Array.isArray(selectedSubmission.revisions?.[0]?.attachmentIds)
                          ? (selectedSubmission.revisions[0].attachmentIds as string[])
                          : [];
                        const seenIds = new Set(directAtts.map((a) => a.fileAssetId));
                        const allFiles = [
                          ...directAtts.map((a) => ({
                            id: a.fileAssetId,
                            name: a.fileAsset?.originalFilename ?? a.label,
                          })),
                          ...revisionIds
                            .filter((fid) => !seenIds.has(fid))
                            .map((fid, i) => ({ id: fid, name: `Submission Attachment ${i + 1}` })),
                        ];
                        if (allFiles.length === 0) return null;
                        return (
                          <div className="space-y-1.5">
                            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Submitted Files ({allFiles.length})
                            </h4>
                            {allFiles.map((f) => (
                              <div
                                key={f.id}
                                className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-xs"
                              >
                                <span className="flex min-w-0 items-center gap-2 font-medium">
                                  <Paperclip className="size-3.5 shrink-0 text-primary" />
                                  <span className="truncate">{f.name}</span>
                                </span>
                                <div className="flex shrink-0 gap-2">
                                  <a
                                    href={`/api/v1/school/lms/files/${encodeURIComponent(f.id)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 font-medium text-foreground hover:bg-muted"
                                  >
                                    <Eye className="size-3" />
                                    {t("Preview")}
                                  </a>
                                  <a
                                    href={`/api/v1/school/lms/files/${encodeURIComponent(f.id)}?download=1`}
                                    className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 font-medium text-primary hover:bg-muted"
                                  >
                                    <Download className="size-3" />
                                    Download
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}

                      {/* Evaluation section */}
                      <div className="space-y-3 border-t border-border pt-3">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Teacher Evaluation
                        </h4>
                        {selectedSubmission.assignment.rubric?.criteria?.length ? (
                          <div className="space-y-2 rounded-md border border-border bg-muted/20 p-3">
                            <p className="text-xs font-semibold text-foreground">
                              Rubric: {selectedSubmission.assignment.rubric.title}
                            </p>
                            {selectedSubmission.assignment.rubric.criteria.map((c) => (
                              <label
                                key={c.id}
                                className="flex items-center justify-between gap-3 text-xs"
                              >
                                <span className="text-foreground">
                                  {c.title} (max {Number(c.maxMarks)})
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  max={Number(c.maxMarks)}
                                  step="0.01"
                                  value={evalCriterionScores[c.id] ?? ""}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setEvalCriterionScores((prev) => ({ ...prev, [c.id]: val }));
                                  }}
                                  className="min-h-8 w-24 rounded border border-input bg-card px-2 text-right tabular-nums"
                                />
                              </label>
                            ))}
                          </div>
                        ) : Number(selectedSubmission.assignment.maxMarks ?? 0) > 0 ? (
                          <label className="grid max-w-xs gap-1 text-xs font-medium text-foreground">
                            {t("Marks Obtained")} (max {Number(selectedSubmission.assignment.maxMarks)})
                            <input
                              type="number"
                              min={0}
                              max={Number(selectedSubmission.assignment.maxMarks)}
                              step="0.01"
                              value={evalMarks}
                              onChange={(e) => setEvalMarks(e.target.value)}
                              className="min-h-9 rounded-md border border-input bg-background px-3 text-sm tabular-nums"
                            />
                          </label>
                        ) : (
                          <p className="rounded-md bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                            This assignment is ungraded (completion and qualitative feedback only).
                          </p>
                        )}

                        <label className="grid gap-1 text-xs font-medium text-foreground">
                          {t("Feedback")}
                          <textarea
                            rows={3}
                            maxLength={5000}
                            value={evalFeedback}
                            onChange={(e) => setEvalFeedback(e.target.value)}
                            placeholder="Write constructive feedback for the student..."
                            className="rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                          />
                        </label>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={savingEval}
                            onClick={() => void handleEvaluate("GRADE_DRAFT")}
                            className="inline-flex min-h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                          >
                            {t("Save Evaluation")} (Private Draft)
                          </button>
                          <button
                            type="button"
                            disabled={savingEval}
                            onClick={() => void handleEvaluate("RETURN_FOR_CORRECTION")}
                            className="inline-flex min-h-9 items-center rounded-md border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-3 text-xs font-medium text-foreground hover:opacity-90 disabled:opacity-50"
                          >
                            {t("Return for Correction")}
                          </button>
                          <button
                            type="button"
                            disabled={savingEval}
                            onClick={() => void handleEvaluate("PUBLISH_FEEDBACK")}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50"
                          >
                            <Send className="size-3.5" aria-hidden="true" />
                            {t("Publish Feedback")}
                          </button>
                        </div>
                      </div>

                      {/* Revision History */}
                      {selectedSubmission.revisions.length > 0 ? (
                        <div className="space-y-2 border-t border-border pt-3 text-xs">
                          <h4 className="font-semibold uppercase tracking-wide text-muted-foreground">
                            Revision History ({selectedSubmission.revisions.length})
                          </h4>
                          <ul className="space-y-1.5">
                            {selectedSubmission.revisions.map((rev) => (
                              <li
                                key={rev.id}
                                className="rounded border border-border bg-muted/20 px-3 py-2"
                              >
                                <div className="flex justify-between font-medium text-foreground">
                                  <span>Revision {rev.revisionNumber} · {rev.statusAtSave}</span>
                                  <span className="tabular-nums text-muted-foreground">
                                    {formatZonedDateTimeLabel(rev.savedAt, schoolTimezone, locale)}
                                  </span>
                                </div>
                                {rev.textResponse ? (
                                  <p className="mt-1 line-clamp-2 text-muted-foreground">
                                    {rev.textResponse}
                                  </p>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ) : (
            /* HOMEWORK ASSIGNMENT LIST */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-border bg-card p-3">
                <TeacherSearchInput
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder="Search homework, class or subject..."
                  label="Search homework"
                  className="w-full sm:w-64"
                />
                <select
                  aria-label="Filter by class"
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="min-h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
                >
                  <option value="ALL">{t("All Classes")}</option>
                  {filterClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by subject"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="min-h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
                >
                  <option value="ALL">{t("All Subjects")}</option>
                  {filterSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="min-h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
                >
                  <option value="ALL">All Types</option>
                  {CANONICAL_ASSIGNMENT_TYPES.map((tp) => (
                    <option key={tp.value} value={tp.value}>
                      {t(tp.label)}
                    </option>
                  ))}
                </select>
              </div>

              {visibleAssignments.length === 0 ? (
                <TeacherEmptyState
                  icon={<BookOpen className="size-4.5" />}
                  title="No homework assignments in this view"
                  description="Create a new assignment or adjust filters."
                  action={
                    <button
                      type="button"
                      onClick={openCreateEditor}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      {t("Create Homework")}
                    </button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {visibleAssignments.map((a) => {
                    const submitted = a.submittedCount ?? 0;
                    const pendingReview = a.pendingReviewCount ?? 0;
                    return (
                      <article
                        key={a.id}
                        data-slot="surface"
                        className="min-w-0 rounded-[10px] border border-border bg-card p-4 transition-colors hover:border-primary/40"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 space-y-1">
                            <p className="text-xs font-medium text-muted-foreground">
                              {[
                                a.subject?.name,
                                a.academicClass?.name,
                                a.classroom?.classSection?.name,
                                a.assignmentType,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                            <h3 className="text-base font-semibold text-foreground [overflow-wrap:anywhere]">
                              {a.title}
                            </h3>
                            <p className="text-xs text-muted-foreground">
                              {a.status === "SCHEDULED" && a.availableFrom
                                ? `Releases ${formatZonedDateTimeLabel(a.availableFrom, schoolTimezone, locale)} · `
                                : ""}
                              {t("Due Date")}:{" "}
                              {formatZonedDateTimeLabel(a.dueAt, schoolTimezone, locale)} ·{" "}
                              {getSubmissionModeLabel(a.submissionMode)}
                              {Number(a.maxMarks ?? 0) > 0
                                ? ` · ${Number(a.maxMarks)} Marks`
                                : " · Ungraded"}
                            </p>
                          </div>
                          <TeacherStatusIndicator label={a.status} tone={statusTone(a.status)} />
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs">
                          <div className="flex flex-wrap gap-3 text-muted-foreground">
                            <span className="tabular-nums">
                              Submitted: <strong className="text-foreground">{submitted}</strong>
                            </span>
                            <span className="tabular-nums">
                              {t("Pending Review")}:{" "}
                              <strong className="text-foreground">{pendingReview}</strong>
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setDetailAssignmentId(a.id);
                                setDetailSubTab("overview");
                              }}
                              className="inline-flex min-h-8 items-center rounded-md border border-border bg-background px-2.5 font-medium text-foreground hover:bg-muted"
                            >
                              View Details
                            </button>
                            {a.status === "DRAFT" || a.status === "SCHEDULED" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditAssignment(a)}
                                  className="inline-flex min-h-8 items-center rounded-md border border-border bg-background px-2.5 font-medium text-foreground hover:bg-muted"
                                >
                                  {t("Continue Editing")}
                                </button>
                                {confirmPublishId === a.id ? (
                                  <button
                                    type="button"
                                    disabled={busyId === a.id}
                                    onClick={() => void handlePublishAssignment(a.id)}
                                    className="inline-flex min-h-8 items-center rounded-md bg-primary px-2.5 font-medium text-primary-foreground"
                                  >
                                    Confirm Publish
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmPublishId(a.id)}
                                    className="inline-flex min-h-8 items-center rounded-md bg-primary px-2.5 font-medium text-primary-foreground"
                                  >
                                    {t("Publish Now")}
                                  </button>
                                )}
                                {confirmDeleteId === a.id ? (
                                  <button
                                    type="button"
                                    disabled={busyId === a.id}
                                    onClick={() => void handleDeleteDraft(a.id)}
                                    className="inline-flex min-h-8 items-center rounded-md bg-[var(--destructive)] px-2.5 font-medium text-white"
                                  >
                                    Confirm Delete
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(a.id)}
                                    className="inline-flex min-h-8 items-center rounded-md border border-border px-2.5 font-medium text-[var(--destructive)] hover:bg-muted"
                                  >
                                    Delete Draft
                                  </button>
                                )}
                              </>
                            ) : null}
                            {a.status === "PUBLISHED" || a.status === "CLOSED" ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSubFilterAssignmentId(a.id);
                                  setTab("submissions");
                                }}
                                className="inline-flex min-h-8 items-center rounded-md border border-primary/40 bg-[var(--accent)] px-2.5 font-medium text-primary"
                              >
                                Review ({pendingReview})
                              </button>
                            ) : null}
                            {a.status === "PUBLISHED" ? (
                              <button
                                type="button"
                                disabled={busyId === a.id}
                                onClick={() => void handleTransition(a.id, "CLOSE")}
                                className="inline-flex min-h-8 items-center rounded-md border border-border px-2.5 font-medium text-muted-foreground hover:bg-muted"
                              >
                                Close
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Rubric quick-create modal */}
      {rubricModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Grading Rubric"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-[10px] border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-foreground">Create Grading Rubric</h3>
              <button type="button" onClick={() => setRubricModalOpen(false)}>
                <X className="size-4 text-muted-foreground" />
              </button>
            </div>
            <label className="grid gap-1 text-xs font-medium text-foreground">
              Rubric Title
              <input
                type="text"
                value={rubricTitle}
                onChange={(e) => setRubricTitle(e.target.value)}
                placeholder="e.g., Algebra Problem Solving Rubric"
                className="min-h-9 rounded-md border border-input bg-background px-3 text-sm"
              />
            </label>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-foreground">Criteria</p>
              {rubricCriteria.map((c, idx) => (
                <div key={idx} className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={c.title}
                    onChange={(e) =>
                      setRubricCriteria((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, title: e.target.value } : row)),
                      )
                    }
                    placeholder="Criterion"
                    className="col-span-2 min-h-8 rounded border border-input bg-background px-2 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={c.maxMarks}
                    onChange={(e) =>
                      setRubricCriteria((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, maxMarks: e.target.value } : row)),
                      )
                    }
                    className="min-h-8 rounded border border-input bg-background px-2 text-right text-xs tabular-nums"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setRubricCriteria((prev) => [...prev, { title: "", maxMarks: "5" }])
                }
                className="text-xs font-medium text-primary hover:underline"
              >
                + Add Criterion
              </button>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRubricModalOpen(false)}
                className="min-h-9 rounded-md border border-border px-3 text-xs font-medium text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleCreateRubric()}
                className="min-h-9 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground"
              >
                Save Rubric
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <Link href="/portal/lms/materials" className="text-primary hover:underline">
          {t("Study Materials")} →
        </Link>
        <Link href="/portal/teacher/lesson-plans" className="text-primary hover:underline">
          {t("Lesson Plans")} →
        </Link>
        <Link href="/portal/lms/quizzes" className="text-primary hover:underline">
          {t("Quizzes & Tests")} →
        </Link>
      </div>
    </div>
  );
}
