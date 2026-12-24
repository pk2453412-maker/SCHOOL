import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Check, MessageSquare, X } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  StatusIndicator,
  Toast,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalHeader,
  PrincipalKpiStrip,
  PrincipalPillTabs,
  PrincipalScreen,
  PrincipalSectionCard,
  PrincipalSectionHeader,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function PrincipalLmsHubScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"OVERVIEW" | "COURSES" | "PLANS_HW" | "DISCUSSIONS">("OVERVIEW");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const overviewQ = useQuery({
    queryKey: ["principal-lms-overview", schoolId, epoch],
    enabled: Boolean(schoolId) && (caps.canViewAcademics || caps.canViewHomeworkPlans) && tab === "OVERVIEW",
    queryFn: ({ signal }) => mobileApi.get<Record<string, unknown>>("/api/v1/school/lms/overview", { signal }),
  });

  const coursesQ = useQuery({
    queryKey: ["principal-lms-courses", schoolId, epoch],
    enabled: Boolean(schoolId) && (caps.canViewAcademics || caps.canViewHomeworkPlans) && tab === "COURSES",
    queryFn: ({ signal }) =>
      mobileApi.get<{ courses?: Array<{ id: string; title: string; subjectName?: string; status?: string }> }>(
        "/api/v1/school/lms/courses",
        { signal },
      ),
  });

  const materialsQ = useQuery({
    queryKey: ["principal-lms-materials", schoolId, epoch],
    enabled: Boolean(schoolId) && (caps.canViewAcademics || caps.canViewHomeworkPlans) && tab === "COURSES",
    queryFn: ({ signal }) =>
      mobileApi.get<{ materials?: Array<{ id: string; title: string; subjectName?: string; status?: string }> }>(
        "/api/v1/school/lms/materials",
        { signal },
      ),
  });

  const plansQ = useQuery({
    queryKey: ["principal-lms-lesson-plans", schoolId, epoch],
    enabled: Boolean(schoolId) && (caps.canViewAcademics || caps.canViewHomeworkPlans) && tab === "PLANS_HW",
    queryFn: ({ signal }) =>
      mobileApi.get<{ lessonPlans?: Array<{ id: string; title: string; subjectName?: string; status: string }> }>(
        "/api/v1/school/lms/lesson-plans",
        { signal },
      ),
  });

  const hwQ = useQuery({
    queryKey: ["principal-lms-homework", schoolId, epoch],
    enabled: Boolean(schoolId) && (caps.canViewAcademics || caps.canViewHomeworkPlans) && tab === "PLANS_HW",
    queryFn: ({ signal }) =>
      mobileApi.get<{ homework?: Array<{ id: string; title: string; dueDate?: string; status?: string }> }>(
        "/api/v1/school/lms/homework",
        { signal },
      ),
  });

  const discQ = useQuery({
    queryKey: ["principal-lms-discussions", schoolId, epoch],
    enabled: Boolean(schoolId) && (caps.canViewAcademics || caps.canViewHomeworkPlans) && tab === "DISCUSSIONS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ discussions?: Array<{ id: string; title: string; authorName?: string; status?: string }> }>(
        "/api/v1/school/lms/discussions",
        { signal },
      ),
  });

  const publishCourseM = useMutation({
    mutationFn: (courseId: string) => mobileApi.post(`/api/v1/school/lms/courses/${courseId}/publish`, {}),
    onSuccess: () => {
      setToast({ text: "Course published.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-lms-courses"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const reviewPlanM = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "APPROVED" | "REVISION_REQUESTED" }) =>
      mobileApi.post(`/api/v1/school/lms/lesson-plans/${id}/review`, { decision }),
    onSuccess: () => {
      setToast({ text: "Lesson plan review saved.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-lms-lesson-plans"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const moderateDiscM = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "LOCK" | "HIDE" }) =>
      mobileApi.post(`/api/v1/school/lms/discussions/${id}/moderate`, { action }),
    onSuccess: () => {
      setToast({ text: "Discussion moderated.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-lms-discussions"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  if (!caps.canViewAcademics && !caps.canViewHomeworkPlans) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("LMS & Homework")} showBack />}>
        <PermissionDeniedState />
      </PrincipalScreen>
    );
  }

  const numericMetrics = Object.entries(overviewQ.data ?? {}).filter(
    ([, v]) => typeof v === "number" || typeof v === "string",
  );

  return (
    <PrincipalScreen
      refreshing={overviewQ.isRefetching || coursesQ.isRefetching || plansQ.isRefetching}
      onRefresh={() => {
        if (tab === "OVERVIEW") void overviewQ.refetch();
        if (tab === "COURSES") {
          void coursesQ.refetch();
          void materialsQ.refetch();
        }
        if (tab === "PLANS_HW") {
          void plansQ.refetch();
          void hwQ.refetch();
        }
        if (tab === "DISCUSSIONS") void discQ.refetch();
      }}
      header={<PrincipalHeader title={t("LMS & Homework")} subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <PrincipalPillTabs
        selected={tab}
        onSelect={setTab}
        tabs={[
          { key: "OVERVIEW", label: "Overview" },
          { key: "COURSES", label: "Courses" },
          { key: "PLANS_HW", label: "Plans & HW" },
          { key: "DISCUSSIONS", label: "Forums" },
        ]}
      />

      {tab === "OVERVIEW" ? (
        overviewQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : overviewQ.isError ? (
          <ApiQueryErrorState
            error={overviewQ.error}
            onRetry={() => void overviewQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            <PrincipalKpiStrip
              items={numericMetrics.map(([k, v]) => ({
                label: k.replace(/([A-Z])/g, " $1").trim(),
                value: String(v),
                tone: "accent",
              }))}
            />
            <AppButton
              label="Open Syllabus Progress"
              variant="secondary"
              onPress={() => router.push("/(principal)/syllabus" as never)}
            />
            <AppButton
              label="Open Homework & Plans Review"
              variant="outline"
              onPress={() => router.push("/(leadership)/academics/homework-plans" as never)}
            />
          </View>
        )
      ) : null}

      {tab === "COURSES" ? (
        <View style={{ gap: spacing.lg }}>
          <PrincipalSectionHeader title="Digital Courses" />
          {coursesQ.isLoading ? (
            <ListSkeleton rows={4} />
          ) : (coursesQ.data?.courses ?? []).length === 0 ? (
            <EmptyState title="No digital courses created yet" />
          ) : (
            <PrincipalSectionCard>
              {(coursesQ.data?.courses ?? []).map((c, idx, arr) => (
                <ListRow
                  key={c.id}
                  title={c.title}
                  subtitle={c.subjectName}
                  leading={<BookOpen size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    c.status === "DRAFT" && caps.permissions.has("school.lms.courses.publish") ? (
                      <AppButton label={t("Publish")} compact onPress={() => publishCourseM.mutate(c.id)} />
                    ) : (
                      <StatusIndicator label={c.status ?? "ACTIVE"} tone="success" showIcon={false} />
                    )
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}

          <PrincipalSectionHeader title="Learning Materials" />
          {(materialsQ.data?.materials ?? []).length === 0 ? (
            <EmptyState title="No learning materials uploaded" />
          ) : (
            <PrincipalSectionCard>
              {(materialsQ.data?.materials ?? []).slice(0, 20).map((m, idx, arr) => (
                <ListRow
                  key={m.id}
                  title={m.title}
                  subtitle={m.subjectName}
                  trailing={<StatusIndicator label={m.status ?? "PUBLISHED"} tone="info" showIcon={false} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}
        </View>
      ) : null}

      {tab === "PLANS_HW" ? (
        <View style={{ gap: spacing.lg }}>
          <PrincipalSectionHeader title="Lesson Plans Review" />
          {(plansQ.data?.lessonPlans ?? []).length === 0 ? (
            <EmptyState title="No lesson plans submitted" />
          ) : (
            <PrincipalSectionCard>
              {(plansQ.data?.lessonPlans ?? []).slice(0, 20).map((lp, idx, arr) => (
                <ListRow
                  key={lp.id}
                  title={lp.title}
                  subtitle={`${lp.subjectName ?? "Subject"} • ${lp.status}`}
                  trailing={
                    lp.status === "SUBMITTED" && caps.canReviewLessonPlans ? (
                      <View style={{ flexDirection: "row", gap: spacing.xs }}>
                        <AppButton
                          label="Approve"
                          variant="secondary"
                          compact
                          onPress={() => reviewPlanM.mutate({ id: lp.id, decision: "APPROVED" })}
                          icon={<Check size={13} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                        />
                        <AppButton
                          label="Revise"
                          variant="outline"
                          compact
                          onPress={() => reviewPlanM.mutate({ id: lp.id, decision: "REVISION_REQUESTED" })}
                          icon={<X size={13} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
                        />
                      </View>
                    ) : (
                      <StatusIndicator
                        label={lp.status}
                        tone={lp.status === "APPROVED" ? "success" : "neutral"}
                        showIcon={false}
                      />
                    )
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}

          <PrincipalSectionHeader title="Homework & Assignments" />
          {(hwQ.data?.homework ?? []).length === 0 ? (
            <EmptyState title="No homework entries" />
          ) : (
            <PrincipalSectionCard>
              {(hwQ.data?.homework ?? []).slice(0, 20).map((hw, idx, arr) => (
                <ListRow
                  key={hw.id}
                  title={hw.title}
                  subtitle={hw.dueDate ? `Due ${String(hw.dueDate).slice(0, 10)}` : undefined}
                  trailing={<StatusIndicator label={hw.status ?? "PUBLISHED"} tone="info" showIcon={false} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}
        </View>
      ) : null}

      {tab === "DISCUSSIONS" ? (
        discQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : (discQ.data?.discussions ?? []).length === 0 ? (
          <EmptyState title="No classroom discussion threads" />
        ) : (
          <PrincipalSectionCard>
            {(discQ.data?.discussions ?? []).map((d, idx, arr) => (
              <ListRow
                key={d.id}
                title={d.title}
                subtitle={[d.authorName, d.status].filter(Boolean).join(" • ")}
                leading={<MessageSquare size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  caps.permissions.has("school.lms.discussions.moderate") ? (
                    <AppButton
                      label="Lock"
                      variant="outline"
                      compact
                      onPress={() => moderateDiscM.mutate({ id: d.id, action: "LOCK" })}
                    />
                  ) : undefined
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </PrincipalSectionCard>
        )
      ) : null}
    </PrincipalScreen>
  );
}
