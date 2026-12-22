import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  BarChart2,
  Bell,
  Building2,
  Calendar,
  CheckSquare,
  LogOut,
  PackageSearch,
  Search,
  Settings,
  Shield,
  ShieldAlert,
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
import { hasReceptionPermission } from "@/features/receptionist/receptionist-api";
import { useReceptionistLocale } from "@/features/receptionist/receptionist-locale";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function ReceptionistMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useReceptionistLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const env = getMobilePublicEnvironment();
  const caps = useMobileCapabilities();
  const hasEmployeeLink = Boolean(bootstrap?.workspaces.identities.employee);

  const canVisitors = hasReceptionPermission(bootstrap, "visitors.view", "visitors.create");
  const canSearch = hasReceptionPermission(bootstrap, "school.search.use");
  const canCalendar = caps.canViewCalendar || hasReceptionPermission(bootstrap, "school.calendar.view");
  const canTasks = caps.canViewApprovals;

  const showWorkspaceButton =
    !env.brandedApp ||
    (bootstrap?.workspaces.availableRoles.length ?? 0) > 1 ||
    Boolean(bootstrap?.branch.canSwitchBranch);

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Front Desk")} />
        <SurfaceGroup>
          {canVisitors ? (
            <ListRow
              title={t("Student Early Departure")}
              subtitle="Guardian-consented release & ID verification"
              leading={<ShieldAlert size={18} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(receptionist)/pickup-releases" as never)}
            />
          ) : null}
          {canVisitors ? (
            <ListRow
              title={t("Lost & Found")}
              subtitle="Found property register & verified claims"
              leading={<PackageSearch size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(receptionist)/lost-found" as never)}
            />
          ) : null}
          {canSearch || canVisitors ? (
            <ListRow
              title={t("Reception Directory")}
              subtitle="Active hosts & authorized school lookup"
              leading={<Search size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(receptionist)/directory" as never)}
            />
          ) : null}
          {canCalendar ? (
            <ListRow
              title={t("Academic Calendar")}
              leading={<Calendar size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/calendar" as never)}
            />
          ) : null}
          {canTasks ? (
            <ListRow
              title={t("Tasks")}
              leading={<CheckSquare size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/approvals" as never)}
            />
          ) : null}
          <ListRow
            title={t("Daily Operations")}
            leading={<BarChart2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(receptionist)/reports" as never)}
          />
        </SurfaceGroup>
      </View>

      {hasEmployeeLink ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("My Workspace")} />
          <SurfaceGroup>
            <ListRow
              title={t("My Profile")}
              leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/profile" as never)}
            />
            <ListRow
              title={t("My Attendance")}
              leading={<Calendar size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/attendance" as never)}
            />
            <ListRow
              title={t("My Leave")}
              leading={<CheckSquare size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={caps.canViewTeacherPayroll}
              onPress={() => router.push("/(employee)/leave" as never)}
            />
            {caps.canViewTeacherPayroll ? (
              <ListRow
                title={t("My Payslips")}
                leading={<BarChart2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(employee)/payslips" as never)}
              />
            ) : null}
          </SurfaceGroup>
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Settings")} />
        <SurfaceGroup>
          <ListRow
            title={t("Notifications")}
            leading={<Bell size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/notifications" as never)}
          />
          {showWorkspaceButton ? (
            <ListRow
              title={t("Workspaces & Context")}
              leading={<Building2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(workspace)/select" as never)}
            />
          ) : null}
          <ListRow
            title={t("Security")}
            leading={<Shield size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/security" as never)}
          />
          <ListRow
            title={t("Settings")}
            leading={<Settings size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/settings" as never)}
          />
          <ListRow
            title={t("Sign out")}
            leading={<LogOut size={18} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
            destructive
            showDivider={false}
            onPress={() => {
              void performSecureLogout().then(() => router.replace(getFallbackRouteForUnauthenticated()));
            }}
          />
        </SurfaceGroup>
      </View>
    </AppScreen>
  );
}
