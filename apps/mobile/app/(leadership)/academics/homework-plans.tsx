import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  BottomSheet,
  EmptyState,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface LessonPlanRow {
  id: string;
  title?: string;
  subjectName?: string;
  className?: string;
  teacherName?: string;
  status: string;
}

interface HomeworkRow {
  id: string;
  title: string;
  dueAt?: string | null;
  status: string;
  submissionCount?: number;
}

export default function AcademicsHomeworkAndPlansScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [tab, setTab] = useState<"PLANS" | "HOMEWORK">("PLANS");
  const [revisionTarget, setRevisionTarget] = useState<LessonPlanRow | null>(null);
  const [revisionNotes, setRevisionNotes] = useState("");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const plansQ = useQuery({
    queryKey: ["leadership-lesson-plans", schoolId, epoch],
    queryFn: () => mobileApi.get<{ lessonPlans?: LessonPlanRow[] }>("/api/v1/school/lms/lesson-plans"),
    enabled: caps.canViewHomeworkPlans && tab === "PLANS",
  });

  const hwQ = useQuery({
    queryKey: ["leadership-homework-monitor", schoolId, epoch],
    queryFn: () => mobileApi.get<HomeworkRow[] | { items?: HomeworkRow[] }>("/api/v1/school/lms/homework"),
    enabled: caps.canViewHomeworkPlans && tab === "HOMEWORK",
  });

  const reviewM = useMutation({
    mutationFn: ({ id, action, comments }: { id: string; action: "APPROVE" | "REQUEST_CHANGES"; comments?: string }) =>
      mobileApi.post(`/api/v1/school/lms/lesson-plans/${id}/review`, {
        action,
        ...(comments?.trim() ? { comments: comments.trim() } : {}),
      }),
    onSuccess: () => {
      setRevisionTarget(null);
      setRevisionNotes("");
      setNotice({ text: "Lesson plan updated.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["leadership-lesson-plans"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-dashboard"] });
    },
    onError: (err) => {
      setNotice({ text: t(toConciseErrorMessage(err, "Review action failed.")), tone: "error" });
    },
  });

  if (!caps.canViewHomeworkPlans) {
    return (
      <AppScreen header={<AppHeader title={t("Lesson Plans")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const plans = plansQ.data?.lessonPlans ?? [];
  const homeworkList = Array.isArray(hwQ.data) ? hwQ.data : hwQ.data?.items ?? [];

  return (
    <AppScreen
      refreshing={tab === "PLANS" ? plansQ.isRefetching : hwQ.isRefetching}
      onRefresh={() => (tab === "PLANS" ? void plansQ.refetch() : void hwQ.refetch())}
      header={<AppHeader title={t("Lesson Plans")} showBack />}
    >
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "PLANS", label: t("Lesson Plans") },
          { value: "HOMEWORK", label: t("Homework") },
        ]}
      />

      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {tab === "PLANS" ? (
        plansQ.isLoading ? (
          <ListSkeleton rows={5} rowHeight={62} />
        ) : plansQ.isError ? (
          <ApiQueryErrorState
            error={plansQ.error}
            onRetry={() => void plansQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : plans.length === 0 ? (
          <EmptyState title="No lesson plans submitted" />
        ) : (
          <SurfaceGroup>
            {plans.map((p, idx) => {
              const needsReview = p.status === "SUBMITTED" || p.status === "IN_REVIEW";
              return (
                <ListRow
                  key={p.id}
                  title={p.title ?? "Lesson Plan"}
                  subtitle={[p.className, p.subjectName, p.teacherName].filter(Boolean).join(" • ")}
                  trailing={
                    needsReview && caps.canReviewLessonPlans ? (
                      <View style={{ flexDirection: "row", gap: spacing.xs }}>
                        <AppButton
                          label="Revise"
                          compact
                          variant="outline"
                          disabled={reviewM.isPending}
                          onPress={() => {
                            setRevisionNotes("");
                            setRevisionTarget(p);
                          }}
                        />
                        <AppButton
                          label={t("Approve")}
                          compact
                          disabled={reviewM.isPending}
                          onPress={() => reviewM.mutate({ id: p.id, action: "APPROVE" })}
                        />
                      </View>
                    ) : (
                      <StatusIndicator
                        label={p.status}
                        tone={p.status === "APPROVED" ? "success" : "neutral"}
                      />
                    )
                  }
                  showDivider={idx < plans.length - 1}
                />
              );
            })}
          </SurfaceGroup>
        )
      ) : hwQ.isLoading ? (
        <ListSkeleton rows={5} rowHeight={60} />
      ) : hwQ.isError ? (
        <ApiQueryErrorState
          error={hwQ.error}
          onRetry={() => void hwQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : homeworkList.length === 0 ? (
        <EmptyState title="No homework assignments found" />
      ) : (
        <SurfaceGroup>
          {homeworkList.map((h, idx) => (
            <ListRow
              key={h.id}
              title={h.title}
              subtitle={h.dueAt ? `Due ${h.dueAt.slice(0, 10)}` : h.status}
              trailing={<StatusIndicator label={h.status} tone={h.status === "PUBLISHED" ? "success" : "neutral"} />}
              showDivider={idx < homeworkList.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet
        visible={Boolean(revisionTarget)}
        title="Request Lesson Plan Revision"
        onClose={() => setRevisionTarget(null)}
      >
        <View style={{ gap: spacing.md }}>
          <TextInputField
            label="Revision Feedback *"
            value={revisionNotes}
            onChangeText={setRevisionNotes}
            placeholder="Explain adjustments needed..."
            multiline
          />
          <AppButton
            label="Send Revision Request"
            loading={reviewM.isPending}
            disabled={reviewM.isPending || revisionNotes.trim().length < 3}
            onPress={() => {
              if (revisionTarget) {
                reviewM.mutate({
                  id: revisionTarget.id,
                  action: "REQUEST_CHANGES",
                  comments: revisionNotes,
                });
              }
            }}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
