import React, { useState } from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { ExternalLink, FileText } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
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
}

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
  const { portalBaseUrl } = getMobilePublicEnvironment();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [confirmKind, setConfirmKind] = useState<"APPROVE" | "PUBLISH" | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const detailQ = useQuery({
    queryKey: ["leadership-exam-detail", schoolId, id, epoch],
    queryFn: () => mobileApi.get<ExamDetailResponse>(`/api/v1/school/examinations/${id}`),
    enabled: caps.canViewExams && Boolean(id),
  });

  const reportCardsQ = useQuery({
    queryKey: ["leadership-exam-report-cards", schoolId, id, epoch],
    queryFn: () =>
      mobileApi.get<{ reportCards?: ReportCardRow[] }>(
        buildQueryPath("/api/v1/school/examinations/report-cards", { examinationId: id }),
      ),
    enabled: caps.canViewExams && Boolean(id),
  });

  const latestResult = detailQ.data?.resultVersions?.[0];

  const actionM = useMutation({
    mutationFn: async (kind: "APPROVE" | "PUBLISH") => {
      if (kind === "APPROVE") {
        return mobileApi.post(`/api/v1/school/examinations/${id}/results/approve`, {
          resultVersionId: latestResult?.id,
          stepRole: caps.isPrincipalProfile ? "PRINCIPAL" : "EXAM_CONTROLLER",
          decision: "APPROVED",
        });
      }
      return mobileApi.post(`/api/v1/school/examinations/${id}/results/publish`, {
        resultVersionId: latestResult?.id,
      });
    },
    onSuccess: (_r, kind) => {
      setConfirmKind(null);
      setNotice({
        text: kind === "PUBLISH" ? "Examination results published." : "Results approved cleanly.",
        tone: "success",
      });
      void queryClient.invalidateQueries({ queryKey: ["leadership-exam-detail"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-examinations"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-exam-report-cards"] });
    },
    onError: (err) => {
      setConfirmKind(null);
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

          {caps.canApproveResults && latestResult ? (
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <AppButton label="Approve Results" variant="outline" onPress={() => setConfirmKind("APPROVE")} />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton label="Publish Results" onPress={() => setConfirmKind("PUBLISH")} />
              </View>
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
            {reportCards.length === 0 ? (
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
                    trailing={<ExternalLink size={15} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      void Linking.openURL(`${portalBaseUrl}/api/v1/school/examinations/report-cards/${rc.id}/pdf`)
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}

      <ConfirmationDialog
        visible={Boolean(confirmKind)}
        title={confirmKind === "PUBLISH" ? "Publish Results" : "Approve Results"}
        message={
          confirmKind === "PUBLISH"
            ? "Publish verified examination results to students and parents?"
            : "Record your approval on this result version?"
        }
        confirmLabel={confirmKind === "PUBLISH" ? "Publish" : t("Approve")}
        cancelLabel={t("Cancel")}
        busy={actionM.isPending}
        onCancel={() => setConfirmKind(null)}
        onConfirm={() => {
          if (confirmKind && !actionM.isPending) actionM.mutate(confirmKind);
        }}
      />
    </AppScreen>
  );
}
