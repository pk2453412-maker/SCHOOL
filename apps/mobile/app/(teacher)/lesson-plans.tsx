import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useTeacherClasses } from "@/features/teacher/teacher-queries";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  DatePickerField,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface LessonPlanRow {
  id: string;
  chapterTitle?: string;
  topicTitle?: string;
  title?: string;
  plannedDate?: string;
  status: string;
  reviewerComments?: string | null;
  subject?: { name: string } | null;
  academicClass?: { name: string } | null;
}

export default function TeacherLessonPlansScreen() {
  const qc = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const classesQ = useTeacherClasses();
  const query = useQuery({
    queryKey: ["teacher-lesson-plans", epoch],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ lessonPlans?: LessonPlanRow[] }>(MOBILE_ENDPOINTS.teacherLessonPlans, { signal })
        .then((r) => r.lessonPlans ?? []),
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedClassKey, setSelectedClassKey] = useState("");
  const [plannedDate, setPlannedDate] = useState(new Date().toISOString().slice(0, 10));
  const [chapterTitle, setChapterTitle] = useState("");
  const [topicTitle, setTopicTitle] = useState("");
  const [objective, setObjective] = useState("");
  const [teachingMethod, setTeachingMethod] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  const classSubjectOptions = React.useMemo(() => {
    const out: Array<{ value: string; label: string; academicClassId: string; sectionId: string | null; subjectId: string }> = [];
    for (const cls of classesQ.data?.classes ?? []) {
      for (const sub of cls.subjects) {
        out.push({
          value: `${cls.academicClassId}:${cls.sectionId ?? "all"}:${sub.subjectId}`,
          label: `${cls.className}${cls.sectionName ? ` ${cls.sectionName}` : ""} · ${sub.subjectName}`,
          academicClassId: cls.academicClassId,
          sectionId: cls.sectionId,
          subjectId: sub.subjectId,
        });
      }
    }
    return out;
  }, [classesQ.data]);

  const createPlan = useMutation({
    mutationFn: (submitForApproval: boolean) => {
      const opt =
        classSubjectOptions.find((o) => o.value === selectedClassKey) ?? classSubjectOptions[0];
      const sessionId = bootstrap?.academicSession.currentSession?.id;
      if (!opt || !sessionId) throw new Error("Select an assigned class, subject, and session.");
      return mobileApi.post(MOBILE_ENDPOINTS.teacherLessonPlans, {
        subjectId: opt.subjectId,
        academicSessionId: sessionId,
        academicClassId: opt.academicClassId,
        classSectionId: opt.sectionId,
        planType: "DAILY",
        plannedDateIso: `${plannedDate}T09:00:00.000Z`,
        chapterTitle: chapterTitle.trim(),
        topicTitle: topicTitle.trim(),
        objectives: [objective.trim()],
        teachingMethod: teachingMethod.trim(),
        requiresApproval: true,
        status: submitForApproval ? "SUBMITTED" : "DRAFT",
      });
    },
    onSuccess: () => {
      setCreateOpen(false);
      setChapterTitle("");
      setTopicTitle("");
      setObjective("");
      setTeachingMethod("");
      setFormErr(null);
      setToast({ text: t("Lesson plan saved."), tone: "success" });
      void qc.invalidateQueries({ queryKey: ["teacher-lesson-plans"] });
      void qc.invalidateQueries({ queryKey: ["teacher-tasks"] });
    },
    onError: (err) => setFormErr(toConciseErrorMessage(err)),
  });

  const transitionMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "SUBMIT" | "COMPLETE" }) =>
      mobileApi.post(MOBILE_ENDPOINTS.teacherLessonPlanReview(id), { action }),
    onSuccess: () => {
      setToast({ text: t("Lesson plan updated."), tone: "success" });
      void qc.invalidateQueries({ queryKey: ["teacher-lesson-plans"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const plans = query.data ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <ScreenHeader
          title={t("Lesson Plans")}
          showBack
          rightAction={
            classSubjectOptions.length > 0 ? (
              <PrimaryButton
                label={t("New")}
                compact
                onPress={() => {
                  setSelectedClassKey(classSubjectOptions[0]?.value ?? "");
                  setCreateOpen(true);
                }}
                icon={<Plus size={14} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : undefined
          }
        />
      }
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} /> : null}

      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : plans.length === 0 ? (
        <EmptyState title={t("No lesson plans found")} />
      ) : (
        <SurfaceGroup>
          {plans.map((plan, idx, arr) => {
            const titleText = plan.topicTitle
              ? `${plan.chapterTitle ? `${plan.chapterTitle}: ` : ""}${plan.topicTitle}`
              : plan.title ?? t("Lesson Plan");
            return (
              <View key={plan.id}>
                <ListRow
                  title={titleText}
                  subtitle={[
                    plan.academicClass?.name,
                    plan.subject?.name,
                    plan.plannedDate?.slice(0, 10),
                    plan.reviewerComments ? `${t("Principal note")}: ${plan.reviewerComments}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    <StatusIndicator
                      label={plan.status.replace(/_/g, " ")}
                      tone={
                        plan.status === "COMPLETED" || plan.status === "APPROVED"
                          ? "success"
                          : plan.status === "CHANGES_REQUESTED"
                            ? "error"
                            : "info"
                      }
                      showIcon={false}
                    />
                  }
                  showDivider={false}
                />
                {plan.status !== "COMPLETED" ? (
                  <View
                    style={{
                      flexDirection: "row",
                      gap: spacing.sm,
                      paddingHorizontal: spacing.lg,
                      paddingBottom: spacing.md,
                      borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
                      borderBottomColor: colors.divider,
                    }}
                  >
                    {(plan.status === "DRAFT" || plan.status === "CHANGES_REQUESTED") ? (
                      <SecondaryButton
                        label={t("Submit for Review")}
                        compact
                        loading={transitionMutation.isPending}
                        onPress={() => transitionMutation.mutate({ id: plan.id, action: "SUBMIT" })}
                      />
                    ) : null}
                    <SecondaryButton
                      label={t("Mark Completed")}
                      compact
                      loading={transitionMutation.isPending}
                      onPress={() => transitionMutation.mutate({ id: plan.id, action: "COMPLETE" })}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
        </SurfaceGroup>
      )}

      <BottomSheet visible={createOpen} title={t("Create Lesson Plan")} onClose={() => setCreateOpen(false)}>
        <SelectInput
          label={t("Class & Subject")}
          value={selectedClassKey || classSubjectOptions[0]?.value || ""}
          options={classSubjectOptions.map((o) => ({ label: o.label, value: o.value }))}
          onSelect={setSelectedClassKey}
        />
        <DatePickerField label={t("Planned Date")} value={plannedDate} onChange={setPlannedDate} />
        <TextInputField label={t("Chapter")} required value={chapterTitle} onChangeText={setChapterTitle} />
        <TextInputField label={t("Topic")} required value={topicTitle} onChangeText={setTopicTitle} />
        <TextInputField
          label={t("Learning Objective")}
          required
          value={objective}
          onChangeText={setObjective}
          placeholder={t("What students will learn")}
        />
        <TextInputField
          label={t("Teaching Method & Resources")}
          required
          value={teachingMethod}
          onChangeText={setTeachingMethod}
          multiline
          numberOfLines={2}
        />
        {formErr ? (
          <AppText variant="micro" color={colors.error}>
            {formErr}
          </AppText>
        ) : null}
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <SecondaryButton
              label={t("Save Draft")}
              disabled={createPlan.isPending}
              onPress={() => createPlan.mutate(false)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <PrimaryButton
              label={t("Submit")}
              loading={createPlan.isPending}
              disabled={
                !chapterTitle.trim() ||
                !topicTitle.trim() ||
                !objective.trim() ||
                teachingMethod.trim().length < 2 ||
                createPlan.isPending
              }
              onPress={() => createPlan.mutate(true)}
            />
          </View>
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
