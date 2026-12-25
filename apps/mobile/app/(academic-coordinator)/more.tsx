import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Award,
  BarChart2,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CheckSquare,
  FileText,
  HelpCircle,
  Layers,
  LogOut,
  Search,
  Settings,
  Shield,
  Users,
} from "lucide-react-native";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  AppHeader,
  AppScreen,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { hasCoordPermission } from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function AcademicCoordinatorMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useCoordinatorLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const env = getMobilePublicEnvironment();
  const caps = useMobileCapabilities();
  const hasEmployeeLink = Boolean(bootstrap?.workspaces.identities.employee);

  const canManageQuestions = hasCoordPermission(
    bootstrap,
    "school.lms.questions.manage",
    "school.lms.quizzes.create",
    "school.lms.view",
  );
  const canAcademicReports =
    caps.canViewReports ||
    hasCoordPermission(
      bootstrap,
      "academics.reports",
      "school.lms.reports.view",
      "attendance.reports",
      "school.exams.reports.view",
    );

  const showWorkspaceButton =
    !env.brandedApp ||
    (bootstrap?.workspaces.availableRoles.length ?? 0) > 1 ||
    Boolean(bootstrap?.branch.canSwitchBranch);

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Academics")} />
        <SurfaceGroup>
          {caps.canUseUniversalSearch ? (
            <ListRow
              title="Search"
              leading={<Search size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/search" as never)}
            />
          ) : null}
          {caps.canViewTimetable ? (
            <ListRow
              title={t("Timetable Master")}
              leading={<Layers size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(academic-coordinator)/timetables" as never)}
            />
          ) : null}
          {caps.canViewHomeworkPlans ? (
            <ListRow
              title={t("Lesson Plan Review")}
              leading={<CheckSquare size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(academic-coordinator)/lesson-plans" as never)}
            />
          ) : null}
          <ListRow
            title={t("LMS & Resources")}
            leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(academic-coordinator)/lms-resources" as never)}
          />
          {canManageQuestions ? (
            <ListRow
              title={t("Question Bank & Quizzes")}
              leading={<HelpCircle size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(academic-coordinator)/question-bank" as never)}
            />
          ) : null}
          {caps.canViewExams ? (
            <ListRow
              title={t("Examinations")}
              leading={<Award size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/examinations" as never)}
            />
          ) : null}
          {caps.canViewCalendar ? (
            <ListRow
              title={t("Academic Calendar")}
              leading={<Calendar size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/calendar" as never)}
            />
          ) : null}
          {canAcademicReports ? (
            <ListRow
              title={t("Reports")}
              leading={<BarChart2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(academic-coordinator)/reports" as never)}
            />
          ) : null}
          {caps.canViewAttendance ? (
            <ListRow
              title={t("Attendance")}
              leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/attendance" as never)}
            />
          ) : null}
          {caps.canViewApprovals || caps.canViewLeaveApprovals ? (
            <ListRow
              title={t("Approvals")}
              leading={<CheckSquare size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/approvals" as never)}
            />
          ) : null}
          {caps.canViewTasks ? (
            <ListRow
              title={t("Tasks")}
              leading={<FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/principal/tasks" as never)}
            />
          ) : null}
          <ListRow
            title={t("Notifications")}
            leading={<Bell size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(shared)/notifications")}
          />
        </SurfaceGroup>
      </View>

      {hasEmployeeLink ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("My Workspace")} />
          <SurfaceGroup>
            <ListRow
              title={t("My Profile")}
              leading={<Users size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/profile" as never)}
            />
            <ListRow
              title={t("My Attendance")}
              leading={<Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/attendance" as never)}
            />
            <ListRow
              title={t("My Leave")}
              leading={<Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/leave" as never)}
            />
            {caps.canViewTeacherPayroll ? (
              <ListRow
                title={t("My Payslips")}
                leading={<FileText size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/payslips" as never)}
              />
            ) : null}
            <ListRow
              title={t("My Documents")}
              leading={<FileText size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/documents" as never)}
            />
            <ListRow
              title={t("My Tasks")}
              leading={<CheckSquare size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(employee)/tasks" as never)}
            />
          </SurfaceGroup>
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Account" />
        <SurfaceGroup>
          {showWorkspaceButton ? (
            <ListRow
              title={t("Workspaces & Context")}
              leading={<Building2 size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(workspace)/select")}
            />
          ) : null}
          <ListRow
            title={t("Security")}
            leading={<Shield size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/security")}
          />
          <ListRow
            title={t("Settings")}
            leading={<Settings size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(shared)/settings")}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Session" />
        <SurfaceGroup>
          <ListRow
            title={t("Sign out")}
            destructive
            leading={<LogOut size={18} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
            showDivider={false}
            onPress={async () => {
              await performSecureLogout();
              router.replace(getFallbackRouteForUnauthenticated());
            }}
          />
        </SurfaceGroup>
      </View>
    </AppScreen>
  );
}
