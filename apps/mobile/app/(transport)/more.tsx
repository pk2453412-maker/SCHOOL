import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  CreditCard,
  FileText,
  LogOut,
  Moon,
  Route,
  Settings,
  Shield,
  Sun,
  Users,
  Wrench,
} from "lucide-react-native";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  AppButton,
  AppScreen,
  AppText,
  ICON_STROKE_WIDTH,
  ListRow,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { hasTransportPermission } from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";

export default function TransportMoreScreen() {
  const router = useRouter();
  const { colors, spacing, scheme } = useAppTheme();
  const { t, language } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const env = getMobilePublicEnvironment();
  const caps = useMobileCapabilities();
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);

  const hasEmployeeIdentity = Boolean(bootstrap?.workspaces.identities.employee);
  const canCalendar = caps.canViewCalendar || hasTransportPermission(bootstrap, "school.calendar.view");
  const canPayroll = caps.canViewTeacherPayroll || hasTransportPermission(bootstrap, "payroll.view", "school.payroll.view");
  const showWorkspaceButton =
    !env.brandedApp ||
    (bootstrap?.workspaces.availableRoles.length ?? 0) > 1 ||
    Boolean(bootstrap?.branch.canSwitchBranch);

  return (
    <AppScreen
      header={
        <ScreenHeader
          title={t("More")}
          subtitle={bootstrap?.user.fullName ?? t("Transport Command")}
        />
      }
    >
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Fleet Operations Modules" />
          <SurfaceGroup>
            <ListRow
              title={t("Routes")}
              subtitle="Route versions, ordered stops & vehicle swap"
              leading={<Route size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(transport)/routes" as never)}
            />
            <ListRow
              title={t("Student Allocation")}
              subtitle="Search eligible students, stops, seat capacity"
              leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(transport)/allocations" as never)}
            />
            <ListRow
              title={t("Drivers & Attendants")}
              subtitle="Duty schedule, approved leave, licence expiry"
              leading={<Briefcase size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(transport)/drivers" as never)}
            />
            <ListRow
              title={t("Maintenance & Fuel")}
              subtitle="Log service/fuel expenses & odometer updates"
              leading={<Wrench size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(transport)/maintenance-fuel" as never)}
            />
            <ListRow
              title={t("Complaints & Alerts")}
              subtitle="Breakdowns, parent requests, fee visibility"
              leading={<AlertTriangle size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(transport)/complaints-alerts" as never)}
            />
            <ListRow
              title={t("Reports & Export")}
              subtitle="Route lists, trip history, CSV export"
              leading={<FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(transport)/reports" as never)}
            />
          </SurfaceGroup>
        </View>

        {hasEmployeeIdentity ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("My Workspace")} />
            <SurfaceGroup>
              <ListRow
                title="My Profile"
                leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/profile" as never)}
              />
              <ListRow
                title="My Attendance & Leave"
                leading={<Briefcase size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={canPayroll}
                onPress={() => router.push("/(employee)/attendance" as never)}
              />
              {canPayroll ? (
                <ListRow
                  title="My Payslips"
                  leading={<CreditCard size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(employee)/payslips" as never)}
                />
              ) : null}
            </SurfaceGroup>
          </View>
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="School & Settings" />
          <SurfaceGroup>
            {canCalendar ? (
              <ListRow
                title={t("School Calendar")}
                leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/calendar" as never)}
              />
            ) : null}
            <ListRow
              title={t("Notifications")}
              leading={<Bell size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(shared)/notifications" as never)}
            />
            {showWorkspaceButton ? (
              <ListRow
                title="Workspaces & Context"
                leading={<Building2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(workspace)/select" as never)}
              />
            ) : null}
            <ListRow
              title="Security"
              leading={<Shield size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(shared)/security" as never)}
            />
            <ListRow
              title={t("Settings")}
              leading={<Settings size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(shared)/settings" as never)}
            />
            <ListRow
              title={t("Sign Out")}
              leading={<LogOut size={17} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
              destructive
              showDivider={false}
              onPress={() => {
                void performSecureLogout().then(() =>
                  router.replace(getFallbackRouteForUnauthenticated()),
                );
              }}
            />
          </SurfaceGroup>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <AppButton
              label={language === "hi" ? "Switch to English" : "हिंदी में बदलें"}
              compact
              variant="outline"
              onPress={() => setLanguage(language === "hi" ? "en" : "hi")}
            />
            <AppButton
              label={scheme === "dark" ? "Light Mode" : "Dark Mode"}
              compact
              variant="outline"
              icon={
                scheme === "dark" ? (
                  <Sun size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                ) : (
                  <Moon size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                )
              }
              onPress={() => setThemeMode(scheme === "dark" ? "light" : "dark")}
            />
          </View>
        </View>

        <AppText variant="micro" tone="secondary">
          {bootstrap?.school.name} • {bootstrap?.branch.currentBranch?.name ?? "All Branches"}
        </AppText>
      </View>
    </AppScreen>
  );
}
