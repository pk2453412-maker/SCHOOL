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
import {
  PrincipalHeader,
  PrincipalScreen,
  PrincipalSectionCard,
  PrincipalSectionHeader,
} from "@/features/principal/PrincipalUi";
import { useAppLocale } from "@/localization/i18n";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";
import { usePrincipalScreenTheme } from "@/features/principal/PrincipalTheme";

export function AcademicsHubScreen({
  showBack = false,
  variant = "default",
}: {
  showBack?: boolean;
  variant?: "default" | "principal";
}) {
  const router = useRouter();
  const appTheme = useAppTheme();
  const principalTheme = usePrincipalScreenTheme();
  const { colors, spacing } = variant === "principal" ? principalTheme : appTheme;
  const { t } = useAppLocale();
  const schoolName = useAuthStore((s) => s.bootstrap?.school.name);
  const caps = useMobileCapabilities();

  const isPrincipal = variant === "principal";
  const ScreenWrapper = isPrincipal ? PrincipalScreen : AppScreen;
  const SectionHdr = isPrincipal ? PrincipalSectionHeader : SectionHeader;
  const CardGroup = isPrincipal ? PrincipalSectionCard : SurfaceGroup;
  const headerNode = isPrincipal ? (
    <PrincipalHeader title={t("Academics")} subtitle={schoolName} showBack={showBack} />
  ) : (
    <AppHeader title={t("Academics")} subtitle={schoolName} showBack={showBack} />
  );

  if (!caps.canViewAcademics && !caps.canViewExams && !caps.canViewAttendance) {
    return (
      <ScreenWrapper header={isPrincipal ? <PrincipalHeader title={t("Academics")} showBack={showBack} /> : <AppHeader title={t("Academics")} showBack={showBack} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper header={headerNode}>
      <LeadershipContextBar />

      <View style={{ gap: spacing.sm }}>
        <SectionHdr title={t("School management")} />
        <CardGroup>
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
        </CardGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHdr title={t("Timetable")} />
        <CardGroup>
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
        </CardGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHdr title={t("Examinations")} />
        <CardGroup>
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
        </CardGroup>
      </View>
    </ScreenWrapper>
  );
}
