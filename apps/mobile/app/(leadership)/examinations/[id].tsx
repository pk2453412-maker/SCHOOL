import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { FileText } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  ConfirmationDialog,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface ExamDetailResponse {
  id: string;
  name: string;
  code?: string;
  status: string;
  startDate?: string | null;
  endDate?: string | null;
  examSubjects?: Array<{
    id: string;
    subject: { name: string; code: string };
    academicClass: { name: string };
    maxMarks?: number;
  }>;
  resultVersions?: Array<{
    id: string;
    versionNumber: number;
    status: string;
  }>;
  marksSubmissions?: Array<{
    id: string;
    status: string;
    subject: { name: string };
    academicClass: { name: string };
    classSection: { name: string } | null;
    component: { name: string };
  }>;
}

type ExamAction =
  | { kind: "APPROVE" | "PUBLISH"; versionId: string }
  | { kind: "APPROVE_MARKS" | "LOCK_MARKS"; submissionId: string }
  | { kind: "CALCULATE" };

const ACTION_TEXT = {
  APPROVE: { label: "Approve Results", message: "Record your approval on this result version?", success: "Results approved." },
  PUBLISH: { label: "Publish Results", message: "Publish verified examination results to students and parents?", success: "Examination results published." },
  APPROVE_MARKS: { label: "Approve marks", message: "Approve this marks submission for result calculation?", success: "Marks approved." },
  LOCK_MARKS: { label: "Lock marks", message: "Lock this marks submission?", success: "Marks locked." },
  CALCULATE: { label: "Calculate results", message: "Calculate a result version from the approved marks?", success: "Results calculated." },
};

interface ReportCardRow {
  id: string;
  studentName?: string;
  admissionNumber?: string;
  percentage?: number | null;
  overallGrade?: string | null;
  status?: string;
}

export default function LeadershipExaminationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const authorization = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();
  const permissions = new Set(authorization?.capabilities.permissions);
  const roleKeys = authorization?.workspaces.roleKeys ?? [];
  const canApprove = permissions.has("results.approve") || permissions.has("school.exams.results.approve");
  const canPublish = permissions.has("results.publish") || permissions.has("school.exams.results.publish");
  const canApproveMarks = permissions.has("marks.approve") || permissions.has("school.exams.marks.approve");
  const canCalculate = permissions.has("school.exams.results.calculate");

  const [confirmation, setConfirmation] = useState<ExamAction | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const detailQ = useQuery({
    queryKey: ["leadership-exam-detail", schoolId, id, epoch, canApproveMarks || canCalculate],
    queryFn: ({ signal }) => mobileApi.get<{ examination: ExamDetailResponse }>(
      buildQueryPath(`/api/v1/school/examinations/${id}`, { marksReview: canApproveMarks || canCalculate ? "1" : undefined }),
      { signal },
    ).then(({ examination }) => examination),
    enabled: caps.canViewExams && Boolean(id),
  });

  const reportCardsQ = useQuery({
    queryKey: ["leadership-exam-report-cards", schoolId, id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ reportCards?: ReportCardRow[] }>(
        buildQueryPath("/api/v1/school/examinations/report-cards", { examinationId: id }), { signal },
      ),
    enabled: caps.canViewExams && Boolean(id),
  });

  const latestResult = detailQ.data?.resultVersions?.[0];

  const actionM = useMutation({
    mutationFn: async (action: ExamAction) => {
      if (action.kind === "CALCULATE") {
        return mobileApi.post(`/api/v1/school/examinations/${id}/results/calculate`, {});
      }
      if ("submissionId" in action) {
        return mobileApi.post(`/api/v1/school/examinations/${id}/marks/submit`, {
          submissionId: action.submissionId,
          targetStatus: action.kind === "APPROVE_MARKS" ? "APPROVED" : "LOCKED",
        });
      }
      if (action.kind === "APPROVE") {
        const stepRole = roleKeys.includes("EXAMINATION_CONTROLLER") ? "EXAM_CONTROLLER"
          : roleKeys.includes("ACADEMIC_COORDINATOR") ? "ACADEMIC_COORDINATOR" : "PRINCIPAL";
        return mobileApi.post(`/api/v1/school/examinations/${id}/results/approve`, {
          resultVersionId: action.versionId,
          stepRole,
          decision: "APPROVED",
        });
      }
      return mobileApi.post(`/api/v1/school/examinations/${id}/results/publish`, {
        resultVersionId: action.versionId,
      });
    },
    onSuccess: async (_r, { kind }) => {
      setConfirmation(null);
      setNotice({
        text: t(ACTION_TEXT[kind].success),
        tone: "success",
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["leadership-exam-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["leadership-examinations"] }),
        queryClient.invalidateQueries({ queryKey: ["leadership-exam-report-cards"] }),
      ]);
    },
    onError: (err) => {
      setConfirmation(null);
      setNotice({ text: t(toConciseErrorMessage(err, "Result operation failed.")), tone: "error" });
    },
  });

  if (!caps.canViewExams) {
    return (
      <AppScreen header={<AppHeader title={t("Examinations")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const ex = detailQ.data;
  const marksSubmissions = ex?.marksSubmissions ?? [];
  const reportCards = reportCardsQ.data?.reportCards ?? [];

  return (
    <AppScreen
      refreshing={detailQ.isRefetching}
      onRefresh={() => {
        void detailQ.refetch();
        void reportCardsQ.refetch();
      }}
      header={<AppHeader title={ex?.name ?? t("Examinations")} subtitle={ex?.code} showBack />}
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {detailQ.isLoading ? (
        <ListSkeleton rows={5} rowHeight={60} />
      ) : detailQ.isError ? (
        <ApiQueryErrorState
          error={detailQ.error}
          onRetry={() => void detailQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : !ex ? (
        <EmptyState title="Examination not found" />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <AppText variant="bodyMedium" tone="secondary" tabular>
              {ex.startDate ? `${ex.startDate.slice(0, 10)} – ${ex.endDate?.slice(0, 10) ?? ""}` : "Dates TBD"}
            </AppText>
            <StatusIndicator label={ex.status} tone="accent" />
          </View>

          {canCalculate && !latestResult && marksSubmissions.length > 0 &&
            marksSubmissions.every(({ status }) => status === "APPROVED" || status === "LOCKED") ? (
            <AppButton label={t("Calculate results")} disabled={actionM.isPending}
              onPress={() => setConfirmation({ kind: "CALCULATE" })} />
          ) : null}
          {canApprove && latestResult?.status === "CALCULATED" ? (
            <AppButton label={t("Approve Results")} variant="outline" disabled={actionM.isPending}
              onPress={() => setConfirmation({ kind: "APPROVE", versionId: latestResult.id })} />
          ) : null}
          {canPublish && latestResult?.status === "APPROVED" ? (
            <AppButton label={t("Publish Results")} disabled={actionM.isPending}
              onPress={() => setConfirmation({ kind: "PUBLISH", versionId: latestResult.id })} />
          ) : null}

          {ex.marksSubmissions ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Marks submissions")} />
              {marksSubmissions.length === 0 ? <EmptyState title={t("No marks submissions yet")} /> : (
                <SurfaceGroup>
                  {marksSubmissions.map((submission, index) => {
                    const canApproveRow = canApproveMarks && ["SUBMITTED", "UNDER_REVIEW"].includes(submission.status);
                    const canLockRow = canApproveMarks && submission.status === "APPROVED";
                    return (
                      <ListRow
                        key={submission.id}
                        title={`${submission.subject.name} · ${submission.component.name}`}
                        subtitle={[submission.academicClass.name, submission.classSection?.name, t(submission.status)]
                          .filter(Boolean).join(" · ")}
                        showDivider={index < marksSubmissions.length - 1}
                        trailing={canApproveRow || canLockRow ? (
                          <AppButton compact variant="outline" disabled={actionM.isPending}
                            label={t(canApproveRow ? "Approve" : "Lock marks")}
                            onPress={() => setConfirmation({
                              kind: canApproveRow ? "APPROVE_MARKS" : "LOCK_MARKS", submissionId: submission.id,
                            })} />
                        ) : undefined}
                      />
                    );
                  })}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Subjects & Schedule" />
            {(ex.examSubjects?.length ?? 0) === 0 ? (
              <EmptyState title="No exam subjects configured" />
            ) : (
              <SurfaceGroup>
                {ex.examSubjects!.map((sub, idx, arr) => (
                  <ListRow
                    key={sub.id}
                    title={`${sub.subject.name} (${sub.subject.code})`}
                    subtitle={sub.academicClass.name}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Report Cards")} />
            {reportCardsQ.isLoading ? (
              <ListSkeleton rows={3} />
            ) : reportCardsQ.isError ? (
              <ApiQueryErrorState error={reportCardsQ.error} onRetry={() => void reportCardsQ.refetch()} />
            ) : reportCards.length === 0 ? (
              <EmptyState title="No generated report cards yet" />
            ) : (
              <SurfaceGroup>
                {reportCards.slice(0, 15).map((rc, idx, arr) => (
                  <ListRow
                    key={rc.id}
                    title={rc.studentName ?? rc.admissionNumber ?? "Student Report"}
                    subtitle={
                      [
                        typeof rc.percentage === "number" ? `${rc.percentage.toFixed(1)}%` : null,
                        rc.overallGrade,
                      ]
                        .filter(Boolean)
                        .join(" • ") || rc.status
                    }
                    leading={<FileText size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push({
                      pathname: "/(shared)/document-viewer",
                      params: {
                        title: t("Report Card"),
                        path: `/api/v1/school/examinations/report-cards/${encodeURIComponent(rc.id)}/pdf`,
                      },
                    })}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}

      <ConfirmationDialog
        visible={Boolean(confirmation)}
        title={confirmation ? t(ACTION_TEXT[confirmation.kind].label) : ""}
        message={confirmation ? t(ACTION_TEXT[confirmation.kind].message) : ""}
        confirmLabel={t("Confirm")}
        cancelLabel={t("Cancel")}
        busy={actionM.isPending}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          if (confirmation && !actionM.isPending) actionM.mutate(confirmation);
        }}
      />
    </AppScreen>
  );
}
