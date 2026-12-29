import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MOBILE_ENDPOINTS, createIdempotencyKey } from "@arclivo/api-client";
import {
  CANONICAL_ASSIGNMENT_TYPES,
  CANONICAL_SUBMISSION_MODES,
  formatZonedDateTimeLabel,
  resolveRequestedClassroomSelection,
  utcIsoToZonedDateAndTime,
  zonedDateTimeToUtcIso,
} from "@arclivo/portal-core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AlertCircle, CheckCircle2, Paperclip, Send, Trash2, WifiOff } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { AssignmentUpload } from "@/components/forms/media-security-widgets";
import {
  AppText,
  AppScreen,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import {
  useInvalidateTeacherLms,
  useTeacherAssignments,
  useTeacherClasses,
  useTeacherLmsClassrooms,
  useTeacherLmsRubrics,
  useTeacherRoster,
} from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface LocalHomeworkMobileDraft {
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
  createdDraftId: string | null;
}

const DRAFT_KEY_PREFIX = "arclivo:mobile:teacher-hw-draft:v1";

function addDaysToIso(baseDateIso: string, days: number): string {
  const [y, m, d] = baseDateIso.split("-").map(Number);
  if (!y || !m || !d) return baseDateIso;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export default function TeacherCreateHomeworkScreen() {
  const { colors, radius, spacing } = useAppTheme();
  const { t, deviceLocaleTag } = useAppLocale();
  const router = useRouter();
  const params = useLocalSearchParams<{
    editId?: string;
    classId?: string;
    sectionId?: string;
    subjectId?: string;
  }>();

  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? "school");
  const userId = useAuthStore((s) => s.bootstrap?.user.id ?? "user");
  const schoolTz = useAuthStore((s) => s.bootstrap?.school.timezone ?? "Asia/Kolkata");
  const sessionId = useAuthStore((s) => s.bootstrap?.academicSession.currentSession?.id ?? "");
  const todaySchoolDate = useMemo(() => {
    const z = utcIsoToZonedDateAndTime(new Date().toISOString(), schoolTz);
    return z.dateIso || new Date().toISOString().slice(0, 10);
  }, [schoolTz]);

  const storageKey = `${DRAFT_KEY_PREFIX}:${schoolId}:${userId}:${params.editId ?? "new"}`;

  const classroomsQ = useTeacherLmsClassrooms();
  const classesQ = useTeacherClasses({ includeStudents: false });
  const assignmentsQ = useTeacherAssignments();
  const rubricsQ = useTeacherLmsRubrics();
  const invalidateLms = useInvalidateTeacherLms();

  const classrooms = classroomsQ.data ?? [];
  const rubrics = rubricsQ.data ?? [];
  const editingAssignment = useMemo(
    () => (params.editId ? (assignmentsQ.data ?? []).find((a) => a.id === params.editId) ?? null : null),
    [assignmentsQ.data, params.editId],
  );

  const [classroomId, setClassroomId] = useState("");
  const [classroomNotice, setClassroomNotice] = useState<string | null>(null);
  const [assignmentType, setAssignmentType] = useState<string>("HOMEWORK");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [submissionMode, setSubmissionMode] = useState<string>("TEXT");
  const [isGraded, setIsGraded] = useState(true);
  const [maxMarks, setMaxMarks] = useState("10");
  const [rubricId, setRubricId] = useState("");
  const [allowLateSubmission, setAllowLateSubmission] = useState(false);
  const [gracePeriodMinutes, setGracePeriodMinutes] = useState("0");
  const [allowResubmission, setAllowResubmission] = useState(true);
  const [publishFeedbackImmediately, setPublishFeedbackImmediately] = useState(false);
  const [scheduleRelease, setScheduleRelease] = useState(false);
  const [availableDate, setAvailableDate] = useState(todaySchoolDate);
  const [availableTime, setAvailableTime] = useState("08:00");
  const [dueDate, setDueDate] = useState(() => addDaysToIso(todaySchoolDate, 2));
  const [dueTime, setDueTime] = useState("23:59");
  const [targetAll, setTargetAll] = useState(true);
  const [audienceStudentIds, setAudienceStudentIds] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<Array<{ fileAssetId: string; label: string }>>([]);

  // P0-07 partial failure idempotency tracking
  const [createdDraftId, setCreatedDraftId] = useState<string | null>(null);
  const [prefilledEditId, setPrefilledEditId] = useState<string | null>(null);
  const [recoveredDraft, setRecoveredDraft] = useState<LocalHomeworkMobileDraft | null>(null);
  const [busyMode, setBusyMode] = useState<"DRAFT" | "SCHEDULE" | "PUBLISH" | null>(null);
  const [activatingClassroom, setActivatingClassroom] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [partialMsg, setPartialMsg] = useState<string | null>(null);

  // P0-04 explicit classroom selection (zero silent classrooms[0] fallback)
  useEffect(() => {
    if (params.editId || prefilledEditId || classrooms.length === 0) return;
    const resolution = resolveRequestedClassroomSelection({
      classrooms,
      currentSelectedId: classroomId,
      requestedClassId: params.classId,
      requestedSectionId: params.sectionId,
      requestedSubjectId: params.subjectId,
    });
    if (resolution.error) {
      setClassroomNotice(resolution.error);
    } else if (resolution.selectedId) {
      setClassroomId(resolution.selectedId);
      setClassroomNotice(null);
    }
  }, [classrooms, classroomId, params.classId, params.sectionId, params.subjectId, params.editId, prefilledEditId]);

  // Prefill when editing an existing Draft / Scheduled assignment
  useEffect(() => {
    if (!editingAssignment || prefilledEditId === editingAssignment.id) return;
    const tz = editingAssignment.schoolTimezone ?? schoolTz;
    const dueParts = utcIsoToZonedDateAndTime(editingAssignment.dueAt, tz);
    const availParts = utcIsoToZonedDateAndTime(editingAssignment.availableFrom, tz);
    const targetedIds = (editingAssignment.audiences ?? []).flatMap((aud) =>
      aud.audienceType === "STUDENT_SUBSET" && Array.isArray(aud.studentIdsJson)
        ? aud.studentIdsJson.filter((x): x is string => typeof x === "string")
        : [],
    );
    const numericMax =
      editingAssignment.maxMarks !== null && editingAssignment.maxMarks !== undefined
        ? Number(editingAssignment.maxMarks)
        : 0;

    setClassroomId(editingAssignment.classroomId ?? "");
    setAssignmentType(editingAssignment.assignmentType ?? "HOMEWORK");
    setTitle(editingAssignment.title ?? "");
    setInstructions(editingAssignment.instructions ?? "");
    setSubmissionMode(editingAssignment.submissionMode ?? "TEXT");
    setIsGraded(numericMax > 0);
    setMaxMarks(String(numericMax > 0 ? numericMax : 0));
    setRubricId(editingAssignment.rubricId ?? "");
    setAllowLateSubmission(Boolean(editingAssignment.allowLateSubmission));
    setGracePeriodMinutes(String(editingAssignment.gracePeriodMinutes ?? 0));
    setAllowResubmission(Boolean(editingAssignment.allowResubmission));
    setPublishFeedbackImmediately(Boolean(editingAssignment.feedbackVisible));
    setScheduleRelease(Boolean(editingAssignment.availableFrom) || editingAssignment.status === "SCHEDULED");
    setAvailableDate(availParts.dateIso || todaySchoolDate);
    setAvailableTime(availParts.timeHhmm || "08:00");
    setDueDate(dueParts.dateIso || dueDate);
    setDueTime(dueParts.timeHhmm || "23:59");
    setTargetAll(targetedIds.length === 0);
    setAudienceStudentIds(targetedIds);
    setAttachments(
      (editingAssignment.attachments ?? []).map((a) => ({
        fileAssetId: a.fileAssetId,
        label: a.label || a.fileAsset?.originalFilename || "Attachment",
      })),
    );
    setCreatedDraftId(editingAssignment.id);
    setPrefilledEditId(editingAssignment.id);
  }, [editingAssignment, prefilledEditId, schoolTz, todaySchoolDate, dueDate]);

  // Recover unsaved local draft
  useEffect(() => {
    if (params.editId) return;
    let cancelled = false;
    void AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (cancelled || !raw) return;
        const parsed = JSON.parse(raw) as LocalHomeworkMobileDraft;
        if (parsed.title?.trim() || parsed.instructions?.trim()) {
          setRecoveredDraft(parsed);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [storageKey, params.editId]);

  // Persist local draft whenever edited
  useEffect(() => {
    if (!title.trim() && !instructions.trim() && attachments.length === 0) return;
    const payload: LocalHomeworkMobileDraft = {
      classroomId,
      assignmentType,
      title,
      instructions,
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
      createdDraftId,
    };
    void AsyncStorage.setItem(storageKey, JSON.stringify(payload)).catch(() => undefined);
  }, [
    storageKey,
    classroomId,
    assignmentType,
    title,
    instructions,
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
    createdDraftId,
  ]);

  const selectedClassroom = useMemo(
    () => classrooms.find((c) => c.id === classroomId) ?? null,
    [classrooms, classroomId],
  );

  const studentsQ = useTeacherRoster(
    {
      classId: selectedClassroom?.academicClassId,
      sectionId: selectedClassroom?.classSectionId ?? undefined,
    },
    Boolean(selectedClassroom && !targetAll),
  );
  const classStudents = studentsQ.data ?? [];

  const unlinkedClasses = useMemo(() => {
    const out: Array<{
      academicClassId: string;
      className: string;
      sectionId: string | null;
      sectionName: string | null;
      subjectId: string;
      subjectName: string;
    }> = [];
    for (const c of classesQ.data?.classes ?? []) {
      for (const s of c.subjects) {
        const exists = classrooms.some(
          (clr) =>
            clr.academicClassId === c.academicClassId &&
            (clr.classSectionId ?? null) === (c.sectionId ?? null) &&
            clr.subjectId === s.subjectId,
        );
        if (!exists) {
          out.push({
            academicClassId: c.academicClassId,
            className: c.className,
            sectionId: c.sectionId,
            sectionName: c.sectionName,
            subjectId: s.subjectId,
            subjectName: s.subjectName,
          });
        }
      }
    }
    return out;
  }, [classesQ.data, classrooms]);

  const dueUtcPreview = useMemo(() => {
    try {
      const iso = zonedDateTimeToUtcIso(dueDate, dueTime, schoolTz);
      return formatZonedDateTimeLabel(iso, schoolTz, deviceLocaleTag);
    } catch {
      return null;
    }
  }, [dueDate, dueTime, schoolTz, deviceLocaleTag]);

  async function handleActivateClassroom(item: (typeof unlinkedClasses)[number]) {
    if (!sessionId) {
      setErrorMsg("Select an active academic session before activating a classroom.");
      return;
    }
    setActivatingClassroom(true);
    setErrorMsg(null);
    try {
      const res = await mobileApi.post<{ classroom: { id: string } }>(
        MOBILE_ENDPOINTS.lmsClassrooms,
        {
          academicSessionId: sessionId,
          academicClassId: item.academicClassId,
          classSectionId: item.sectionId,
          subjectId: item.subjectId,
          title: `${item.className}${item.sectionName ? ` ${item.sectionName}` : ""} · ${item.subjectName}`,
        },
      );
      await classroomsQ.refetch();
      if (res.classroom?.id) {
        setClassroomId(res.classroom.id);
        setClassroomNotice(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not activate classroom.");
    } finally {
      setActivatingClassroom(false);
    }
  }

  async function submitWorkflow(mode: "DRAFT" | "SCHEDULE" | "PUBLISH") {
    if (busyMode) return;
    setErrorMsg(null);
    setPartialMsg(null);

    if (!selectedClassroom) {
      setErrorMsg(t("Select an authorized class, section and subject first."));
      return;
    }
    if (title.trim().length < 3) {
      setErrorMsg("Title must be at least 3 characters.");
      return;
    }
    if (instructions.trim().length < 3) {
      setErrorMsg("Enter clear instructions (at least 3 characters).");
      return;
    }
    const parsedMax = isGraded ? Number(maxMarks) : 0;
    if (isGraded && (!Number.isFinite(parsedMax) || parsedMax <= 0 || parsedMax > 1000)) {
      setErrorMsg("Graded maximum marks must be between 1 and 1000.");
      return;
    }
    const parsedGrace = allowLateSubmission ? Math.max(0, Number(gracePeriodMinutes) || 0) : 0;

    let dueAtIso: string;
    let availableFromIso: string | undefined;
    try {
      dueAtIso = zonedDateTimeToUtcIso(dueDate, dueTime, schoolTz);
      if (mode === "SCHEDULE" || scheduleRelease) {
        availableFromIso = zonedDateTimeToUtcIso(availableDate, availableTime, schoolTz);
        if (Date.parse(availableFromIso) >= Date.parse(dueAtIso)) {
          setErrorMsg("Available From time must be earlier than the deadline.");
          return;
        }
      }
    } catch {
      setErrorMsg("Enter valid school dates (YYYY-MM-DD) and times (HH:mm).");
      return;
    }

    if (!targetAll && audienceStudentIds.length === 0) {
      setErrorMsg("Select at least one targeted student or switch to Full Class & Section.");
      return;
    }

    setBusyMode(mode);
    const activeEditId = createdDraftId ?? editingAssignment?.id ?? null;

    const attachmentUuids = attachments.map((a) => a.fileAssetId);
    const createPayload = {
      digitalClassroomId: selectedClassroom.id,
      subjectId: selectedClassroom.subjectId,
      academicSessionId: selectedClassroom.academicSessionId,
      assignmentType,
      title: title.trim(),
      instructions: instructions.trim(),
      submissionMode,
      maxMarks: isGraded ? parsedMax : 0,
      rubricId: rubricId || null,
      assignedAtIso: new Date().toISOString(),
      availableFromIso: availableFromIso ?? null,
      dueAtIso,
      allowLateSubmission,
      gracePeriodMinutes: parsedGrace,
      allowResubmission,
      isGroupSubmission: false,
      publishFeedbackImmediately,
      status: mode === "SCHEDULE" ? "SCHEDULED" : "DRAFT",
      audienceStudentIds: targetAll ? [] : audienceStudentIds,
      attachmentAssetIds: attachmentUuids,
    };

    const updatePayload = {
      subjectId: selectedClassroom.subjectId,
      assignmentType,
      title: title.trim(),
      instructions: instructions.trim(),
      submissionMode,
      maxMarks: isGraded ? parsedMax : 0,
      rubricId: rubricId || null,
      availableFromIso: availableFromIso ?? null,
      dueAtIso,
      allowLateSubmission,
      gracePeriodMinutes: parsedGrace,
      allowResubmission,
      publishFeedbackImmediately,
      status: mode === "SCHEDULE" ? "SCHEDULED" : "DRAFT",
      audienceStudentIds: targetAll ? [] : audienceStudentIds,
      attachmentAssetIds: attachmentUuids,
    };

    try {
      let targetAssignmentId = activeEditId;
      if (activeEditId) {
        await mobileApi.patch<{ assignment: { id: string } }>(
          MOBILE_ENDPOINTS.lmsAssignmentDetail(activeEditId),
          updatePayload,
        );
      } else {
        const created = await mobileApi.post<{ assignment?: { id?: string } }>(
          MOBILE_ENDPOINTS.lmsAssignments,
          createPayload,
          { idempotencyKey: createIdempotencyKey("hw") },
        );
        const newId = created.assignment?.id;
        if (!newId) {
          throw new Error("Server created the assignment without returning its ID. Refresh list to reconcile.");
        }
        targetAssignmentId = newId;
        setCreatedDraftId(newId);
      }

      if (mode === "PUBLISH") {
        try {
          await mobileApi.post(
            MOBILE_ENDPOINTS.lmsAssignmentPublish(targetAssignmentId!),
            {},
            { idempotencyKey: createIdempotencyKey("hwpub") },
          );
        } catch (pubErr) {
          // P0-07: Draft is safely saved; do NOT create duplicates on retry.
          invalidateLms();
          const detail = pubErr instanceof Error ? pubErr.message : "Network interruption during publish.";
          setPartialMsg(
            `Draft saved (${targetAssignmentId}), but publishing failed: ${detail}. Tap Publish Now again to retry without creating a duplicate.`,
          );
          setBusyMode(null);
          return;
        }
      }

      await AsyncStorage.removeItem(storageKey).catch(() => undefined);
      invalidateLms();
      router.replace("/(teacher)/homework");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save assignment.");
    } finally {
      setBusyMode(null);
    }
  }

  return (
    <AppScreen
      header={
        <ScreenHeader
          title={editingAssignment ? t("Continue Editing") : t("Create Homework")}
          subtitle={`${t("Timezone")}: ${schoolTz}`}
          showBack
        />
      }
    >
      {classroomsQ.isLoading ? (
        <ListSkeleton rows={4} />
      ) : classroomsQ.isError ? (
        <ErrorState
          message={classroomsQ.error?.message}
          onRetry={() => void classroomsQ.refetch()}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {recoveredDraft ? (
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm, borderColor: colors.accent }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <WifiOff size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="bodyMedium">{t("Recover saved draft")}</AppText>
              </View>
              <AppText variant="micro" tone="secondary">
                {recoveredDraft.title || "Untitled draft"}
              </AppText>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <PrimaryButton
                  label="Restore"
                  compact
                  onPress={() => {
                    setClassroomId(recoveredDraft.classroomId || "");
                    setAssignmentType(recoveredDraft.assignmentType || "HOMEWORK");
                    setTitle(recoveredDraft.title || "");
                    setInstructions(recoveredDraft.instructions || "");
                    setSubmissionMode(recoveredDraft.submissionMode || "TEXT");
                    setIsGraded(recoveredDraft.isGraded);
                    setMaxMarks(recoveredDraft.maxMarks || "10");
                    setRubricId(recoveredDraft.rubricId || "");
                    setAllowLateSubmission(recoveredDraft.allowLateSubmission);
                    setGracePeriodMinutes(recoveredDraft.gracePeriodMinutes || "0");
                    setAllowResubmission(recoveredDraft.allowResubmission);
                    setPublishFeedbackImmediately(recoveredDraft.publishFeedbackImmediately);
                    setScheduleRelease(recoveredDraft.scheduleRelease);
                    setAvailableDate(recoveredDraft.availableDate || todaySchoolDate);
                    setAvailableTime(recoveredDraft.availableTime || "08:00");
                    setDueDate(recoveredDraft.dueDate || dueDate);
                    setDueTime(recoveredDraft.dueTime || "23:59");
                    setTargetAll(recoveredDraft.targetAll);
                    setAudienceStudentIds(recoveredDraft.audienceStudentIds || []);
                    setAttachments(recoveredDraft.attachments || []);
                    if (recoveredDraft.createdDraftId) {
                      setCreatedDraftId(recoveredDraft.createdDraftId);
                    }
                    setRecoveredDraft(null);
                  }}
                />
                <SecondaryButton
                  label="Discard"
                  compact
                  onPress={() => {
                    void AsyncStorage.removeItem(storageKey).catch(() => undefined);
                    setRecoveredDraft(null);
                  }}
                />
              </View>
            </SurfaceGroup>
          ) : null}

          {classroomNotice ? (
            <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.error }}>
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                <AlertCircle size={15} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="bodyMedium" color={colors.error}>
                  {classroomNotice}
                </AppText>
              </View>
            </SurfaceGroup>
          ) : null}

          {partialMsg ? (
            <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.warningText }}>
              <AppText variant="bodyMedium" color={colors.warningText}>
                {partialMsg}
              </AppText>
            </SurfaceGroup>
          ) : null}

          {errorMsg ? (
            <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.error }}>
              <AppText variant="bodyMedium" color={colors.error}>
                {errorMsg}
              </AppText>
            </SurfaceGroup>
          ) : null}

          {/* Class / Section / Subject */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Class, Section & Subject" />
            {classrooms.length === 0 ? (
              <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
                <AppText variant="bodyMedium">No digital classrooms activated yet.</AppText>
                {unlinkedClasses.map((u) => (
                  <PrimaryButton
                    key={`${u.academicClassId}-${u.sectionId}-${u.subjectId}`}
                    label={`Activate ${u.className} ${u.sectionName ?? ""} · ${u.subjectName}`}
                    loading={activatingClassroom}
                    compact
                    onPress={() => void handleActivateClassroom(u)}
                  />
                ))}
              </SurfaceGroup>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {classrooms.map((c) => (
                  <FilterChip
                    key={c.id}
                    label={`${c.academicClass?.name ?? "Class"}${c.classSection?.name ? ` ${c.classSection.name}` : ""} · ${c.subject?.name ?? c.title}`}
                    selected={classroomId === c.id}
                    onPress={() => {
                      setClassroomId(c.id);
                      setClassroomNotice(null);
                      setAudienceStudentIds([]);
                    }}
                  />
                ))}
              </View>
            )}
          </View>

          {/* Assignment Type */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Assignment Type")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {CANONICAL_ASSIGNMENT_TYPES.map((tp) => (
                <FilterChip
                  key={tp.value}
                  label={t(tp.label)}
                  selected={assignmentType === tp.value}
                  onPress={() => setAssignmentType(tp.value)}
                />
              ))}
            </View>
          </View>

          {/* Core details */}
          <TextInputField
            label={t("Assignment Title")}
            required
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Quadratic Equations Exercise 4.2"
          />
          <TextInputField
            label={t("Instructions")}
            required
            value={instructions}
            onChangeText={setInstructions}
            placeholder="Enter clear steps, textbook references, or rubric criteria"
            multiline
            numberOfLines={4}
          />

          {/* Canonical Submission Method */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Submission Method")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {CANONICAL_SUBMISSION_MODES.map((m) => (
                <FilterChip
                  key={m.value}
                  label={m.label}
                  selected={submissionMode === m.value}
                  onPress={() => setSubmissionMode(m.value)}
                />
              ))}
            </View>
            <AppText variant="micro" tone="secondary">
              {CANONICAL_SUBMISSION_MODES.find((m) => m.value === submissionMode)?.description}
            </AppText>
          </View>

          {/* Grading & Rubric */}
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              <FilterChip
                label="Graded Assignment"
                selected={isGraded}
                onPress={() => setIsGraded(true)}
              />
              <FilterChip
                label="Ungraded (0 Marks)"
                selected={!isGraded}
                onPress={() => setIsGraded(false)}
              />
            </View>
            {isGraded ? (
              <View style={{ gap: spacing.sm }}>
                <TextInputField
                  label={t("Maximum Marks")}
                  value={maxMarks}
                  onChangeText={setMaxMarks}
                  keyboardType="numeric"
                  placeholder="10"
                />
                {rubrics.length > 0 ? (
                  <View style={{ gap: spacing.xs }}>
                    <AppText variant="micro" tone="secondary">
                      Optional Rubric
                    </AppText>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                      <FilterChip
                        label="No Rubric"
                        selected={!rubricId}
                        onPress={() => setRubricId("")}
                      />
                      {rubrics.map((r) => (
                        <FilterChip
                          key={r.id}
                          label={`${r.title} (${Number(r.totalMaxMarks)})`}
                          selected={rubricId === r.id}
                          onPress={() => {
                            setRubricId(r.id);
                            setMaxMarks(String(Number(r.totalMaxMarks)));
                          }}
                        />
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : (
              <AppText variant="micro" tone="secondary">
                Students can be reviewed and given qualitative feedback without numeric marks.
              </AppText>
            )}
          </SurfaceGroup>

          {/* School-Timezone Deadlines & Rules */}
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
            <SectionHeader title={`Schedule & Deadlines (${schoolTz})`} />
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextInputField
                  label={t("Due Date")}
                  value={dueDate}
                  onChangeText={setDueDate}
                  placeholder="YYYY-MM-DD"
                />
              </View>
              <View style={{ width: 110 }}>
                <TextInputField
                  label={t("Due Time")}
                  value={dueTime}
                  onChangeText={setDueTime}
                  placeholder="23:59"
                />
              </View>
            </View>
            {dueUtcPreview ? (
              <AppText variant="micro" color={colors.accent}>
                Student deadline ({schoolTz}): {dueUtcPreview}
              </AppText>
            ) : null}

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              <FilterChip
                label={t("Allow Late Submission")}
                selected={allowLateSubmission}
                onPress={() => setAllowLateSubmission((v) => !v)}
              />
              <FilterChip
                label={t("Allow Resubmission")}
                selected={allowResubmission}
                onPress={() => setAllowResubmission((v) => !v)}
              />
              <FilterChip
                label="Publish Feedback Auto"
                selected={publishFeedbackImmediately}
                onPress={() => setPublishFeedbackImmediately((v) => !v)}
              />
              <FilterChip
                label={t("Schedule Later")}
                selected={scheduleRelease}
                onPress={() => setScheduleRelease((v) => !v)}
              />
            </View>

            {allowLateSubmission ? (
              <TextInputField
                label={`${t("Grace Period")} (minutes)`}
                value={gracePeriodMinutes}
                onChangeText={setGracePeriodMinutes}
                keyboardType="numeric"
                placeholder="0"
              />
            ) : null}

            {scheduleRelease ? (
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <TextInputField
                    label={t("Available From")}
                    value={availableDate}
                    onChangeText={setAvailableDate}
                    placeholder="YYYY-MM-DD"
                  />
                </View>
                <View style={{ width: 110 }}>
                  <TextInputField
                    label="Time"
                    value={availableTime}
                    onChangeText={setAvailableTime}
                    placeholder="08:00"
                  />
                </View>
              </View>
            ) : null}
          </SurfaceGroup>

          {/* Student Targeting */}
          {selectedClassroom ? (
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
              <SectionHeader title="Student Audience" />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                <FilterChip
                  label="Full Class & Section"
                  selected={targetAll}
                  onPress={() => setTargetAll(true)}
                />
                <FilterChip
                  label={`Specific Students (${audienceStudentIds.length})`}
                  selected={!targetAll}
                  onPress={() => setTargetAll(false)}
                />
              </View>
              {!targetAll ? (
                studentsQ.isError ? (<PrimaryButton label={t("Retry")} onPress={() => void studentsQ.refetch()} />) : studentsQ.isLoading ? (
                  <AppText variant="micro" tone="secondary">
                    Loading roster...
                  </AppText>
                ) : (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                    {classStudents.map((st) => {
                      const picked = audienceStudentIds.includes(st.id);
                      return (
                        <FilterChip
                          key={st.id}
                          label={`${st.rollNumber ? `${st.rollNumber}. ` : ""}${st.name}`}
                          selected={picked}
                          onPress={() =>
                            setAudienceStudentIds((prev) =>
                              picked ? prev.filter((id) => id !== st.id) : [...prev, st.id],
                            )
                          }
                        />
                      );
                    })}
                  </View>
                )
              ) : null}
            </SurfaceGroup>
          ) : null}

          {/* Reference Attachments */}
          <View style={{ gap: spacing.sm }}>
            <AssignmentUpload
              uploadPath={MOBILE_ENDPOINTS.lmsFilesUpload}
              onUploaded={(uploaded) =>
                setAttachments((prev) => [
                  ...prev,
                  { fileAssetId: uploaded.fileAssetId, label: uploaded.originalName },
                ])
              }
            />
            {attachments.map((att) => (
              <SurfaceGroup
                key={att.fileAssetId}
                style={{
                  padding: spacing.sm,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                  <Paperclip size={14} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                  <AppText variant="bodyMedium" numberOfLines={1} style={{ flex: 1 }}>
                    {att.label}
                  </AppText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove attachment"
                  onPress={() =>
                    setAttachments((prev) =>
                      prev.filter((item) => item.fileAssetId !== att.fileAssetId),
                    )
                  }
                  style={{ padding: 6 }}
                >
                  <Trash2 size={15} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />
                </Pressable>
              </SurfaceGroup>
            ))}
          </View>

          {/* Actions */}
          <View style={{ gap: spacing.sm, paddingBottom: spacing.lg }}>
            <PrimaryButton
              label={scheduleRelease ? t("Schedule Later") : t("Publish Now")}
              loading={busyMode === "PUBLISH" || busyMode === "SCHEDULE"}
              disabled={Boolean(busyMode)}
              onPress={() => void submitWorkflow(scheduleRelease ? "SCHEDULE" : "PUBLISH")}
              icon={<Send size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
            />
            <SecondaryButton
              label={t("Save Draft")}
              loading={busyMode === "DRAFT"}
              disabled={Boolean(busyMode)}
              onPress={() => void submitWorkflow("DRAFT")}
              icon={<CheckCircle2 size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          </View>
        </View>
      )}
    </AppScreen>
  );
}
