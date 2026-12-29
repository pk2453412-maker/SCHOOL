import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MOBILE_ENDPOINTS, createIdempotencyKey } from "@arclivo/api-client";
import {
  formatZonedDateTimeLabel,
  utcIsoToZonedDateAndTime,
  zonedDateTimeToUtcIso,
} from "@arclivo/portal-core";
import { CheckCircle2, Edit3, NotebookPen, Plus, Send, WifiOff } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListSkeleton,
  MetricTile,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import {
  useInvalidateTeacherLms,
  useTeacherLessonPlans,
} from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

type PlanFilter =
  | "ALL"
  | "DRAFT"
  | "CHANGES_REQUESTED"
  | "SUBMITTED"
  | "APPROVED"
  | "COMPLETED";

const LP_LOCAL_PREFIX = "arclivo:mobile:teacher-lp-draft:v1";

interface LocalPlanDraft {
  editingId: string | null;
  assignmentId: string;
  plannedDate: string;
  chapterTitle: string;
  topicTitle: string;
  objectives: string;
  teachingMethod: string;
  activitiesText: string;
  assessmentNotes: string;
}

function statusTone(status: string): "success" | "warning" | "error" | "neutral" | "accent" {
  switch (status) {
    case "COMPLETED":
    case "APPROVED":
      return "success";
    case "CHANGES_REQUESTED":
      return "error";
    case "SUBMITTED":
      return "accent";
    case "RESCHEDULED":
      return "warning";
    default:
      return "neutral";
  }
}

export default function TeacherLessonPlansScreen() {
  const { colors, spacing } = useAppTheme();
  const { t, deviceLocaleTag } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? "school");
  const userId = useAuthStore((s) => s.bootstrap?.user.id ?? "user");
  const schoolTz = useAuthStore((s) => s.bootstrap?.school.timezone ?? "Asia/Kolkata");
  const todaySchoolDate = useMemo(
    () => utcIsoToZonedDateAndTime(new Date().toISOString(), schoolTz).dateIso || new Date().toISOString().slice(0, 10),
    [schoolTz],
  );
  const storageKey = `${LP_LOCAL_PREFIX}:${schoolId}:${userId}`;

  const plansQ = useTeacherLessonPlans();
  const invalidateLms = useInvalidateTeacherLms();

  const plans = plansQ.data?.lessonPlans ?? [];
  const assignments = plansQ.data?.assignments ?? [];

  const [filter, setFilter] = useState<PlanFilter>("ALL");
  const [search, setSearch] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [assignmentId, setAssignmentId] = useState("");
  const [plannedDate, setPlannedDate] = useState(todaySchoolDate);
  const [chapterTitle, setChapterTitle] = useState("");
  const [topicTitle, setTopicTitle] = useState("");
  const [objectives, setObjectives] = useState("");
  const [teachingMethod, setTeachingMethod] = useState("");
  const [activitiesText, setActivitiesText] = useState("");
  const [assessmentNotes, setAssessmentNotes] = useState("");
  const [recovered, setRecovered] = useState<LocalPlanDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!assignmentId && assignments[0]) {
      setAssignmentId(assignments[0].id);
    }
  }, [assignments, assignmentId]);

  useEffect(() => {
    let cancelled = false;
    void AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (cancelled || !raw) return;
        const parsed = JSON.parse(raw) as LocalPlanDraft;
        if (parsed.chapterTitle?.trim() || parsed.topicTitle?.trim() || parsed.objectives?.trim()) {
          setRecovered(parsed);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  useEffect(() => {
    if (!editorOpen || (!chapterTitle.trim() && !topicTitle.trim() && !objectives.trim())) return;
    const draft: LocalPlanDraft = {
      editingId,
      assignmentId,
      plannedDate,
      chapterTitle,
      topicTitle,
      objectives,
      teachingMethod,
      activitiesText,
      assessmentNotes,
    };
    void AsyncStorage.setItem(storageKey, JSON.stringify(draft)).catch(() => undefined);
  }, [
    storageKey,
    editorOpen,
    editingId,
    assignmentId,
    plannedDate,
    chapterTitle,
    topicTitle,
    objectives,
    teachingMethod,
    activitiesText,
    assessmentNotes,
  ]);

  const counts = useMemo(
    () => ({
      total: plans.length,
      drafts: plans.filter((p) => p.status === "DRAFT" || p.status === "CHANGES_REQUESTED").length,
      submitted: plans.filter((p) => p.status === "SUBMITTED").length,
      completed: plans.filter((p) => p.status === "COMPLETED").length,
    }),
    [plans],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plans.filter((p) => {
      if (filter !== "ALL" && p.status !== filter) return false;
      if (q) {
        const hay = [p.title, p.subject?.name, p.academicClass?.name, p.classSection?.name]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [plans, filter, search]);

  function openNew() {
    setEditingId(null);
    setAssignmentId((cur) => (cur && assignments.some((a) => a.id === cur) ? cur : assignments[0]?.id ?? ""));
    setPlannedDate(todaySchoolDate);
    setChapterTitle("");
    setTopicTitle("");
    setObjectives("");
    setTeachingMethod("");
    setActivitiesText("");
    setAssessmentNotes("");
    setErrorMsg(null);
    setEditorOpen(true);
  }

  function openEdit(plan: (typeof plans)[number]) {
    const matchingAssign = assignments.find(
      (a) =>
        a.academicClassId === plan.academicClassId &&
        a.subjectId === plan.subjectId &&
        (a.sectionId ?? null) === (plan.classSectionId ?? null),
    );
    const titleParts = plan.title.split(/\s*[—–-]\s*/);
    setEditingId(plan.id);
    if (matchingAssign) setAssignmentId(matchingAssign.id);
    setPlannedDate(utcIsoToZonedDateAndTime(plan.plannedDate, schoolTz).dateIso || todaySchoolDate);
    setChapterTitle(titleParts[0]?.trim() || plan.title);
    setTopicTitle(titleParts.slice(1).join(" - ").trim() || plan.title);
    setObjectives(plan.objectives ?? "");
    setTeachingMethod(plan.teachingMethod ?? "");
    setActivitiesText((plan.activities ?? []).map((a) => a.title).join("\n"));
    setAssessmentNotes(plan.assessmentNotes ?? "");
    setErrorMsg(null);
    setEditorOpen(true);
  }

  async function handleSave(submitImmediately: boolean) {
    if (saving) return;
    setErrorMsg(null);
    setNotice(null);
    const chosen = assignments.find((a) => a.id === assignmentId);
    if (!editingId && !chosen) {
      setErrorMsg("Select an assigned class and subject first.");
      return;
    }
    const cleanObjectives = objectives
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!chapterTitle.trim() || !topicTitle.trim() || cleanObjectives.length === 0 || teachingMethod.trim().length < 2) {
      setErrorMsg("Enter chapter, topic, teaching method, and at least one objective.");
      return;
    }

    let plannedDateIso: string;
    try {
      plannedDateIso = zonedDateTimeToUtcIso(plannedDate.trim(), "09:00", schoolTz);
    } catch {
      setErrorMsg("Enter Planned Date as YYYY-MM-DD.");
      return;
    }

    const parsedActivities = activitiesText
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      const basePayload = {
        plannedDateIso,
        chapterTitle: chapterTitle.trim(),
        topicTitle: topicTitle.trim(),
        objectives: cleanObjectives,
        teachingMethod: teachingMethod.trim(),
        activities: parsedActivities,
        assessmentStrategy: assessmentNotes.trim() || undefined,
        status: submitImmediately ? "SUBMITTED" : "DRAFT",
      };
      if (editingId) {
        await mobileApi.patch(MOBILE_ENDPOINTS.teacherLessonPlanDetail(editingId), basePayload);
        setNotice(submitImmediately ? "Lesson plan updated and submitted." : "Lesson plan draft updated.");
      } else {
        await mobileApi.post(
          MOBILE_ENDPOINTS.teacherLessonPlans,
          {
            ...basePayload,
            academicSessionId: chosen!.academicSessionId,
            academicClassId: chosen!.academicClassId,
            classSectionId: chosen!.sectionId,
            subjectId: chosen!.subjectId,
            planType: "DAILY",
            requiresApproval: true,
          },
          { idempotencyKey: createIdempotencyKey("lp") },
        );
        setNotice(submitImmediately ? "Lesson plan submitted for approval." : "Lesson plan saved as draft.");
      }
      await AsyncStorage.removeItem(storageKey).catch(() => undefined);
      setEditorOpen(false);
      setEditingId(null);
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save lesson plan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTransition(planId: string, action: "SUBMIT" | "COMPLETE") {
    if (busyId) return;
    setBusyId(planId);
    setErrorMsg(null);
    setNotice(null);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.teacherLessonPlanReview(planId), { action });
      setNotice(action === "SUBMIT" ? "Lesson plan submitted for approval." : "Lesson marked as completed.");
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update lesson plan.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppScreen
      refreshing={plansQ.isRefetching}
      onRefresh={() => void plansQ.refetch()}
      header={
        <ScreenHeader
          title={t("Lesson Plans")}
          subtitle={`${plans.length} plans`}
          showBack
          rightAction={
            assignments.length > 0 ? (
              <PrimaryButton
                label={editorOpen ? t("Close") : t("Create")}
                compact
                icon={<Plus size={14} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => (editorOpen ? setEditorOpen(false) : openNew())}
              />
            ) : undefined
          }
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          <MetricTile label="Total" value={counts.total} />
          <MetricTile label={t("Drafts")} value={counts.drafts} tone="warning" />
          <MetricTile label="Submitted" value={counts.submitted} tone="accent" />
          <MetricTile label="Completed" value={counts.completed} tone="success" />
        </View>

        {recovered && !editorOpen ? (
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm, borderColor: colors.accent }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <WifiOff size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
              <AppText variant="bodyMedium">{t("Recover saved draft")}</AppText>
            </View>
            <AppText variant="micro" tone="secondary">
              {recovered.chapterTitle || recovered.topicTitle || "Untitled lesson plan"}
            </AppText>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <PrimaryButton
                label="Restore"
                compact
                onPress={() => {
                  setEditingId(recovered.editingId);
                  setAssignmentId(recovered.assignmentId);
                  setPlannedDate(recovered.plannedDate || todaySchoolDate);
                  setChapterTitle(recovered.chapterTitle || "");
                  setTopicTitle(recovered.topicTitle || "");
                  setObjectives(recovered.objectives || "");
                  setTeachingMethod(recovered.teachingMethod || "");
                  setActivitiesText(recovered.activitiesText || "");
                  setAssessmentNotes(recovered.assessmentNotes || "");
                  setRecovered(null);
                  setEditorOpen(true);
                }}
              />
              <SecondaryButton
                label="Discard"
                compact
                onPress={() => {
                  void AsyncStorage.removeItem(storageKey).catch(() => undefined);
                  setRecovered(null);
                }}
              />
            </View>
          </SurfaceGroup>
        ) : null}

        {notice ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.success }}>
            <AppText variant="bodyMedium" color={colors.success}>
              {notice}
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

        {editorOpen ? (
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
            <SectionHeader title={editingId ? "Edit Lesson Plan" : "New Lesson Plan"} />
            {!editingId ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {assignments.map((a) => (
                  <FilterChip
                    key={a.id}
                    label={`${a.academicClass.name}${a.section?.name ? ` ${a.section.name}` : ""} · ${a.subject.name}`}
                    selected={assignmentId === a.id}
                    onPress={() => setAssignmentId(a.id)}
                  />
                ))}
              </View>
            ) : null}
            <TextInputField
              label="Planned Date (YYYY-MM-DD)"
              value={plannedDate}
              onChangeText={setPlannedDate}
              placeholder="YYYY-MM-DD"
            />
            <TextInputField
              label="Chapter Title"
              required
              value={chapterTitle}
              onChangeText={setChapterTitle}
              placeholder="e.g. Ch 4: Quadratic Equations"
            />
            <TextInputField
              label="Topic Title"
              required
              value={topicTitle}
              onChangeText={setTopicTitle}
              placeholder="e.g. Factorization by Splitting Middle Term"
            />
            <TextInputField
              label={t("Learning Objectives")}
              value={objectives}
              onChangeText={setObjectives}
              placeholder="Students will be able to..."
              multiline
              numberOfLines={3}
            />
            <TextInputField
              label="Teaching Method & Activities (comma-separated)"
              value={teachingMethod}
              onChangeText={setTeachingMethod}
              placeholder="Worked examples, guided group problems"
            />
            <TextInputField
              label="Classroom Activities"
              value={activitiesText}
              onChangeText={setActivitiesText}
              placeholder="Board warmup, Pair exercise"
            />
            <TextInputField
              label="Assessment / Homework Link Notes"
              value={assessmentNotes}
              onChangeText={setAssessmentNotes}
              placeholder="Exit quiz + Ex 4.2 Q1-Q5"
            />
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <SecondaryButton
                label={t("Save Draft")}
                compact
                loading={saving}
                onPress={() => void handleSave(false)}
              />
              <PrimaryButton
                label="Submit for Approval"
                compact
                loading={saving}
                icon={<Send size={13} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => void handleSave(true)}
              />
            </View>
          </SurfaceGroup>
        ) : null}

        <TextInputField
          value={search}
          onChangeText={setSearch}
          placeholder="Search lesson plans..."
        />

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          {(["ALL", "DRAFT", "CHANGES_REQUESTED", "SUBMITTED", "APPROVED", "COMPLETED"] as const).map(
            (st) => (
              <FilterChip
                key={st}
                label={st === "ALL" ? t("All") : st.replace(/_/g, " ")}
                selected={filter === st}
                onPress={() => setFilter(st)}
              />
            ),
          )}
        </View>

        {plansQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : plansQ.isError ? (
          <ErrorState message={plansQ.error?.message} onRetry={() => void plansQ.refetch()} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<NotebookPen size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            title="No lesson plans found"
            description="Create a structured daily or weekly lesson plan."
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {filtered.map((plan) => {
              const canEdit = plan.status === "DRAFT" || plan.status === "CHANGES_REQUESTED";
              const canComplete = plan.status === "APPROVED" || plan.status === "RESCHEDULED";
              return (
                <SurfaceGroup key={plan.id} style={{ padding: spacing.md, gap: spacing.sm }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: spacing.sm,
                    }}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="rowTitle">{plan.title}</AppText>
                      <AppText variant="micro" tone="secondary">
                        {[
                          plan.academicClass?.name,
                          plan.classSection?.name,
                          plan.subject?.name,
                          formatZonedDateTimeLabel(
                            plan.plannedDate,
                            schoolTz,
                            deviceLocaleTag,
                          ),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </AppText>
                    </View>
                    <StatusIndicator label={plan.status.replace(/_/g, " ")} tone={statusTone(plan.status)} />
                  </View>

                  {plan.objectives ? <AppText variant="body">{plan.objectives}</AppText> : null}
                  {plan.reviewerComments ? (
                    <AppText variant="micro" color={colors.warningText}>
                      Reviewer comment: {plan.reviewerComments}
                    </AppText>
                  ) : null}

                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                    {canEdit ? (
                      <>
                        <SecondaryButton
                          label={t("Edit")}
                          compact
                          icon={<Edit3 size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                          onPress={() => openEdit(plan)}
                        />
                        <PrimaryButton
                          label="Submit"
                          compact
                          loading={busyId === plan.id}
                          icon={<Send size={13} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                          onPress={() => void handleTransition(plan.id, "SUBMIT")}
                        />
                      </>
                    ) : null}
                    {canComplete ? (
                      <PrimaryButton
                        label="Mark Completed"
                        compact
                        loading={busyId === plan.id}
                        icon={<CheckCircle2 size={13} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                        onPress={() => void handleTransition(plan.id, "COMPLETE")}
                      />
                    ) : null}
                  </View>
                </SurfaceGroup>
              );
            })}
          </View>
        )}
      </View>
    </AppScreen>
  );
}
