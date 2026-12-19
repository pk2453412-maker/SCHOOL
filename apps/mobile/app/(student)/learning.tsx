import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock,
  FileText,
  FolderOpen,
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
import { useStudentAcademics, useStudentTimetable } from "@/features/student/student-queries";
import { TimetableAgendaList } from "@/features/student/student-widgets";

type ClassesSectionTab = "TODAY" | "SUBJECTS" | "MATERIALS";

export default function StudentClassesWorkspaceScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [tab, setTab] = useState<ClassesSectionTab>("TODAY");

  const timetable = useStudentTimetable();
  const academics = useStudentAcademics();

  const isLoading = timetable.isLoading || academics.isLoading;
  const error = timetable.error || academics.error;
  const isRefetching = timetable.isRefetching || academics.isRefetching;

  const refreshAll = () => {
    void timetable.refetch();
    void academics.refetch();
  };

  return (
    <AppScreen
      refreshing={isRefetching}
      onRefresh={refreshAll}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          title={t("Classes")}
          subtitle={
            academics.data?.className
              ? `${academics.data.className}${academics.data.sectionName ? ` · ${academics.data.sectionName}` : ""}`
              : undefined
          }
          rightAction={
            <FilterChip
              label={t("Timetable")}
              selected={false}
              onPress={() => router.push("/(student)/calendar")}
            />
          }
        />
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        <FilterChip label={t("Today's Schedule")} selected={tab === "TODAY"} onPress={() => setTab("TODAY")} />
        <FilterChip label={t("Subjects")} selected={tab === "SUBJECTS"} onPress={() => setTab("SUBJECTS")} />
        <FilterChip label={t("Materials")} selected={tab === "MATERIALS"} onPress={() => setTab("MATERIALS")} />
      </ScrollView>

      {isLoading ? (
        <ListSkeleton rows={6} rowHeight={58} />
      ) : error ? (
        <ErrorState message={toConciseErrorMessage(error)} onRetry={refreshAll} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {tab === "TODAY" ? (
            <>
              <View style={{ gap: spacing.sm }}>
                <SectionHeader
                  title={t("Today's Schedule")}
                  actionLabel={t("Week")}
                  onActionPress={() => router.push("/(student)/calendar")}
                />
                {timetable.data?.slots && timetable.data.slots.length > 0 ? (
                  <TimetableAgendaList
                    slots={timetable.data.slots}
                    onSelectSlot={(slot) =>
                      slot.subjectId
                        ? router.push(`/(student)/subjects/${slot.subjectId}`)
                        : router.push("/(student)/calendar")
                    }
                  />
                ) : (
                  <EmptyState
                    title={timetable.data?.holidayTitle ?? t("No classes scheduled")}
                    description={t("Open Calendar for weekly schedule and upcoming events.")}
                    actionLabel={t("Weekly Timetable")}
                    onAction={() => router.push("/(student)/calendar")}
                  />
                )}
              </View>

              <SurfaceGroup>
                <ListRow
                  title={t("Weekly Timetable")}
                  subtitle={t("Day view, week agenda, breaks & school calendar")}
                  leading={<CalendarDays size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(student)/calendar")}
                />
                <ListRow
                  title={t("Study Materials")}
                  subtitle={`${academics.data?.materials.length ?? 0} ${t("Files")}`}
                  leading={<FolderOpen size={18} color={colors.info} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(student)/materials")}
                />
                <ListRow
                  title={t("Online Quizzes")}
                  subtitle={t("Timed assessments & practice")}
                  leading={<Clock size={18} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(student)/quizzes")}
                />
                <ListRow
                  title={t("Teachers")}
                  subtitle={`${academics.data?.teachers.length ?? 0} ${t("Teachers")}`}
                  leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(student)/teachers")}
                />
              </SurfaceGroup>
            </>
          ) : null}

          {tab === "SUBJECTS" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Subjects")} />
              {academics.data?.subjects && academics.data.subjects.length > 0 ? (
                <SurfaceGroup>
                  {academics.data.subjects.map((sub, idx, arr) => {
                    const completed = sub.studentCompletedLessonsCount;
                    const total = sub.publishedLessonsCount;
                    const pct = total > 0 ? Math.round((completed / total) * 100) : null;
                    return (
                      <ListRow
                        key={sub.id}
                        title={sub.name}
                        subtitle={`${sub.code}${sub.teachers[0]?.name ? ` · ${sub.teachers[0].name}` : ""} · ${sub.publishedLessonsCount} ${t("Lessons")}`}
                        leading={<BookOpen size={18} color={sub.colorHex || colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                        trailing={
                          pct !== null ? (
                            <AppText variant="micro" tone="secondary" tabular>
                              {completed}/{total}
                            </AppText>
                          ) : undefined
                        }
                        showChevron
                        showDivider={idx < arr.length - 1}
                        onPress={() => router.push(`/(student)/subjects/${sub.id}`)}
                      />
                    );
                  })}
                </SurfaceGroup>
              ) : (
                <EmptyState title={t("No enrolled subjects found")} />
              )}

              {academics.data?.courses && academics.data.courses.length > 0 ? (
                <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
                  <SectionHeader title={t("LMS Classrooms & Courses")} />
                  <SurfaceGroup>
                    {academics.data.courses.map((course, idx, arr) => {
                      const done = course.lessons.filter((l) => l.completed).length;
                      return (
                        <View key={course.id}>
                          <ListRow
                            title={course.title}
                            subtitle={`${course.subject.name} · ${done}/${course.lessons.length} ${t("Completed lessons")}`}
                            leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                            trailing={<ChevronRight size={17} color={colors.textMuted} strokeWidth={ICON_STROKE_WIDTH} />}
                            showDivider={idx < arr.length - 1}
                            onPress={() => router.push(`/(student)/courses/${course.id}`)}
                          />
                          {course.lessons.length > 0 ? (
                            <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
                              <ProgressBar progress={done / course.lessons.length} />
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </SurfaceGroup>
                </View>
              ) : null}
            </View>
          ) : null}

          {tab === "MATERIALS" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Study Materials")}
                actionLabel={t("All")}
                onActionPress={() => router.push("/(student)/materials")}
              />
              {academics.data?.materials && academics.data.materials.length > 0 ? (
                <SurfaceGroup>
                  {academics.data.materials.slice(0, 12).map((mat, idx, arr) => (
                    <ListRow
                      key={mat.id}
                      title={mat.title}
                      subtitle={`${mat.subjectName}${mat.chapterTitle ? ` · ${mat.chapterTitle}` : ""} · ${mat.materialKind}`}
                      leading={<FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={<StatusIndicator label={mat.materialKind} tone="neutral" showIcon={false} />}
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
                <EmptyState
                  title={t("No published study materials")}
                  description={t("Materials shared by your subject teachers appear here.")}
                />
              )}
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
