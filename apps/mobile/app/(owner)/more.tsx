import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Activity,
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  CreditCard,
  FileBadge2,
  Globe,
  HelpCircle,
  LogOut,
  Megaphone,
  Package,
  RefreshCw,
  Settings,
  Shield,
  UserPlus,
  Users,
} from "lucide-react-native";
import {
  AppHeader,
  AppScreen,
  AppText,
  ICON_STROKE_WIDTH,
  ListRow,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { useOwnerLocale } from "@/features/owner/owner-locale";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function OwnerMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useOwnerLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const caps = useMobileCapabilities();
  const brandedApp = getMobilePublicEnvironment().brandedApp;
  const canSwitchWorkspace = (bootstrap?.workspaces.availableRoles.length ?? 0) > 1;
  const hasEmployeeLink = Boolean(bootstrap?.workspaces.identities.employee);
  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const canViewHr = perms.has("hr.reports.view");
  const canViewPayroll = perms.has("payroll.view") || perms.has("school.payroll.view");
  const canViewWebsite = perms.has("school.website.view");
  const canViewActivity = perms.has("school.activity.view") || perms.has("audit_logs.view");
  const canViewBilling = perms.has("school.billing.view");

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.xs }}>
          <AppText variant="micro" tone="secondary">
            {t("School Operations").toUpperCase()}
          </AppText>
          <SurfaceGroup>
            {caps.canViewAcademics ? (
              <ListRow title={t("Academics")} leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(leadership)/academics" as never)} />
            ) : null}
            {caps.canViewPeople ? (
              <ListRow title={t("Students & Directory")} leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(admin)/people" as never)} />
            ) : null}
            {caps.canViewAdmissions ? (
              <ListRow title={t("Admissions")} leading={<UserPlus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(leadership)/admissions" as never)} />
            ) : null}
            {canViewHr ? (
              <ListRow title={t("Employees & HR")} leading={<Briefcase size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(leadership)/hr" as never)} />
            ) : null}
            {canViewPayroll ? (
              <ListRow title={t("Payroll")} leading={<CreditCard size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(leadership)/payroll" as never)} />
            ) : null}
            {caps.canViewExams ? (
              <ListRow title={t("Examinations")} leading={<Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(leadership)/examinations" as never)} />
            ) : null}
            {caps.canUseOperationsDesk ? (
              <ListRow title={t("Campus Operations")} leading={<Building2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(leadership)/operations" as never)} />
            ) : null}
            {caps.canViewApprovals ? (
              <ListRow title={t("Approvals")} leading={<CheckSquare size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(admin)/approvals" as never)} />
            ) : null}
            {caps.canViewNotices ? (
              <ListRow title={t("Announcements")} leading={<Megaphone size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(leadership)/notices" as never)} />
            ) : null}
            {caps.canViewCalendar ? (
              <ListRow title={t("Calendar")} leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(leadership)/calendar" as never)} />
            ) : null}
            {canViewWebsite ? (
              <ListRow title={t("School Website")} leading={<Globe size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(leadership)/website" as never)} />
            ) : null}
            {canViewActivity ? (
              <ListRow title={t("Activity History")} leading={<Activity size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(owner)/activity" as never)} />
            ) : null}
            {canViewBilling ? (
              <ListRow title={t("Subscription & Plan")} leading={<CreditCard size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron showDivider={caps.canViewSetup} onPress={() => router.push("/(owner)/subscription" as never)} />
            ) : null}
            {caps.canViewSetup ? (
              <ListRow title="Setup Readiness" leading={<Settings size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />} showChevron showDivider={false} onPress={() => router.push("/(leadership)/principal/setup" as never)} />
            ) : null}
          </SurfaceGroup>
        </View>

        {hasEmployeeLink ? (
          <View style={{ gap: spacing.xs }}>
            <AppText variant="micro" tone="secondary">
              {t("My Workspace").toUpperCase()}
            </AppText>
            <SurfaceGroup>
              <ListRow title={t("My Attendance")} leading={<Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(employee)/attendance" as never)} />
              <ListRow title={t("My Leave")} leading={<Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(employee)/leave" as never)} />
              <ListRow title={t("My Payslips")} leading={<Briefcase size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(employee)/payslips" as never)} />
              <ListRow title={t("My Documents")} leading={<FileBadge2 size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(employee)/documents" as never)} />
              <ListRow title={t("My Assets")} leading={<Package size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron showDivider={false} onPress={() => router.push("/(employee)/assets" as never)} />
            </SurfaceGroup>
            <AppText variant="micro" tone="secondary">
              {t("Personal employee services stay separate from executive school controls.")}
            </AppText>
          </View>
        ) : null}

        <SurfaceGroup>
          {canSwitchWorkspace ? (
            <ListRow title={t("Switch Workspace")} leading={<RefreshCw size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(workspace)/select" as never)} />
          ) : null}
          <ListRow title={t("Notifications")} leading={<Bell size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(shared)/notifications" as never)} />
          <ListRow title={t("Settings")} leading={<Settings size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(shared)/settings" as never)} />
          <ListRow title={t("Security")} leading={<Shield size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(shared)/security" as never)} />
          <ListRow title={t("Help & Support")} leading={<HelpCircle size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(shared)/requests" as never)} />
          <ListRow
            title={t("Sign out")}
            leading={<LogOut size={17} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
            showDivider={false}
            onPress={() =>
              void performSecureLogout({
                clearSchoolSelection: !brandedApp,
                onNavigate: (fallback?: string) =>
                  router.replace((fallback ?? getFallbackRouteForUnauthenticated()) as never),
              })
            }
          />
        </SurfaceGroup>
      </View>
    </AppScreen>
  );
}
