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
import { useVpLocale } from "@/features/vice-principal/vp-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function VicePrincipalAcademicsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useVpLocale();
  const schoolName = useAuthStore((s) => s.bootstrap?.school.name);
  const caps = useMobileCapabilities();

  if (!caps.canViewAcademics && !caps.canViewTimetable && !caps.canViewExams) {
    return (
      <AppScreen header={<AppHeader title={t("Academics")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen header={<AppHeader title={t("Academics")} subtitle={schoolName} />}>
      <LeadershipContextBar />

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Academic Snapshot")} />
        <SurfaceGroup>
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
              subtitle="Curriculum subject list"
              leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/subjects" as never)}
            />
          ) : null}
          {caps.canViewAcademics ? (
            <ListRow
              title={t("Teacher Allocation")}
              subtitle="Subject & class teacher assignments"
              leading={<UserCheck size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/allocations" as never)}
            />
          ) : null}
          {caps.canViewAcademics ? (
            <ListRow
              title={t("Teacher Workload")}
              subtitle="Weekly period load balance"
              leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(leadership)/academics/workload" as never)}
            />
          ) : null}
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Timetable")} />
        <SurfaceGroup>
          {caps.canViewTimetable ? (
            <ListRow
              title={t("Today's Timetable")}
              subtitle="Scheduled periods across sections"
              leading={<Clock size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/timetable" as never)}
            />
          ) : null}
          {caps.canManageSubstitutes ? (
            <ListRow
              title={t("Substitutions")}
              subtitle="Cover absent teachers cleanly"
              leading={<UserCheck size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(vice-principal)/substitutions" as never)}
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
          {caps.canViewHomeworkPlans || caps.canViewAcademics ? (
            <ListRow
              title={t("Syllabus Progress")}
              subtitle="Session curriculum completion"
              leading={<BookOpen size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(vice-principal)/syllabus" as never)}
            />
          ) : null}
          {caps.canViewHomeworkPlans ? (
            <ListRow
              title={t("Lesson Plans")}
              subtitle="Homework monitoring & lesson reviews"
              leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics/homework-plans" as never)}
            />
          ) : null}
          {caps.canViewExams ? (
            <ListRow
              title={t("Exam Coordination")}
              subtitle="Schedules & invigilation duties"
              leading={<Award size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(vice-principal)/exams" as never)}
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
