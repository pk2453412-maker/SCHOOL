import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  DocumentRow,
  EmptyState,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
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
  const { spacing } = useAppTheme();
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
      header={<ScreenHeader title={t("Results")} showBack />}
    >
      {resultsQuery.isLoading ? (
        <ListSkeleton rows={4} />
      ) : resultsQuery.isError ? (
        <ApiQueryErrorState error={resultsQuery.error} onRetry={() => void resultsQuery.refetch()} />
      ) : rows.length === 0 && reportCards.length === 0 ? (
        <EmptyState
          title="No published results yet"
          description="Official grades and report cards appear once published."
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {reportCards.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Report cards" />
              <SurfaceGroup>
                {reportCards.map((rc, idx) => (
                  <DocumentRow
                    key={rc.id}
                    title={rc.title}
                    subtitle={rc.publishedAt?.slice(0, 10) ?? "Official PDF"}
                    actionLabel="Open"
                    showDivider={idx < reportCards.length - 1}
                    onPress={() =>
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
              </SurfaceGroup>
            </View>
          ) : null}

          {rows.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Subject grades" />
              <SurfaceGroup>
                {rows.map((r, idx) => {
                  const score =
                    r.grade ??
                    (typeof r.marksObtained === "number" && r.maxMarks
                      ? `${r.marksObtained}/${r.maxMarks}`
                      : "Published");
                  return (
                    <ListRow
                      key={r.id}
                      title={r.examinationTitle}
                      subtitle={[r.subjectName, r.publishedAt?.slice(0, 10)].filter(Boolean).join(" · ")}
                      trailing={<StatusIndicator label={score} tone="accent" showIcon={false} />}
                      showChevron={Boolean(r.reportCardId)}
                      showDivider={idx < rows.length - 1}
                      onPress={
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
                  );
                })}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
