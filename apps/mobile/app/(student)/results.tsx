import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Award, CalendarCheck, FileCheck2, FileText, GraduationCap } from "lucide-react-native";
import {
  AppScreen,
  AppText,
  DashboardSkeleton,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  NetworkStatusBanner,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TrendChart,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import {
  useStudentAttendance,
  useStudentExaminations,
  useStudentResults,
} from "@/features/student/student-queries";

export default function StudentResultsAndProgressScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const results = useStudentResults(selectedSessionId);
  const attendance = useStudentAttendance(undefined, selectedSessionId);
  const exams = useStudentExaminations(selectedSessionId);

  const trendPoints = useMemo(() => {
    const list = [...(results.data?.results ?? [])].reverse();
    return list.map((r) => ({
      label: r.examination.code || r.examination.name.slice(0, 8),
      value: Number(r.percentage ?? 0),
    }));
  }, [results.data?.results]);

  return (
    <AppScreen
      refreshing={results.isRefetching || attendance.isRefetching}
      onRefresh={() => {
        void results.refetch();
        void attendance.refetch();
        void exams.refetch();
      }}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          title={t("Results")}
          subtitle={
            results.data?.isArchivedSession
              ? t("Archived Session (Read-only)")
              : t("Academic Progress")
          }
        />
      }
    >
      {/* Historical Session Selector */}
      {(results.data?.availableSessions.length ?? 0) > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {results.data!.availableSessions.map((ses) => {
            const activeId = selectedSessionId ?? results.data?.academicSessionId;
            return (
              <FilterChip
                key={ses.id}
                label={`${ses.name}${ses.isArchived ? ` (${t("Archived")})` : ""}`}
                selected={activeId === ses.id}
                onPress={() => setSelectedSessionId(ses.id)}
              />
            );
          })}
        </ScrollView>
      ) : null}

      {results.data?.isArchivedSession ? (
        <SurfaceGroup style={{ padding: spacing.md }}>
          <StatusIndicator label={t("Archived Session (Read-only)")} tone="neutral" />
        </SurfaceGroup>
      ) : null}

      {/* Core Academic Metrics Shortcuts */}
      <SurfaceGroup>
        <ListRow
          title={t("Attendance")}
          subtitle={
            attendance.data?.overall.percentage !== null && attendance.data?.overall.percentage !== undefined
              ? `${Math.round(attendance.data.overall.percentage)}% (${attendance.data.overall.presentDays} ${t("Present days")})`
              : t("Attendance Calendar")
          }
          leading={<CalendarCheck size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
          trailing={
            <StatusIndicator
              label={
                attendance.data?.overall.percentage !== null && attendance.data?.overall.percentage !== undefined
                  ? `${Math.round(attendance.data.overall.percentage)}%`
                  : "—"
              }
              tone="accent"
            />
          }
          showChevron
          onPress={() => router.push("/(student)/attendance")}
        />
        <ListRow
          title={t("Examinations")}
          subtitle={`${exams.data?.examinations.length ?? 0} ${t("Examinations")} · ${t("Admit Card")}`}
          leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          showChevron
          onPress={() => router.push("/(student)/examinations")}
        />
        <ListRow
          title={t("Certificates")}
          subtitle={t("Issued certificates & document requests")}
          leading={<Award size={18} color={colors.info} strokeWidth={ICON_STROKE_WIDTH} />}
          showChevron
          showDivider={false}
          onPress={() => router.push("/(student)/certificates")}
        />
      </SurfaceGroup>

      {results.isLoading ? (
        <DashboardSkeleton />
      ) : results.error ? (
        <ErrorState message={toConciseErrorMessage(results.error)} onRetry={() => void results.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {/* Performance Trend */}
          {trendPoints.length >= 2 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Academic Progress")} />
              <SurfaceGroup style={{ padding: spacing.md }}>
                <TrendChart data={trendPoints} unit="%" />
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Report Cards */}
          {(results.data?.reportCards.length ?? 0) > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Report Cards")} />
              <SurfaceGroup>
                {results.data!.reportCards.map((rc, idx, arr) => (
                  <ListRow
                    key={rc.id}
                    title={rc.examination.name}
                    subtitle={`${formatDate(rc.issuedAt)} · ${t("Official PDF")}`}
                    leading={<FileCheck2 size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(shared)/document-viewer",
                        params: {
                          title: `${rc.examination.name} Report Card`,
                          path: rc.pdfUrl,
                          mimeType: "application/pdf",
                        },
                      })
                    }
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Published Examination Results & Subject Breakdown */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Published Marks")} />
            {(results.data?.results.length ?? 0) > 0 ? (
              results.data!.results.map((res) => (
                <SurfaceGroup key={res.id} style={{ padding: spacing.lg, gap: spacing.md }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <AppText variant="sectionTitle">{res.examination.name}</AppText>
                      <AppText variant="micro" tone="secondary" tabular>
                        {res.obtainedMarksTotal} / {res.maxMarksTotal} ({Math.round(Number(res.percentage))}%)
                        {res.overallGrade ? ` · ${t("Grade")} ${res.overallGrade}` : ""}
                      </AppText>
                    </View>
                    <StatusIndicator label={t(res.status)} tone={res.status === "PASSED" || res.status === "PASS" ? "success" : "accent"} />
                  </View>

                  {res.examination.rankingEnabled && res.rankInClass ? (
                    <AppText variant="micro" tone="secondary" tabular>
                      Class position: #{res.rankInClass}
                    </AppText>
                  ) : null}

                  <View style={{ gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm }}>
                    {res.subjectResults.map((sr) => {
                      const ratio = Number(sr.maxMarks) > 0 ? Number(sr.obtainedMarks) / Number(sr.maxMarks) : 0;
                      return (
                        <View key={sr.id} style={{ gap: 4 }}>
                          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                            <AppText variant="bodyMedium">{sr.subject.name}</AppText>
                            <AppText variant="micro" tone="secondary" tabular>
                              {sr.obtainedMarks}/{sr.maxMarks}
                              {sr.grade ? ` (${sr.grade})` : ""}
                            </AppText>
                          </View>
                          <ProgressBar progress={ratio} />
                          {sr.remark ? (
                            <AppText variant="micro" tone="secondary">
                              {sr.remark}
                            </AppText>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>

                  {(res.remarks ?? []).length > 0 ? (
                    <View style={{ borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm, gap: 4 }}>
                      {res.remarks!.map((rm) => (
                        <AppText key={rm.id} variant="meta" tone="secondary">
                          {rm.role === "CLASS_TEACHER" ? t("Class teacher") : rm.role.replaceAll("_", " ")}: {rm.text}
                        </AppText>
                      ))}
                    </View>
                  ) : null}
                </SurfaceGroup>
              ))
            ) : (
              <EmptyState
                title={t("No published results yet")}
                description="Published examination results and report cards appear here once released by your school."
              />
            )}
          </View>

          <SurfaceGroup>
            <ListRow
              title={t("Document Center")}
              subtitle={t("View all report cards, admit cards & certificates")}
              leading={<FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(student)/documents")}
            />
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
