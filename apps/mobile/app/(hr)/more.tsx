import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  FileBadge2,
  FileSpreadsheet,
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
import { useHrLocale } from "@/features/hr/hr-locale";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function HrMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useHrLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const brandedApp = getMobilePublicEnvironment().brandedApp;
  const canSwitchWorkspace = (bootstrap?.workspaces.availableRoles.length ?? 0) > 1;

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={t("HR Desk")} />}>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.xs }}>
          <AppText variant="micro" tone="secondary">
            {t("HR Operations").toUpperCase()}
          </AppText>
          <SurfaceGroup>
            <ListRow
              title={t("Departments & Designations")}
              leading={<Building2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(hr)/departments" as never)}
            />
            <ListRow
              title={t("Organization Chart")}
              leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(hr)/org-chart" as never)}
            />
            <ListRow
              title={t("Shift Management")}
              leading={<CalendarClock size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(hr)/shifts" as never)}
            />
            <ListRow
              title={t("Leave Management")}
              leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(hr)/leave" as never)}
            />
            <ListRow
              title={t("Payroll")}
              leading={<Briefcase size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/payroll" as never)}
            />
            <ListRow
              title={t("Onboarding")}
              leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/hr-onboarding" as never)}
            />
            <ListRow
              title={t("Recruitment")}
              leading={<UserPlus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/hr-recruitment" as never)}
            />
            <ListRow
              title={t("Documents & ID Cards")}
              leading={<FileBadge2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(hr)/documents" as never)}
            />
            <ListRow
              title={t("Employee Assets")}
              leading={<Package size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(hr)/assets" as never)}
            />
            <ListRow
              title={t("HR Reports & Analytics")}
              leading={<BarChart3 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(hr)/reports" as never)}
            />
            <ListRow
              title={t("Staff Notices")}
              leading={<Megaphone size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(leadership)/notices" as never)}
            />
          </SurfaceGroup>
        </View>

        <View style={{ gap: spacing.xs }}>
          <AppText variant="micro" tone="secondary">
            {t("Employee Services").toUpperCase()}
          </AppText>
          <SurfaceGroup>
            <ListRow
              title={t("My Attendance")}
              leading={<Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/attendance" as never)}
            />
            <ListRow
              title={t("My Leave")}
              leading={<FileSpreadsheet size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/leave" as never)}
            />
            <ListRow
              title={t("My Payslips")}
              leading={<Briefcase size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/payslips" as never)}
            />
            <ListRow
              title={t("My Documents")}
              leading={<FileBadge2 size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/documents" as never)}
            />
            <ListRow
              title={t("My Assets")}
              leading={<Package size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(employee)/assets" as never)}
            />
          </SurfaceGroup>
          <AppText variant="micro" tone="secondary">
            {t("Personal employee records remain separate from HR administration.")}
          </AppText>
        </View>

        <SurfaceGroup>
          {canSwitchWorkspace ? (
            <ListRow
              title={t("Switch Workspace")}
              leading={<RefreshCw size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(workspace)/select" as never)}
            />
          ) : null}
          <ListRow
            title={t("Notifications")}
            leading={<Bell size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/notifications" as never)}
          />
          <ListRow
            title={t("My Profile & Preferences")}
            leading={<Settings size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/settings" as never)}
          />
          <ListRow
            title={t("Security")}
            leading={<Shield size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/security" as never)}
          />
          <ListRow
            title={t("Help & Support")}
            leading={<HelpCircle size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/requests" as never)}
          />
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
