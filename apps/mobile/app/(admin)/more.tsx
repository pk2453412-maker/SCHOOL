import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CreditCard,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LifeBuoy,
  LogOut,
  Palette,
  QrCode,
  Search,
  Settings,
  Shield,
  Smartphone,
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
import { useAdminLocale } from "@/features/admin/admin-locale";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function AdminMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const env = getMobilePublicEnvironment();
  const caps = useMobileCapabilities();
  const isDevMode = __DEV__;

  const hasEmployeeLink = Boolean(bootstrap?.workspaces.identities.employee);
  const showWorkspaceButton =
    !env.brandedApp ||
    (bootstrap?.workspaces.availableRoles.length ?? 0) > 1 ||
    Boolean(bootstrap?.branch.canSwitchBranch);
  const canViewUsers = perms.has("users.view");

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <View style={{ gap: spacing.lg }}>
        {/* Reports & Tools */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Reports")} />
          <SurfaceGroup>
            {caps.canViewReports ? (
              <ListRow
                title={t("Reports")}
                subtitle="Student, academic, HR & finance reports"
                leading={<BarChart3 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(admin)/reports" as never)}
              />
            ) : null}
            {caps.canViewStudents ? (
              <ListRow
                title={t("Bulk Import & Export")}
                leading={<FileSpreadsheet size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/students/import-export" as never)}
              />
            ) : null}
            {caps.canUseUniversalSearch ? (
              <ListRow
                title={t("Universal Search")}
                leading={<Search size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/search" as never)}
              />
            ) : null}
            <ListRow
              title={t("Scan QR / Barcode")}
              leading={<QrCode size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(shared)/scanner")}
            />
            <ListRow
              title="Role workspaces"
              subtitle="Authorized desks for your assigned school roles"
              leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(admin)/role-workspace")}
            />
          </SurfaceGroup>
        </View>

        {/* School Administration */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("School Administration")} />
          <SurfaceGroup>
            {caps.canViewSetup ? (
              <ListRow
                title="Setup Readiness"
                subtitle="School onboarding checklist & remaining steps"
                leading={<Settings size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/principal/setup" as never)}
              />
            ) : null}
            <ListRow
              title={t("School Settings")}
              subtitle="Profile, branches, regional & defaults"
              leading={<Settings size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/settings" as never)}
            />
            <ListRow
              title={t("App Branding & Release")}
              subtitle="Theme colors, devices & APK status"
              leading={<Palette size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/branding" as never)}
            />
            {canViewUsers ? (
              <ListRow
                title={t("Users & Roles")}
                subtitle="School-scoped accounts & assignments"
                leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/users" as never)}
              />
            ) : null}
            <ListRow
              title={t("Subscription & Billing")}
              subtitle="Plan status, invoices & enabled modules"
              leading={<CreditCard size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/subscription" as never)}
            />
            <ListRow
              title={t("Activity Logs")}
              subtitle="Read-only school audit history"
              leading={<Activity size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(leadership)/activity" as never)}
            />
          </SurfaceGroup>
        </View>

        {/* Conditional My Workspace */}
        {hasEmployeeLink ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("My Workspace")} />
            <SurfaceGroup>
              <ListRow title={t("My Attendance")} leading={<Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(employee)/attendance" as never)} />
              <ListRow title={t("My Leave")} leading={<Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(employee)/leave" as never)} />
              <ListRow title={t("My Payslips")} leading={<GraduationCap size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(employee)/payslips" as never)} />
              <ListRow title={t("My Documents")} leading={<FileText size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron showDivider={false} onPress={() => router.push("/(employee)/documents" as never)} />
            </SurfaceGroup>
          </View>
        ) : null}

        {/* Account & Support */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Account")} />
          <SurfaceGroup>
            <ListRow
              title={t("Notifications")}
              leading={<Bell size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(shared)/notifications")}
            />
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
              showDivider={isDevMode}
              onPress={() => router.push("/(shared)/settings")}
            />
            {isDevMode ? (
              <ListRow
                title={t("Developer Diagnostics")}
                leading={<Smartphone size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(shared)/dev-diagnostics")}
              />
            ) : null}
          </SurfaceGroup>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Session")} />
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
      </View>
    </AppScreen>
  );
}
