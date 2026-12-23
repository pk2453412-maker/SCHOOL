import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Award,
  BookOpen,
  Calendar,
  CalendarCheck,
  Clock,
  GraduationCap,
  Layers,
  UserCheck,
  Users,
} from "lucide-react-native";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  AppHeader,
  AppScreen,
  ICON_STROKE_WIDTH,
  ListRow,
  PermissionDeniedState,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export function AcademicsHubScreen({ showBack = false }: { showBack?: boolean }) {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolName = useAuthStore((s) => s.bootstrap?.school.name);
  const caps = useMobileCapabilities();

  if (!caps.canViewAcademics && !caps.canViewExams && !caps.canViewAttendance) {
    return (
      <AppScreen header={<AppHeader title={t("Academics")} showBack={showBack} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen header={<AppHeader title={t("Academics")} subtitle={schoolName} showBack={showBack} />}>
      <LeadershipContextBar />

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("School management")} />
        <SurfaceGroup>
          {caps.canViewAcademics ? (
            <ListRow
              title="Academic Sessions"
              subtitle="Current, upcoming & locked years"
              leading={<Calendar size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/sessions" as never)}
            />
          ) : null}
          {caps.canViewAcademics ? (
            <ListRow
              title={t("Classes & Sections")}
              subtitle="Class strength and class teachers"
              leading={<Layers size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/classes" as never)}
            />
          ) : null}
          {caps.canViewAcademics ? (
            <ListRow
              title={t("Subjects")}
              subtitle="Curriculum groups and codes"
              leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/subjects" as never)}
            />
          ) : null}
          {caps.canViewAcademics ? (
            <ListRow
              title="Teacher Allocation"
              subtitle="Subject & class teacher assignments"
              leading={<UserCheck size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/allocations" as never)}
            />
          ) : null}
          {caps.canViewAcademics ? (
            <ListRow
              title={t("Teacher Workload")}
              subtitle="Weekly period load and assignments"
              leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/workload" as never)}
            />
          ) : null}
          {caps.canViewCurriculum ? (
            <ListRow
              title="Curriculum & Classrooms"
              subtitle="Class subjects, rooms, labs & timetable solver"
              leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/principal/academics-extended" as never)}
            />
          ) : null}
          {caps.canViewHomeworkPlans ? (
            <ListRow
              title="LMS, Homework & Courses"
              subtitle="Courses, syllabus, materials, quizzes & grading"
              leading={<GraduationCap size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(leadership)/principal/lms" as never)}
            />
          ) : null}
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Timetable")} />
        <SurfaceGroup>
          {caps.canViewTimetable ? (
            <ListRow
              title="Today's Timetable"
              subtitle="Scheduled periods across sections"
              leading={<Clock size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/timetable" as never)}
            />
          ) : null}
          {caps.canManageSubstitutes ? (
            <ListRow
              title={t("Substitutes")}
              subtitle="Cover absent teachers cleanly"
              leading={<UserCheck size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/substitutes" as never)}
            />
          ) : null}
          {caps.canViewAttendance ? (
            <ListRow
              title={t("Attendance")}
              subtitle="Student and faculty daily registers"
              leading={<CalendarCheck size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(leadership)/attendance" as never)}
            />
          ) : null}
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Examinations")} />
        <SurfaceGroup>
          {caps.canViewExams ? (
            <ListRow
              title={t("Examinations")}
              subtitle="Schedules, marks progress, report cards"
              leading={<Award size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/examinations" as never)}
            />
          ) : null}
          {caps.canViewHomeworkPlans ? (
            <ListRow
              title={t("Lesson Plans")}
              subtitle="Homework tracking and lesson reviews"
              leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/homework-plans" as never)}
            />
          ) : null}
          {caps.canViewCalendar ? (
            <ListRow
              title={t("Academic Calendar")}
              subtitle="Holidays, events, exam windows"
              leading={<Calendar size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(leadership)/calendar" as never)}
            />
          ) : null}
        </SurfaceGroup>
      </View>
    </AppScreen>
  );
}
