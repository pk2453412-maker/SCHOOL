import { useMobileCapabilities } from "@/permissions/role-capabilities";
import React, { useMemo } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { BookOpen, Calendar, CheckSquare, FileText, ShieldCheck } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useStudentExaminations } from "@/features/student/student-queries";
import { formatMinutesAsClock } from "@/features/student/student-widgets";

export default function StudentExaminationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { canViewOwnResults } = useMobileCapabilities();
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();

  const exams = useStudentExaminations();
  const exam = useMemo(() => (exams.data?.examinations ?? []).find((item) => item.id === id), [exams.data, id]);

  return (
    <AppScreen
      refreshing={exams.isRefetching}
      onRefresh={() => void exams.refetch()}
      header={<ScreenHeader title={exam?.name ?? t("Examinations")} subtitle={exam?.code} showBack />}
    >
      {exams.isLoading ? (
        <ListSkeleton rows={5} rowHeight={60} />
      ) : exams.isError ? (
        <ErrorState
          title={t("Examinations")}
          message={toConciseErrorMessage(exams.error)}
          onRetry={() => void exams.refetch()}
        />
      ) : !exam ? (
        <EmptyState title={t("Examination not available")} description={t("This examination record is not published or accessible.")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <AppText variant="rowTitle">
                {`${formatDate(exam.startDate)} – ${formatDate(exam.endDate)}`}
              </AppText>
              <StatusIndicator
                label={exam.eligible ? t("Eligible") : t("Eligibility pending")}
                tone={exam.eligible ? "success" : "warning"}
              />
            </View>
            {exam.seatNumber || exam.seatHall ? (
              <AppText variant="meta" tone="secondary">
                {[exam.seatHall, exam.seatNumber ? `${t("Seat")} ${exam.seatNumber}` : null].filter(Boolean).join(" · ")}
              </AppText>
            ) : null}
            {exam.instructions ? (
              <AppText variant="body" tone="secondary">{exam.instructions}</AppText>
            ) : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
              {exam.admitCard ? (
                <PrimaryButton
                  compact
                  label={t("Open admit card")}
                  icon={<FileText size={14} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() =>
                    router.push({
                      pathname: "/(shared)/document-viewer",
                      params: {
                        title: `${exam.name} · ${t("Admit card")}`,
                        path: MOBILE_ENDPOINTS.studentAdmitCardPdf(exam.admitCard!.id),
                        mimeType: "application/pdf",
                        sensitive: "1",
                      },
                    })
                  }
                />
              ) : null}
              {canViewOwnResults && exam.hasPublishedResult ? (
                <SecondaryButton
                  compact
                  label={t("View published results")}
                  icon={<CheckSquare size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => router.push({ pathname: "/(student)/results", params: { exam: exam.id } })}
                />
              ) : null}
            </View>
          </SurfaceGroup>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Examination timetable")} />
            {exam.schedule.length === 0 ? (
              <EmptyState
                icon={<Calendar size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                title={t("Schedule not published yet")}
              />
            ) : (
              <SurfaceGroup>
                {exam.schedule.map((slot, idx) => (
                  <ListRow
                    key={slot.id}
                    title={`${slot.subjectName} (${slot.subjectCode})`}
                    subtitle={`${formatDate(slot.examDate)} · ${formatMinutesAsClock(slot.startMinute)}–${formatMinutesAsClock(slot.endMinute)} (${slot.durationMinutes}m)${slot.roomName ? ` · ${slot.roomName}` : ""}`}
                    trailing={<StatusIndicator label={slot.sessionSlot} tone="info" />}
                    showDivider={idx < exam.schedule.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Preparation")} />
            {exam.preparation.syllabuses.length === 0 &&
            exam.preparation.materials.length === 0 &&
            exam.preparation.practiceQuizzes.length === 0 ? (
              <SurfaceGroup style={{ padding: spacing.md }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <ShieldCheck size={16} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
                  <AppText variant="meta" tone="secondary" style={{ flex: 1 }}>
                    {t("No published revision resources linked to this exam yet.")}
                  </AppText>
                </View>
              </SurfaceGroup>
            ) : (
              <SurfaceGroup>
                {exam.preparation.syllabuses.map((syl, idx) => (
                  <ListRow
                    key={syl.id}
                    title={syl.title}
                    subtitle={`${syl.subjectName} · ${syl.chapters.length} ${t("Chapters")}`}
                    leading={<BookOpen size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showDivider={
                      idx < exam.preparation.syllabuses.length - 1 ||
                      exam.preparation.materials.length > 0 ||
                      exam.preparation.practiceQuizzes.length > 0
                    }
                    onPress={() => router.push("/(student)/learning")}
                  />
                ))}
                {exam.preparation.materials.map((mat, idx) => (
                  <ListRow
                    key={mat.id}
                    title={mat.title}
                    subtitle={mat.materialKind}
                    leading={<FileText size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron={Boolean(mat.fileAssetId)}
                    showDivider={
                      idx < exam.preparation.materials.length - 1 || exam.preparation.practiceQuizzes.length > 0
                    }
                    onPress={
                      mat.fileAssetId
                        ? () =>
                            router.push({
                              pathname: "/(shared)/document-viewer",
                              params: {
                                title: mat.title,
                                path: `/api/v1/school/lms/materials/${mat.id}/stream`,
                                mimeType: "application/pdf",
                                sensitive: "0",
                              },
                            })
                        : undefined
                    }
                  />
                ))}
                {exam.preparation.practiceQuizzes.map((qz, idx) => (
                  <ListRow
                    key={qz.id}
                    title={qz.title}
                    subtitle={`${qz.durationMinutes} min · Max ${qz.maxMarks}`}
                    trailing={<StatusIndicator label={t("Practice")} tone="accent" />}
                    showChevron
                    showDivider={idx < exam.preparation.practiceQuizzes.length - 1}
                    onPress={() => router.push(`/(student)/quiz/${qz.id}`)}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
