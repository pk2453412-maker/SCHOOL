import { classifyAssignmentStatus, studentSchoolDate } from "@arclivo/portal-core";
import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FileText,
  GraduationCap,
  Users,
} from "lucide-react-native";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  NetworkStatusBanner,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useStudentAcademics, useStudentHomework, useStudentQuizzes } from "@/features/student/student-queries";

type SubjectDetailTab = "OVERVIEW" | "MATERIALS" | "ASSIGNMENTS" | "PROGRESS";

export default function StudentSubjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [tab, setTab] = useState<SubjectDetailTab>("OVERVIEW");

  const academics = useStudentAcademics();
  const homework = useStudentHomework();
  const quizzes = useStudentQuizzes();

  const subject = useMemo(
    () => academics.data?.subjects.find((s) => s.id === id) ?? null,
    [academics.data?.subjects, id],
  );
  const subjectCourses = useMemo(
    () => (academics.data?.courses ?? []).filter((c) => c.subjectId === id),
    [academics.data?.courses, id],
  );
  const subjectLessons = useMemo(
    () => subjectCourses.flatMap((c) => c.lessons),
    [subjectCourses],
  );
  const subjectMaterials = useMemo(
    () => (academics.data?.materials ?? []).filter((m) => m.subjectId === id),
    [academics.data?.materials, id],
  );
  const subjectHomework = useMemo(
    () => (homework.data ?? []).filter((h) => h.subject.id === id),
    [homework.data, id],
  );
  const subjectQuizzes = useMemo(
    () => (quizzes.data ?? []).filter((q) => q.subject.id === id),
    [quizzes.data, id],
  );

  return (
    <AppScreen
      refreshing={academics.isRefetching}
      onRefresh={() => {
        void academics.refetch();
        void homework.refetch();
      }}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          title={subject?.name ?? t("Subjects")}
          subtitle={subject ? `${subject.code} · ${academics.data?.className ?? ""}` : undefined}
          showBack
        />
      }
    >
      {academics.isLoading ? (
        <ListSkeleton rows={6} rowHeight={58} />
      ) : academics.error ? (
        <ErrorState message={toConciseErrorMessage(academics.error)} onRetry={() => void academics.refetch()} />
      ) : !subject ? (
        <EmptyState title={t("Subject not found in your active enrollment")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            <FilterChip label={t("Overview")} selected={tab === "OVERVIEW"} onPress={() => setTab("OVERVIEW")} />
            <FilterChip label={t("Materials")} selected={tab === "MATERIALS"} onPress={() => setTab("MATERIALS")} />
            <FilterChip label={t("Homework")} selected={tab === "ASSIGNMENTS"} onPress={() => setTab("ASSIGNMENTS")} />
            <FilterChip label={t("Progress")} selected={tab === "PROGRESS"} onPress={() => setTab("PROGRESS")} />
          </ScrollView>

          {tab === "OVERVIEW" ? (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <MetricTile label={t("Lessons")} value={subject.publishedLessonsCount} tone="primary" />
                <MetricTile
                  label={t("Completed lessons")}
                  value={subject.studentCompletedLessonsCount}
                  tone="success"
                />
                <MetricTile label={t("Materials")} value={subjectMaterials.length} tone="accent" />
                <MetricTile
                  label={t("Pending Homework")}
                  value={subject.pendingAssignmentsCount}
                  tone={subject.pendingAssignmentsCount > 0 ? "warning" : "success"}
                />
              </View>

              <SurfaceGroup>
                <ListRow
                  title={t("Teachers")}
                  subtitle={
                    subject.teachers.length > 0
                      ? subject.teachers.map((tc) => tc.name).join(", ")
                      : t("Assigned faculty")
                  }
                  leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showDivider={Boolean(subject.description || subjectCourses.length > 0)}
                />
                {subject.description ? (
                  <ListRow
                    title={t("Syllabus")}
                    subtitle={subject.description}
                    showDivider={subjectCourses.length > 0}
                  />
                ) : null}
                {subjectCourses.map((c, idx, arr) => (
                  <ListRow
                    key={c.id}
                    title={c.title}
                    subtitle={`${c.lessons.length} ${t("Lessons")} · Open classroom & discussion`}
                    leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push(`/(student)/courses/${c.id}`)}
                  />
                ))}
              </SurfaceGroup>

              {subjectLessons.length > 0 ? (
                <View style={{ gap: spacing.sm }}>
                  <SectionHeader title={t("Lessons")} />
                  <SurfaceGroup>
                    {subjectLessons.map((lesson, idx, arr) => (
                      <ListRow
                        key={lesson.id}
                        title={`${lesson.displayOrder}. ${lesson.title}`}
                        subtitle={lesson.summary ?? undefined}
                        leading={
                          <CheckCircle2
                            size={18}
                            color={lesson.completed ? colors.success : colors.textMuted}
                            strokeWidth={ICON_STROKE_WIDTH}
                          />
                        }
                        trailing={
                          <StatusIndicator
                            label={lesson.completed ? t("Completed") : lesson.opened ? "Opened" : "New"}
                            tone={lesson.completed ? "success" : lesson.opened ? "info" : "neutral"}
                          />
                        }
                        showChevron
                        showDivider={idx < arr.length - 1}
                        onPress={() => router.push(`/(student)/lessons/${lesson.id}`)}
                      />
                    ))}
                  </SurfaceGroup>
                </View>
              ) : null}
            </>
          ) : null}

          {tab === "MATERIALS" ? (
            subjectMaterials.length > 0 ? (
              <SurfaceGroup>
                {subjectMaterials.map((mat, idx, arr) => (
                  <ListRow
                    key={mat.id}
                    title={mat.title}
                    subtitle={`${mat.materialKind}${mat.chapterTitle ? ` · ${mat.chapterTitle}` : ""}`}
                    leading={<FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => {
                      if (mat.streamUrl) {
                        router.push({
                          pathname: "/(shared)/document-viewer",
                          params: {
                            title: mat.title,
                            path: mat.streamUrl,
                            mimeType: mat.mimeType ?? "application/pdf",
                          },
                        });
                      } else {
                        router.push("/(student)/materials");
                      }
                    }}
                  />
                ))}
              </SurfaceGroup>
            ) : (
              <EmptyState title={t("No published study materials")} />
            )
          ) : null}

          {tab === "ASSIGNMENTS" ? (
            <View style={{ gap: spacing.md }}>
              {subjectHomework.length > 0 ? (
                <SurfaceGroup>
                  {subjectHomework.map((hw, idx, arr) => {
                    const st = classifyAssignmentStatus(hw, studentSchoolDate(new Date(), hw.schoolTimezone));
                    return (
                      <ListRow
                        key={hw.id}
                        title={hw.title}
                        subtitle={hw.dueAt ? `${t("Due date")}: ${studentSchoolDate(hw.dueAt, hw.schoolTimezone)}` : undefined}
                        leading={<ClipboardList size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                        trailing={<StatusIndicator label={t(st.replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()))} tone={st === "REVIEWED" || st === "SUBMITTED" ? "success" : "warning"} />}
                        showChevron
                        showDivider={idx < arr.length - 1}
                        onPress={() => router.push(`/(student)/homework/${hw.id}`)}
                      />
                    );
                  })}
                </SurfaceGroup>
              ) : (
                <EmptyState title={t("No pending homework")} />
              )}

              {subjectQuizzes.length > 0 ? (
                <View style={{ gap: spacing.sm }}>
                  <SectionHeader title={t("Online Quizzes")} />
                  <SurfaceGroup>
                    {subjectQuizzes.map((qz, idx, arr) => (
                      <ListRow
                        key={qz.id}
                        title={qz.title}
                        subtitle={`${qz.durationMinutes} min · Max ${qz.maxMarks}`}
                        showChevron
                        showDivider={idx < arr.length - 1}
                        onPress={() => router.push(`/(student)/quiz/${qz.id}`)}
                      />
                    ))}
                  </SurfaceGroup>
                </View>
              ) : null}
            </View>
          ) : null}

          {tab === "PROGRESS" ? (
            <View style={{ gap: spacing.md }}>
              <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
                <AppText variant="rowTitle">{t("Completed lessons")}</AppText>
                {subjectLessons.length > 0 ? (
                  <>
                    <AppText variant="meta" tone="secondary" tabular>
                      {subject.studentCompletedLessonsCount} / {subjectLessons.length} ({Math.round((subject.studentCompletedLessonsCount / subjectLessons.length) * 100)}%)
                    </AppText>
                    <ProgressBar progress={subject.studentCompletedLessonsCount / subjectLessons.length} />
                  </>
                ) : (
                  <AppText variant="meta" tone="secondary">
                    No published lessons yet.
                  </AppText>
                )}

                {subject.syllabus ? (
                  <View style={{ borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.md, gap: 6 }}>
                    <AppText variant="rowTitle">
                      {t("Teacher progress")}: {subject.syllabus.title}
                    </AppText>
                    <AppText variant="meta" tone="secondary" tabular>
                      {subject.syllabus.teacherReportedPct !== null
                        ? `${Math.round(subject.syllabus.teacherReportedPct)}% ${t("Chapters")}`
                        : "Teacher progress not reported yet"}
                    </AppText>
                    {subject.syllabus.teacherReportedPct !== null ? (
                      <ProgressBar progress={subject.syllabus.teacherReportedPct / 100} />
                    ) : null}
                  </View>
                ) : null}
              </SurfaceGroup>

              {subject.syllabus?.chapters && subject.syllabus.chapters.length > 0 ? (
                <SurfaceGroup>
                  {subject.syllabus.chapters.map((ch, idx, arr) => (
                    <ListRow
                      key={ch.id}
                      title={`${ch.chapterNumber}. ${ch.title}`}
                      subtitle={`${ch.teacherCompletedTopics}/${ch.totalTopics} topics`}
                      leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={
                        <StatusIndicator
                          label={ch.teacherStatus}
                          tone={ch.teacherStatus === "COMPLETED" ? "success" : ch.teacherStatus === "IN_PROGRESS" ? "info" : "neutral"}
                        />
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              ) : null}
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
