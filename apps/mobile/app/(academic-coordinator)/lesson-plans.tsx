import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, FileCheck, MessageSquare } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { hasCoordPermission, invalidateCoordinator } from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface LessonPlanActivity {
  id: string;
  title: string;
  durationMins?: number | null;
}

interface LessonPlanRow {
  id: string;
  title: string;
  planGranularity?: string;
  plannedDate?: string | null;
  objectives?: string | null;
  teachingMethod?: string | null;
  assessmentNotes?: string | null;
  reviewerComments?: string | null;
  status: string;
  subject?: { id: string; name: string; code?: string | null } | null;
  academicClass?: { id: string; name: string } | null;
  activities?: LessonPlanActivity[];
}

type PlanFilter = "ALL" | "PENDING" | "APPROVED" | "REVISED";

function normalizePlanBucket(status: string): Exclude<PlanFilter, "ALL"> {
  const s = status.toUpperCase();
  if (s === "APPROVED" || s === "PUBLISHED") return "APPROVED";
  if (s.includes("REVISION") || s.includes("CHANGE") || s === "REJECTED") return "REVISED";
  return "PENDING";
}

function statusTone(status: string): "success" | "warning" | "error" | "accent" {
  const bucket = normalizePlanBucket(status);
  if (bucket === "APPROVED") return "success";
  if (bucket === "REVISED") return "error";
  return "warning";
}

export default function AcademicCoordinatorLessonPlansScreen() {
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useCoordinatorLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const sessionId = bootstrap?.academicSession.currentSession?.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const canView =
    caps.canViewHomeworkPlans ||
    hasCoordPermission(
      bootstrap,
      "school.lms.view",
      "school.lms.lesson_plans.approve",
      "school.lms.lesson_plans.manage",
      "homework.view",
      "homework.review",
    );
  const canApprove =
    caps.canReviewLessonPlans || hasCoordPermission(bootstrap, "school.lms.lesson_plans.approve");

  const [filter, setFilter] = useState<PlanFilter>("PENDING");
  const [search, setSearch] = useState("");
  const [selectedPlan, setSelectedPlan] = useState<LessonPlanRow | null>(null);
  const [comments, setComments] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<"APPROVE" | "REQUEST_CHANGES" | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const queryPath = useMemo(
    () =>
      buildQueryPath("/api/v1/school/lms/lesson-plans", {
        academicSessionId: sessionId || undefined,
      }),
    [sessionId],
  );

  const plansQ = useQuery({
    queryKey: ["coord-lesson-plans", schoolId, sessionId ?? "ALL", epoch],
    enabled: canView && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ lessonPlans?: LessonPlanRow[] }>(queryPath, { signal }),
  });

  const allPlans = useMemo(() => plansQ.data?.lessonPlans ?? [], [plansQ.data?.lessonPlans]);

  const filteredPlans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allPlans.filter((plan) => {
      if (filter !== "ALL" && normalizePlanBucket(plan.status) !== filter) return false;
      if (!q) return true;
      return (
        plan.title.toLowerCase().includes(q) ||
        (plan.subject?.name ?? "").toLowerCase().includes(q) ||
        (plan.subject?.code ?? "").toLowerCase().includes(q) ||
        (plan.academicClass?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [allPlans, filter, search]);

  const reviewMut = useMutation({
    mutationFn: (vars: {
      id: string;
      action: "APPROVE" | "REQUEST_CHANGES";
      comments?: string;
    }) =>
      mobileApi.post<{ lessonPlan: LessonPlanRow }>(
        `/api/v1/school/lms/lesson-plans/${encodeURIComponent(vars.id)}/review`,
        {
          action: vars.action,
          comments: vars.comments,
          requiresApproval: true,
        },
      ),
    onSuccess: (_res, vars) => {
      invalidateCoordinator(queryClient);
      setConfirmAction(null);
      setSelectedPlan(null);
      setComments("");
      setCommentError(null);
      setNotice({
        text:
          vars.action === "APPROVE"
            ? "Lesson plan approved."
            : "Revision requested from teacher.",
        tone: "success",
      });
    },
    onError: (err) => {
      setConfirmAction(null);
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  if (!canView) {
    return (
      <AppScreen header={<AppHeader title={t("Lesson Plan Review")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const openDetail = (plan: LessonPlanRow) => {
    setSelectedPlan(plan);
    setComments(plan.reviewerComments ?? "");
    setCommentError(null);
  };

  const requestConfirm = (action: "APPROVE" | "REQUEST_CHANGES") => {
    if (action === "REQUEST_CHANGES" && !comments.trim()) {
      setCommentError("Please enter revision remarks for the teacher.");
      return;
    }
    setCommentError(null);
    setConfirmAction(action);
  };

  return (
    <AppScreen
      refreshing={plansQ.isRefetching}
      onRefresh={() => void plansQ.refetch()}
      header={<AppHeader title={t("Lesson Plan Review")} showBack />}
    >
      <LeadershipContextBar />

      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search lesson plans by title, class, subject"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          {(
            [
              { key: "ALL", label: t("All") },
              { key: "PENDING", label: t("Pending") },
              { key: "APPROVED", label: t("Approved") },
              { key: "REVISED", label: t("Revised") },
            ] as const
          ).map((chip) => (
            <FilterChip
              key={chip.key}
              label={chip.label}
              selected={filter === chip.key}
              onPress={() => setFilter(chip.key)}
            />
          ))}
        </View>
      </ScrollView>

      {plansQ.isLoading && !plansQ.data ? (
        <ListSkeleton rows={5} />
      ) : plansQ.isError ? (
        <ApiQueryErrorState error={plansQ.error} onRetry={() => void plansQ.refetch()} />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader
            title={`${t("Lesson Plans")} (${filteredPlans.length})`}
          />
          {filteredPlans.length === 0 ? (
            <EmptyState
              title="No lesson plans in this view"
              description="Try switching status filter or search query"
            />
          ) : (
            <SurfaceGroup>
              {filteredPlans.map((plan, idx, arr) => {
                const subLine = [
                  plan.academicClass?.name,
                  plan.subject?.name,
                  plan.plannedDate ? plan.plannedDate.slice(0, 10) : null,
                ]
                  .filter(Boolean)
                  .join(" • ");
                return (
                  <ListRow
                    key={plan.id}
                    title={plan.title}
                    subtitle={subLine || plan.planGranularity || "Lesson Plan"}
                    leading={
                      normalizePlanBucket(plan.status) === "APPROVED" ? (
                        <CheckCircle2 size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                      ) : (
                        <Clock size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />
                      )
                    }
                    trailing={
                      <StatusIndicator
                        label={plan.status.replace(/_/g, " ")}
                        tone={statusTone(plan.status)}
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => openDetail(plan)}
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>
      )}

      <BottomSheet
        visible={Boolean(selectedPlan) && !confirmAction}
        title={selectedPlan?.title ?? t("Lesson Plan Review")}
        onClose={() => setSelectedPlan(null)}
      >
        {selectedPlan ? (
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, alignItems: "center" }}>
              <StatusIndicator
                label={selectedPlan.status.replace(/_/g, " ")}
                tone={statusTone(selectedPlan.status)}
              />
              {selectedPlan.planGranularity ? (
                <StatusIndicator label={selectedPlan.planGranularity} tone="accent" showIcon={false} />
              ) : null}
              {selectedPlan.plannedDate ? (
                <AppText variant="micro" tone="secondary">
                  {selectedPlan.plannedDate.slice(0, 10)}
                </AppText>
              ) : null}
            </View>

            <SurfaceGroup>
              <ListRow
                title="Class & Subject"
                subtitle={`${selectedPlan.academicClass?.name ?? "All Classes"} • ${selectedPlan.subject?.name ?? "Subject"}${selectedPlan.subject?.code ? ` (${selectedPlan.subject.code})` : ""}`}
                leading={<FileCheck size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              />
              {selectedPlan.objectives ? (
                <ListRow title="Learning Objectives" subtitle={selectedPlan.objectives} />
              ) : null}
              {selectedPlan.teachingMethod ? (
                <ListRow title="Teaching Method" subtitle={selectedPlan.teachingMethod} />
              ) : null}
              {selectedPlan.assessmentNotes ? (
                <ListRow title="Assessment Notes" subtitle={selectedPlan.assessmentNotes} />
              ) : null}
              <ListRow
                title="Activities"
                subtitle={
                  (selectedPlan.activities ?? []).length > 0
                    ? (selectedPlan.activities ?? [])
                        .map((a) => `${a.title}${a.durationMins ? ` (${a.durationMins}m)` : ""}`)
                        .join(", ")
                    : "No planned sub-activities attached"
                }
                showDivider={false}
              />
            </SurfaceGroup>

            {canApprove ? (
              <View style={{ gap: spacing.sm }}>
                <TextInputField
                  label="Reviewer Feedback"
                  placeholder="Optional on approve; required for revision request"
                  value={comments}
                  onChangeText={(txt) => {
                    setComments(txt);
                    if (commentError) setCommentError(null);
                  }}
                  error={commentError ?? undefined}
                  multiline
                />
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={t("Request Revision")}
                      variant="outline"
                      icon={<MessageSquare size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      onPress={() => requestConfirm("REQUEST_CHANGES")}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={t("Approve")}
                      variant="primary"
                      disabled={normalizePlanBucket(selectedPlan.status) === "APPROVED"}
                      onPress={() => requestConfirm("APPROVE")}
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmAction && selectedPlan)}
        title={
          confirmAction === "APPROVE" ? "Approve Lesson Plan" : "Request Lesson Plan Revision"
        }
        message={
          confirmAction === "APPROVE"
            ? `Approve "${selectedPlan?.title ?? ""}" for classroom delivery?`
            : `Return "${selectedPlan?.title ?? ""}" to the teacher with your revision notes?`
        }
        confirmLabel={confirmAction === "APPROVE" ? t("Approve") : t("Request Revision")}
        destructive={confirmAction === "REQUEST_CHANGES"}
        busy={reviewMut.isPending}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!selectedPlan || !confirmAction) return;
          reviewMut.mutate({
            id: selectedPlan.id,
            action: confirmAction,
            comments: comments.trim() || undefined,
          });
        }}
      />
    </AppScreen>
  );
}
