import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Award, CalendarCheck, FileCheck2, FileText, GraduationCap } from "lucide-react-native";
import {
  selectedStudentResult,
  studentReportFor,
  studentScore,
  type StudentResultItem,
} from "@arclivo/portal-core";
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
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useStudentResults } from "@/features/student/student-queries";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

function ResultSummary({ result }: { result: StudentResultItem }) {
  const { spacing, radius } = useAppTheme();
  const { t, formatDate } = useAppLocale();
  const exam = result.examination;
  const score = studentScore(result);
  const metrics = [
    [t("Marks"), score.marks],
    [t("Grade"), score.grade],
    [t("Class position"), score.rank ? "#" + score.rank : null],
  ].filter(([, value]) => value);
  return (
    <View
      style={{
        backgroundColor: "#064d3b",
        padding: spacing.lg,
        borderRadius: radius.lg,
        gap: spacing.md,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <AppText variant="micro" color="#b6edcf">
            {[exam.termName, exam.startDate && formatDate(exam.startDate)]
              .filter(Boolean)
              .join(" · ")}
          </AppText>
          <AppText variant="sectionTitle" color="#ffffff">
            {exam.name}
          </AppText>
          {score.label ? (
            <AppText variant="meta" color="#ffffff">
              {t(score.label)}
            </AppText>
          ) : null}
        </View>
        {score.progress !== null && (
          <View style={{ width: 84, height: 84, alignItems: "center", justifyContent: "center" }}>
            <Svg width={84} height={84} viewBox="0 0 100 100" style={{ position: "absolute" }}>
              <Circle cx={50} cy={50} r={45} stroke="#397563" strokeWidth={6} fill="none" />
              <Circle
                cx={50}
                cy={50}
                r={45}
                stroke="#a5ecc6"
                strokeWidth={6}
                strokeLinecap="round"
                fill="none"
                transform="rotate(-90 50 50)"
                strokeDasharray={[90 * Math.PI * score.progress, 90 * Math.PI]}
              />
            </Svg>
            <AppText
              variant="bodyMedium"
              color="#ffffff"
              numberOfLines={1}
              adjustsFontSizeToFit
              tabular
            >
              {score.percentText}
            </AppText>
          </View>
        )}
      </View>
      {metrics.length > 0 && (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.lg,
            borderTopWidth: 1,
            borderColor: "#397563",
            paddingTop: spacing.sm,
          }}
        >
          {metrics.map(([label, value]) => (
            <View key={label}>
              <AppText variant="micro" color="#b6edcf">
                {label}
              </AppText>
              <AppText variant="sectionTitle" color="#ffffff" tabular>
                {value}
              </AppText>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export default function StudentResultsAndProgressScreen() {
  const { exam } = useLocalSearchParams<{ exam?: string }>();
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();
  const caps = useMobileCapabilities();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ source?: string; id?: string }>();
  const results = useStudentResults(sessionId);
  const data = results.data;
  const selectedId = selection && selection.source === exam ? selection.id : exam;
  const current = selectedStudentResult(data?.results ?? [], selectedId);
  const card =
    current && caps.canViewOwnReportCards
      ? studentReportFor(current, data?.reportCards ?? [])
      : undefined;
  const activeSession = sessionId ?? data?.academicSessionId;
  const sessionName = data?.availableSessions.find((s) => s.id === activeSession)?.name;
  const iconProps = { size: 18, color: colors.accent, strokeWidth: ICON_STROKE_WIDTH };
  const chooseSession = (id: string | null) => {
    setSessionId(id);
    setSelection({ source: exam });
  };
  return (
    <AppScreen
      refreshing={results.isRefetching}
      onRefresh={() => {
        if (caps.canViewOwnResults) void results.refetch();
      }}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          title={t("Results")}
          subtitle={data?.availableSessions.length === 1 ? sessionName : undefined}
        />
      }
    >
      {!caps.canViewOwnResults ? (
        <EmptyState title={t("This exam result is unavailable.")} />
      ) : results.isLoading ? (
        <DashboardSkeleton />
      ) : results.error ? (
        <View style={{ gap: spacing.sm }}>
          <ErrorState
            message={toConciseErrorMessage(results.error)}
            onRetry={() => void results.refetch()}
          />
          {sessionId && (
            <FilterChip
              label={t("Latest result")}
              selected={false}
              onPress={() => chooseSession(null)}
            />
          )}
        </View>
      ) : data ? (
        <View style={{ gap: spacing.md }}>
          {data.availableSessions.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.xs }}
            >
              {data.availableSessions.map((s) => (
                <FilterChip
                  key={s.id}
                  label={s.name}
                  selected={s.id === activeSession}
                  onPress={() => chooseSession(s.id)}
                />
              ))}
            </ScrollView>
          )}
          {data.isArchivedSession && (
            <AppText variant="meta" tone="secondary">
              {t("Archived Session (Read-only)")}
            </AppText>
          )}
          {data.results.length > 1 && (
            <View style={{ gap: spacing.xs }}>
              <AppText variant="micro" tone="secondary">
                {t("Exam history")}
              </AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: spacing.xs }}
              >
                {data.results.map((row) => (
                  <FilterChip
                    key={row.id}
                    label={
                      (row.examination.code || row.examination.name) +
                      " · " +
                      studentScore(row).percentText
                    }
                    selected={row.id === current?.id}
                    onPress={() => setSelection({ source: exam, id: row.examination.id })}
                  />
                ))}
              </ScrollView>
            </View>
          )}
          {!data.results.length ? (
            <EmptyState
              title={t("No published results yet")}
              description={t("Results appear here when your school publishes them.")}
            />
          ) : !current ? (
            <ErrorState
              message={t("This exam result is unavailable.")}
              onRetry={() => setSelection({ source: exam })}
            />
          ) : (
            <>
              <ResultSummary result={current} />
              {card && (
                <SurfaceGroup>
                  <ListRow
                    title={t("Report Card")}
                    subtitle={formatDate(card.issuedAt) + " · PDF"}
                    leading={<FileCheck2 {...iconProps} />}
                    showChevron
                    showDivider={false}
                    onPress={() =>
                      router.push({
                        pathname: "/(shared)/document-viewer",
                        params: {
                          title: current.examination.name + " · " + t("Report Card"),
                          path: card.pdfUrl,
                          mimeType: "application/pdf",
                        },
                      })
                    }
                  />
                </SurfaceGroup>
              )}
              <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
                <AppText variant="sectionTitle">{t("Subject Performance")}</AppText>
                {!current.subjectResults.length && (
                  <AppText variant="meta" tone="secondary">
                    {t("No subject marks published.")}
                  </AppText>
                )}
                {current.subjectResults.map((row) => {
                  const score = studentScore(row);
                  return (
                    <View key={row.id} style={{ gap: spacing.xs }}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          gap: spacing.xs,
                        }}
                      >
                        <AppText variant="bodyMedium">{row.subject.name}</AppText>
                        <AppText variant="meta" tabular>
                          {score.marks
                            ? [score.marks, score.percentText, score.grade]
                                .filter(Boolean)
                                .join(" · ")
                            : t(score.label)}
                        </AppText>
                      </View>
                      {score.progress !== null && <ProgressBar progress={score.progress} />}
                      {row.remark ? (
                        <AppText variant="micro" tone="secondary">
                          {row.remark}
                        </AppText>
                      ) : null}
                    </View>
                  );
                })}
              </SurfaceGroup>
              {!!current.remarks?.length && (
                <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
                  <AppText variant="bodyMedium">{t("Teacher remarks")}</AppText>
                  {current.remarks.map((r) => (
                    <View key={r.id}>
                      <AppText variant="micro" color={colors.accent}>
                        {r.role === "CLASS_TEACHER"
                          ? t("Class teacher")
                          : t(r.role.replaceAll("_", " "))}
                      </AppText>
                      <AppText variant="meta">{r.text}</AppText>
                    </View>
                  ))}
                </SurfaceGroup>
              )}
            </>
          )}
        </View>
      ) : null}
      <SectionHeader title={t("Academic links")} />
      <SurfaceGroup>
        <ListRow
          title={t("Attendance")}
          leading={<CalendarCheck {...iconProps} />}
          showChevron
          onPress={() => router.push("/(student)/attendance")}
        />
        {caps.canViewOwnExaminations && (
          <ListRow
            title={t("Examinations")}
            leading={<GraduationCap {...iconProps} />}
            showChevron
            onPress={() => router.push("/(student)/examinations")}
          />
        )}
        <ListRow
          title={t("Certificates")}
          leading={<Award {...iconProps} />}
          showChevron
          onPress={() => router.push("/(student)/certificates")}
        />
        <ListRow
          title={t("Document Center")}
          leading={<FileText {...iconProps} />}
          showChevron
          showDivider={false}
          onPress={() => router.push("/(student)/documents")}
        />
      </SurfaceGroup>
    </AppScreen>
  );
}
