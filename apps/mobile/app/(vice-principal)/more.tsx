import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  BarChart2,
  Bell,
  Building2,
  Calendar,
  CheckSquare,
  FileText,
  GraduationCap,
  LifeBuoy,
  LogOut,
  Megaphone,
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
import { hasVpPermission } from "@/features/vice-principal/vp-api";
import { useVpLocale } from "@/features/vice-principal/vp-locale";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function VicePrincipalMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useVpLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const env = getMobilePublicEnvironment();
  const caps = useMobileCapabilities();
  const hasEmployeeLink = Boolean(bootstrap?.workspaces.identities.employee);
  const canViewTeachers = hasVpPermission(bootstrap, "teachers.view", "employees.view");
  const canViewDepartments =
    hasVpPermission(bootstrap, "hr.view", "hr.departments.manage") || caps.canUseOperationsDesk;
  const canViewOperationalReports =
    caps.canViewReports ||
    hasVpPermission(
      bootstrap,
      "academics.reports",
      "attendance.reports",
      "school.lms.reports.view",
      "school.exams.reports.view",
    );

  const showWorkspaceButton =
    !env.brandedApp ||
    (bootstrap?.workspaces.availableRoles.length ?? 0) > 1 ||
    Boolean(bootstrap?.branch.canSwitchBranch);

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Coordination")} />
        <SurfaceGroup>
          {caps.canUseUniversalSearch ? (
            <ListRow
              title="Search"
              leading={<Search size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/search" as never)}
            />
          ) : null}
          {canViewTeachers ? (
            <ListRow
              title={t("Teachers")}
              leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(vice-principal)/teachers" as never)}
            />
          ) : null}
          {caps.canViewStudents ? (
            <ListRow
              title={t("Students")}
              leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(vice-principal)/students" as never)}
            />
          ) : null}
          {canViewDepartments ? (
            <ListRow
              title={t("Departments")}
              leading={<Building2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(vice-principal)/departments" as never)}
            />
          ) : null}
          {caps.canViewCalendar ? (
            <ListRow
              title={t("Calendar")}
              leading={<Calendar size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/calendar" as never)}
            />
          ) : null}
          {caps.canViewNotices ? (
            <ListRow
              title={t("Notices")}
              leading={<Megaphone size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/notices" as never)}
            />
          ) : null}
          {caps.canViewApprovals ? (
            <ListRow
              title={t("Tasks")}
              leading={<CheckSquare size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(vice-principal)/approvals" as never)}
            />
          ) : null}
          {canViewOperationalReports ? (
            <ListRow
              title={t("Reports")}
              leading={<BarChart2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(vice-principal)/reports" as never)}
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
          {caps.canViewSupport ? (
            <ListRow
              title={t("Support")}
              leading={<LifeBuoy size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/support" as never)}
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
