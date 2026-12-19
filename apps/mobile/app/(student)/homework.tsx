import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { CheckCircle2, ClipboardList, GraduationCap, Plus, Trash2 } from "lucide-react-native";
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
import type { PersonalPlannerTask, StudentHomeworkItem } from "@/features/student/student-types";
import { useAuthStore } from "@/stores/auth.store";

type TaskMode = "SCHOOL" | "PLANNER";
type HomeworkFilter = "ALL" | "DUE_TODAY" | "UPCOMING" | "OVERDUE" | "SUBMITTED" | "REVIEWED" | "RETURNED";

function classifyHomework(item: StudentHomeworkItem, todayIso: string): HomeworkFilter {
  const sub = item.submissions[0];
  const st = sub?.status ?? "NOT_STARTED";
  if (st === "RETURNED_FOR_CORRECTION") return "RETURNED";
  if (st === "GRADED" || st === "REVIEWED") return "REVIEWED";
  if (st === "SUBMITTED" || st === "SUBMITTED_LATE" || st === "RESUBMITTED" || st === "UNDER_REVIEW") {
    return "SUBMITTED";
  }
  const dueIso = item.dueAt ? item.dueAt.slice(0, 10) : null;
  if (dueIso && dueIso === todayIso) return "DUE_TODAY";
  if (dueIso && dueIso < todayIso) return "OVERDUE";
  return "UPCOMING";
}

function statusPillForFilter(bucket: HomeworkFilter, t: (k: string) => string) {
  switch (bucket) {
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
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id ?? "";
  const userId = bootstrap?.user.id ?? "";

  const [mode, setMode] = useState<TaskMode>("SCHOOL");
  const [statusFilter, setStatusFilter] = useState<HomeworkFilter>("ALL");
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");

  const homework = useStudentHomework();
  const exams = useStudentExaminations();

  const todayIso = new Date().toISOString().slice(0, 10);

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

  const filteredHomework = useMemo(() => {
    return (homework.data ?? []).filter((hw) => {
      if (subjectFilter !== "ALL" && hw.subject.id !== subjectFilter) return false;
      if (statusFilter === "ALL") return true;
      return classifyHomework(hw, todayIso) === statusFilter;
    });
  }, [homework.data, subjectFilter, statusFilter, todayIso]);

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
        void exams.refetch();
      }}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          title={t("Tasks")}
          subtitle={t("Homework")}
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
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          <FilterChip label={t("School Assignments")} selected={mode === "SCHOOL"} onPress={() => setMode("SCHOOL")} />
          <FilterChip label={t("Personal Planner")} selected={mode === "PLANNER"} onPress={() => setMode("PLANNER")} />
        </View>
        {mode === "PLANNER" ? (
          <BaseButton
            label={t("Add")}
            variant="outline"
            compact
            icon={<Plus size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            onPress={() => setAddOpen(true)}
          />
        ) : null}
      </View>

      {mode === "SCHOOL" ? (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {(
              [
                ["ALL", t("All")],
                ["DUE_TODAY", t("Due today")],
                ["UPCOMING", t("Upcoming")],
                ["OVERDUE", t("Overdue")],
                ["SUBMITTED", t("Submitted")],
                ["REVIEWED", t("Reviewed")],
                ["RETURNED", t("Returned for correction")],
              ] as Array<[HomeworkFilter, string]>
            ).map(([key, label]) => (
              <FilterChip
                key={key}
                label={label}
                selected={statusFilter === key}
                onPress={() => setStatusFilter(key)}
              />
            ))}
          </View>

          {subjectOptions.length > 1 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              <FilterChip
                label={`${t("Subjects")}: ${t("All")}`}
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
          ) : null}

          {homework.isLoading ? (
            <ListSkeleton rows={6} rowHeight={62} />
          ) : homework.error ? (
            <ErrorState message={toConciseErrorMessage(homework.error)} onRetry={() => void homework.refetch()} />
          ) : filteredHomework.length > 0 ? (
            <SurfaceGroup>
              {filteredHomework.map((hw, idx, arr) => {
                const bucket = classifyHomework(hw, todayIso);
                const pill = statusPillForFilter(bucket, t);
                const sub = hw.submissions[0];
                const scoreText =
                  sub?.grade?.obtainedMarks !== null && sub?.grade?.obtainedMarks !== undefined
                    ? ` · ${sub.grade.obtainedMarks}/${sub.grade.maxMarksSnapshot ?? hw.maxMarks ?? ""}`
                    : "";

                return (
                  <ListRow
                    key={hw.id}
                    title={hw.title}
                    subtitle={`${hw.subject.name}${hw.dueAt ? ` · ${t("Due date")}: ${hw.dueAt.slice(0, 10)}` : ""}${scoreText}`}
                    leading={<ClipboardList size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={<StatusIndicator label={pill.label} tone={pill.tone} />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push(`/(student)/homework/${hw.id}`)}
                  />
                );
              })}
            </SurfaceGroup>
          ) : (
            <EmptyState
              title={t("No pending homework")}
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
                        <Trash2 size={16} color={colors.textMuted} strokeWidth={ICON_STROKE_WIDTH} />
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
                actionLabel={t("New Request")}
                onAction={() => setAddOpen(true)}
              />
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("School Assignments")} />
            {(homework.data ?? []).filter((h) => ["DUE_TODAY", "UPCOMING", "OVERDUE"].includes(classifyHomework(h, todayIso))).length > 0 ? (
              <SurfaceGroup>
                {(homework.data ?? [])
                  .filter((h) => ["DUE_TODAY", "UPCOMING", "OVERDUE"].includes(classifyHomework(h, todayIso)))
                  .slice(0, 6)
                  .map((hw, idx, arr) => (
                    <ListRow
                      key={hw.id}
                      title={hw.title}
                      subtitle={`${hw.subject.name}${hw.dueAt ? ` · ${hw.dueAt.slice(0, 10)}` : ""}`}
                      leading={<ClipboardList size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      showChevron
                      showDivider={idx < arr.length - 1}
                      onPress={() => router.push(`/(student)/homework/${hw.id}`)}
                    />
                  ))}
              </SurfaceGroup>
            ) : null}
          </View>

          {(exams.data?.examinations ?? []).filter((e) => e.bucket !== "COMPLETED").length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Upcoming Examinations")} />
              <SurfaceGroup>
                {exams.data!.examinations
                  .filter((e) => e.bucket !== "COMPLETED")
                  .map((ex, idx, arr) => (
                    <ListRow
                      key={ex.id}
                      title={ex.name}
                      subtitle={`${ex.startDate} – ${ex.endDate}`}
                      leading={<GraduationCap size={17} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />}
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

      <BottomSheet visible={addOpen} title={t("Personal Reminders")} onClose={() => setAddOpen(false)}>
        <TextInputField label="Title" required value={newTitle} onChangeText={setNewTitle} placeholder="e.g. Revise Chapter 3 notes" />
        <TextInputField label="Subject (optional)" value={newSubject} onChangeText={setNewSubject} placeholder="Mathematics" />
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
