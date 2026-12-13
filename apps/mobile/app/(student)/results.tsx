import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { ResultCard } from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface PublishedResultRow {
  id: string;
  examinationTitle: string;
  subjectName?: string | null;
  marksObtained?: number | null;
  maxMarks?: number | null;
  grade?: string | null;
  publishedAt?: string | null;
  reportCardId?: string | null;
}

export default function StudentResultsScreen() {
  const router = useRouter();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const resultsQuery = useQuery({
    queryKey: ["student-published-results", epoch],
    queryFn: () =>
      mobileApi.get<{ results?: PublishedResultRow[]; items?: PublishedResultRow[] }>(
        "/api/v1/school/self-service/student/results",
      ),
  });

  const reportCardsQuery = useQuery({
    queryKey: ["student-report-cards", epoch],
    queryFn: () =>
      mobileApi.get<{ reportCards?: Array<{ id: string; title: string; publishedAt?: string | null }> }>(
        "/api/v1/school/self-service/student/report-cards",
      ),
  });

  const rows = resultsQuery.data?.results ?? resultsQuery.data?.items ?? [];
  const reportCards = reportCardsQuery.data?.reportCards ?? [];

  return (
    <AppScreen
      refreshing={resultsQuery.isRefetching || reportCardsQuery.isRefetching}
      onRefresh={() => {
        void resultsQuery.refetch();
        void reportCardsQuery.refetch();
      }}
      header={<AppHeader title={t("Results")} subtitle="Authorized published academic results only" />}
    >
      {resultsQuery.isLoading ? (
        <AppSkeleton lines={4} height={54} />
      ) : resultsQuery.isError ? (
        <AppErrorState
          message="Could not load published examination results."
          onRetry={() => void resultsQuery.refetch()}
        />
      ) : rows.length === 0 && reportCards.length === 0 ? (
        <AppEmptyState
          title="No published results yet"
          description="Draft or unpublished examination marks are hidden automatically. Published report cards and grades appear here once released."
        />
      ) : (
        <View style={{ gap: 12 }}>
          {reportCards.map((rc) => (
            <ResultCard
              key={rc.id}
              examTitle={rc.title}
              subjectSummary="Official school report card PDF"
              gradeOrScore="PDF"
              publishedAt={rc.publishedAt?.slice(0, 10) ?? null}
              onDownloadReport={() =>
                router.push({
                  pathname: "/(shared)/document-viewer",
                  params: {
                    title: rc.title,
                    path: `/api/v1/school/self-service/student/report-cards/${rc.id}/pdf`,
                    mimeType: "application/pdf",
                    sensitive: "1",
                  },
                })
              }
            />
          ))}

          {rows.map((r) => (
            <ResultCard
              key={r.id}
              examTitle={r.examinationTitle}
              subjectSummary={r.subjectName ?? "Examination Subject"}
              gradeOrScore={
                r.grade ??
                (typeof r.marksObtained === "number" && r.maxMarks
                  ? `${r.marksObtained}/${r.maxMarks}`
                  : "Published")
              }
              publishedAt={r.publishedAt?.slice(0, 10) ?? null}
              onDownloadReport={
                r.reportCardId
                  ? () =>
                      router.push({
                        pathname: "/(shared)/document-viewer",
                        params: {
                          title: r.examinationTitle,
                          path: `/api/v1/school/self-service/student/report-cards/${r.reportCardId}/pdf`,
                          mimeType: "application/pdf",
                          sensitive: "1",
                        },
                      })
                  : undefined
              }
            />
          ))}
        </View>
      )}
    </AppScreen>
  );
}
