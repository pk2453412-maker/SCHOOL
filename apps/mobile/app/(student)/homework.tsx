import {
  studentDueLabel,
  studentAssignmentList,
  studentDeadlineClosed,
  studentSubmissionAction,
  studentWorkFilters,
  type StudentWorkFilter,
  pendingStudentWork,
  studentSchoolDate,
  type StudentWorkState,
} from "@arclivo/portal-core";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  CalendarDays,
  FileText,
  SlidersHorizontal,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  Plus,
  Trash2,
} from "lucide-react-native";
import {
  AppScreen,
  AppText,
  BaseButton,
  BottomSheet,
  DatePickerField,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  NetworkStatusBanner,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import {
  readPersonalPlannerTasks,
  savePersonalPlannerTasks,
} from "@/features/student/student-storage";
import { useStudentExaminations, useStudentHomework } from "@/features/student/student-queries";
import type { PersonalPlannerTask } from "@/features/student/student-types";
import { useAuthStore } from "@/stores/auth.store";

type TaskMode = "SCHOOL" | "PLANNER";

function statusPillForFilter(bucket: StudentWorkState, t: (k: string) => string) {
  switch (bucket) {
    case "EXCUSED":
      return { label: t("Excused"), tone: "neutral" as const };
    case "DRAFT":
      return { label: t("Draft"), tone: "neutral" as const };
    case "DUE_TODAY":
      return { label: t("Due today"), tone: "warning" as const };
    case "OVERDUE":
      return { label: t("Overdue"), tone: "error" as const };
    case "SUBMITTED":
      return { label: t("Submitted"), tone: "info" as const };
    case "REVIEWED":
      return { label: t("Reviewed"), tone: "success" as const };
    case "RETURNED":
      return { label: t("Returned for correction"), tone: "error" as const };
    default:
      return { label: t("Upcoming"), tone: "neutral" as const };
  }
}

export default function StudentTasksScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, language } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id ?? "";
  const userId = bootstrap?.user.id ?? "";

  const [mode, setMode] = useState<TaskMode>("SCHOOL");
  const caps = useMobileCapabilities();
  const [statusFilter, setStatusFilter] = useState<StudentWorkFilter>("pending");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");

  const homework = useStudentHomework();
  const exams = useStudentExaminations();

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const todayIso = studentSchoolDate(new Date(now), homework.data?.[0]?.schoolTimezone);
  const pending = useMemo(
    () => pendingStudentWork(homework.data ?? [], todayIso),
    [homework.data, todayIso],
  );

  // Personal Planner Reminders (kept strictly separate from official school tasks)
  const [personalTasks, setPersonalTasks] = useState<PersonalPlannerTask[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [newDueDate, setNewDueDate] = useState(todayIso);
  const [plannerErr, setPlannerErr] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId || !userId) return;
    void readPersonalPlannerTasks(schoolId, userId).then(setPersonalTasks);
  }, [schoolId, userId]);

  const subjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const hw of homework.data ?? []) {
      map.set(hw.subject.id, hw.subject.name);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [homework.data]);

  const { counts, visible } = useMemo(
    () =>
      studentAssignmentList(homework.data ?? [], {
        todayIso,
        tab: statusFilter,
        query,
        subject: subjectFilter,
      }),
    [homework.data, todayIso, statusFilter, query, subjectFilter],
  );
  const clearFilters = () => {
    setQuery("");
    setSubjectFilter("ALL");
    setStatusFilter("pending");
  };

  const addPersonalTask = async () => {
    if (!schoolId || !userId) return;
    if (!newTitle.trim()) {
      setPlannerErr("Enter a reminder title.");
      return;
    }
    const created: PersonalPlannerTask = {
      id: `rem_${Date.now()}`,
      schoolId,
      userId,
      title: newTitle.trim(),
      subjectLabel: newSubject.trim() || undefined,
      dueDate: newDueDate,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    const next = [created, ...personalTasks];
    setPersonalTasks(next);
    await savePersonalPlannerTasks(schoolId, userId, next);
    setNewTitle("");
    setNewSubject("");
    setPlannerErr(null);
    setAddOpen(false);
  };

  const togglePersonalTask = async (taskId: string) => {
    if (!schoolId || !userId) return;
    const next = personalTasks.map((item) =>
      item.id === taskId ? { ...item, completed: !item.completed } : item,
    );
    setPersonalTasks(next);
    await savePersonalPlannerTasks(schoolId, userId, next);
  };

  const deletePersonalTask = async (taskId: string) => {
    if (!schoolId || !userId) return;
    const next = personalTasks.filter((item) => item.id !== taskId);
    setPersonalTasks(next);
    await savePersonalPlannerTasks(schoolId, userId, next);
  };

  return (
    <AppScreen
      refreshing={homework.isRefetching || exams.isRefetching}
      onRefresh={() => {
        void homework.refetch();
        if (caps.canViewOwnExaminations) void exams.refetch();
      }}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          title={t(mode === "SCHOOL" ? "Assignments" : "Personal Planner")}
          rightAction={
            <FilterChip
              label={t("Online Quizzes")}
              selected={false}
              onPress={() => router.push("/(student)/quizzes")}
            />
          }
        />
      }
    >
      <View
        style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs }}
      >
        <FilterChip
          label={t("Assignments")}
          selected={mode === "SCHOOL"}
          onPress={() => setMode("SCHOOL")}
        />
        <FilterChip
          label={t("Personal Planner")}
          selected={mode === "PLANNER"}
          onPress={() => setMode("PLANNER")}
        />
        {mode === "SCHOOL" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Filter tasks")}
            accessibilityState={{ expanded: filtersOpen }}
            onPress={() => setFiltersOpen(!filtersOpen)}
            style={{
              marginLeft: "auto",
              width: 44,
              height: 44,
              justifyContent: "center",
              alignItems: "center",
              backgroundColor:
                filtersOpen || query || subjectFilter !== "ALL"
                  ? colors.accentSoft
                  : colors.surface,
              borderRadius: 8,
            }}
          >
            <SlidersHorizontal size={19} color={colors.accent} />
          </Pressable>
        ) : (
          <BaseButton
            label={t("Add")}
            variant="outline"
            compact
            icon={<Plus size={15} color={colors.accent} />}
            onPress={() => setAddOpen(true)}
          />
        )}
      </View>
      {mode === "SCHOOL" ? (
        <View style={{ gap: spacing.md }}>
          <View
            accessibilityRole="tablist"
            style={{ flexDirection: "row", borderBottomColor: colors.border, borderBottomWidth: 1 }}
          >
            {studentWorkFilters.slice(0, 2).map(([key, label]) => (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: statusFilter === key }}
                onPress={() => setStatusFilter(key)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 44,
                  borderBottomWidth: 3,
                  borderBottomColor: key === statusFilter ? colors.accent : "transparent",
                }}
              >
                <AppText
                  variant="rowTitle"
                  color={statusFilter === key ? colors.accent : colors.textSecondary}
                >
                  {t(label)}
                  {homework.data ? " (" + counts[key] + ")" : ""}
                </AppText>
              </Pressable>
            ))}
          </View>
          {filtersOpen ? (
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
              <TextInputField
                accessibilityLabel={t("Search homework...")}
                placeholder={t("Search homework...")}
                value={query}
                onChangeText={setQuery}
              />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {studentWorkFilters.slice(2).map(([key, label]) => (
                  <FilterChip
                    key={key}
                    label={t(label) + " (" + counts[key] + ")"}
                    selected={statusFilter === key}
                    onPress={() => setStatusFilter(key)}
                  />
                ))}
              </View>
              {subjectOptions.length > 1 && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  <FilterChip
                    label={t("All subjects")}
                    selected={subjectFilter === "ALL"}
                    onPress={() => setSubjectFilter("ALL")}
                  />
                  {subjectOptions.map((s) => (
                    <FilterChip
                      key={s.id}
                      label={s.name}
                      selected={subjectFilter === s.id}
                      onPress={() => setSubjectFilter(s.id)}
                    />
                  ))}
                </View>
              )}
              <BaseButton
                variant="outline"
                label={t("Clear filters")}
                compact
                onPress={clearFilters}
              />
            </SurfaceGroup>
          ) : query ||
            subjectFilter !== "ALL" ||
            !["pending", "submitted"].includes(statusFilter) ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
              <AppText style={{ flex: 1 }} variant="meta" numberOfLines={2}>
                {[
                  t(studentWorkFilters.find(([key]) => key === statusFilter)![1]),
                  subjectOptions.find((s) => s.id === subjectFilter)?.name,
                  query,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </AppText>
              <BaseButton
                label={t("Clear filters")}
                compact
                variant="outline"
                onPress={clearFilters}
              />
            </View>
          ) : null}
          {homework.isLoading ? (
            <ListSkeleton rows={6} rowHeight={62} />
          ) : homework.error ? (
            <ErrorState
              message={toConciseErrorMessage(homework.error)}
              onRetry={() => void homework.refetch()}
            />
          ) : visible.length > 0 ? (
            <View style={{ gap: spacing.md }}>
              {visible.map(({ item: hw, state, deadline, urgency }) => {
                const pill = statusPillForFilter(state, t);
                const score = hw.submissions[0]?.grade;
                const closed = studentDeadlineClosed(hw, now);
                const action =
                  caps.canSubmitOwnAssignments && hw.canSubmit !== false && !closed
                    ? studentSubmissionAction(state, hw.submissionMode, hw.allowResubmission)
                    : null;
                const continueDraft = state === "DRAFT" && action;
                return (
                  <SurfaceGroup key={hw.id} style={{ padding: spacing.md, gap: spacing.sm }}>
                    <View style={{ flexDirection: "row", gap: spacing.sm }}>
                      <FileText size={23} strokeWidth={1.6} color={colors.textPrimary} />
                      <View style={{ flex: 1, gap: 4 }}>
                        <AppText variant="meta" tone="secondary">
                          {hw.subject.name}
                        </AppText>
                        <AppText variant="sectionTitle" style={{ fontWeight: "700" }}>
                          {hw.title}
                        </AppText>
                        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                          <StatusIndicator label={pill.label} tone={pill.tone} />
                          {(state === "DRAFT" || state === "RETURNED") &&
                            urgency &&
                            urgency !== "upcoming" && (
                              <StatusIndicator
                                label={t(urgency === "overdue" ? "Overdue" : "Due today")}
                                tone={urgency === "overdue" ? "error" : "warning"}
                              />
                            )}
                        </View>
                        {deadline && (
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                            <CalendarDays size={14} color={colors.textSecondary} />
                            <AppText variant="meta" tone="secondary" style={{ flexShrink: 1 }}>
                              {studentDueLabel(
                                hw.dueAt!,
                                hw.schoolTimezone,
                                language === "hi" ? "hi-IN" : "en-IN",
                              )}
                            </AppText>
                          </View>
                        )}
                        {score?.obtainedMarks != null && (
                          <AppText variant="bodyMedium" tone="accent">
                            {String(score.obtainedMarks)} /{" "}
                            {String(score.maxMarksSnapshot ?? hw.maxMarks ?? "—")}
                          </AppText>
                        )}
                      </View>
                    </View>
                    <BaseButton
                      label={t(
                        continueDraft
                          ? "Continue draft"
                          : action === "RESUBMIT" && state === "RETURNED"
                            ? "Resubmit assignment"
                            : "View details",
                      )}
                      variant={continueDraft ? "primary" : "outline"}
                      onPress={() => router.push(`/(student)/homework/${hw.id}`)}
                    />
                  </SurfaceGroup>
                );
              })}
            </View>
          ) : (
            <EmptyState
              title={t(
                statusFilter === "pending" && !query && subjectFilter === "ALL"
                  ? "No pending homework"
                  : "No assignments in this view",
              )}
              description={t("Try another filter or view your personal planner.")}
            />
          )}
        </View>
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Personal Reminders")} />
            {personalTasks.length > 0 ? (
              <SurfaceGroup>
                {personalTasks.map((task, idx, arr) => (
                  <ListRow
                    key={task.id}
                    title={task.title}
                    subtitle={`${task.dueDate}${task.subjectLabel ? ` · ${task.subjectLabel}` : ""} · ${t("Personal")}`}
                    leading={
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: task.completed }}
                        onPress={() => void togglePersonalTask(task.id)}
                      >
                        <CheckCircle2
                          size={19}
                          color={task.completed ? colors.success : colors.textMuted}
                          strokeWidth={ICON_STROKE_WIDTH}
                        />
                      </Pressable>
                    }
                    trailing={
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Delete reminder"
                        onPress={() => void deletePersonalTask(task.id)}
                        style={{ padding: 6 }}
                      >
                        <Trash2
                          size={16}
                          color={colors.textMuted}
                          strokeWidth={ICON_STROKE_WIDTH}
                        />
                      </Pressable>
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            ) : (
              <EmptyState
                title={t("Personal Reminders")}
                description="Add personal study reminders without altering official school assignments."
                actionLabel={t("Add")}
                onAction={() => setAddOpen(true)}
              />
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("School Assignments")} />
            {pending.length > 0 ? (
              <SurfaceGroup>
                {pending.slice(0, 6).map(({ item: hw }, idx, arr) => (
                  <ListRow
                    key={hw.id}
                    title={hw.title}
                    subtitle={`${hw.subject.name}${hw.dueAt ? ` · ${studentSchoolDate(hw.dueAt, hw.schoolTimezone)}` : ""}`}
                    leading={
                      <ClipboardList
                        size={17}
                        color={colors.accent}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push(`/(student)/homework/${hw.id}`)}
                  />
                ))}
              </SurfaceGroup>
            ) : null}
          </View>

          {caps.canViewOwnExaminations &&
          (exams.data?.examinations ?? []).filter((e) => e.bucket !== "COMPLETED").length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Upcoming Examinations")} />
              <SurfaceGroup>
                {exams
                  .data!.examinations.filter((e) => e.bucket !== "COMPLETED")
                  .map((ex, idx, arr) => (
                    <ListRow
                      key={ex.id}
                      title={ex.name}
                      subtitle={`${ex.startDate} – ${ex.endDate}`}
                      leading={
                        <GraduationCap
                          size={17}
                          color={colors.warningText}
                          strokeWidth={ICON_STROKE_WIDTH}
                        />
                      }
                      showChevron
                      showDivider={idx < arr.length - 1}
                      onPress={() => router.push(`/(student)/examinations/${ex.id}`)}
                    />
                  ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}

      <BottomSheet
        visible={addOpen}
        title={t("Personal Reminders")}
        onClose={() => setAddOpen(false)}
      >
        <TextInputField
          label="Title"
          required
          value={newTitle}
          onChangeText={setNewTitle}
          placeholder="e.g. Revise Chapter 3 notes"
        />
        <TextInputField
          label="Subject (optional)"
          value={newSubject}
          onChangeText={setNewSubject}
          placeholder="Mathematics"
        />
        <DatePickerField label={t("Due date")} value={newDueDate} onChange={setNewDueDate} />
        {plannerErr ? (
          <AppText variant="micro" color={colors.error}>
            {plannerErr}
          </AppText>
        ) : null}
        <PrimaryButton label={t("Save")} onPress={() => void addPersonalTask()} />
      </BottomSheet>
    </AppScreen>
  );
}
