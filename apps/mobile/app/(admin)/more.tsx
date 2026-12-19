import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck,
  CreditCard,
  FileText,
  GraduationCap,
  IndianRupee,
  LifeBuoy,
  LogOut,
  Megaphone,
  QrCode,
  Receipt,
  Search,
  Settings,
  Shield,
  Smartphone,
  UserPlus,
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
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function AdminMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const env = getMobilePublicEnvironment();
  const caps = useMobileCapabilities();
  const isDevMode = __DEV__;

  const showWorkspaceButton =
    !env.brandedApp ||
    (bootstrap?.workspaces.availableRoles.length ?? 0) > 1 ||
    Boolean(bootstrap?.branch.canSwitchBranch);

  const showFinanceSection =
    caps.canViewFinanceDashboard || caps.canCollectFees || caps.canManageExpenses;

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("School management")} />
        <SurfaceGroup>
          {bootstrap?.capabilities.permissions.includes("hr.reports.view") ? (
            <ListRow
              title={t("Workforce reports")}
              leading={<Briefcase size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/hr")}
            />
          ) : null}
          {bootstrap?.capabilities.permissions.includes("hr.onboarding.manage") ? (
            <ListRow
              title="Employee onboarding"
              leading={<UserPlus size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/hr-onboarding" as never)}
            />
          ) : null}
          {bootstrap?.capabilities.permissions.includes("hr.recruitment.view") ? (
            <ListRow
              title="Recruitment"
              leading={<Briefcase size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/hr-recruitment" as never)}
            />
          ) : null}
          {(bootstrap?.capabilities.permissions.includes("payroll.view") || bootstrap?.capabilities.permissions.includes("school.payroll.view")) ? (
            <ListRow
              title="Payroll"
              leading={<IndianRupee size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/payroll" as never)}
            />
          ) : null}
          {bootstrap?.capabilities.permissions.includes("school.website.view") ? (
            <ListRow
              title="School website"
              leading={<Building2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/website" as never)}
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
            title="Role workspaces"
            subtitle="Authorized desks for your assigned school roles"
            leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(admin)/role-workspace")}
          />
          {caps.canViewAdmissions ? (
            <ListRow
              title={t("Admissions")}
              leading={<UserPlus size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/admissions" as never)}
            />
          ) : null}
          {caps.canViewAdmissions || bootstrap?.capabilities.permissions.includes("school.admission_enquiries.view") ? (
            <ListRow
              title="Admission enquiries"
              leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/admissions/enquiries" as never)}
            />
          ) : null}
          {caps.canViewGuardians ? (
            <ListRow
              title={t("Guardians")}
              leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/guardians" as never)}
            />
          ) : null}
          {caps.canViewAttendance ? (
            <ListRow
              title={t("Attendance")}
              leading={<CalendarCheck size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/attendance" as never)}
            />
          ) : null}
          {caps.canViewAcademics ? (
            <ListRow
              title={t("Academics")}
              leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/academics" as never)}
            />
          ) : null}
          {caps.canViewExams ? (
            <ListRow
              title={t("Examinations")}
              leading={<Award size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(leadership)/examinations" as never)}
            />
          ) : null}
        </SurfaceGroup>
      </View>

      {showFinanceSection ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Finance")} />
          <SurfaceGroup>
            {caps.canViewFinanceDashboard ? (
              <ListRow
                title="Finance Overview"
                leading={<IndianRupee size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/finance" as never)}
              />
            ) : null}
            {caps.canCollectFees ? (
              <ListRow
                title={t("Fee Collection")}
                leading={<Receipt size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/finance/collect" as never)}
              />
            ) : null}
            {caps.canManageExpenses ? (
              <ListRow
                title={t("Expenses")}
                leading={<FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(leadership)/finance/expenses" as never)}
              />
            ) : null}
            <ListRow
              title="Financial reports"
              leading={<BarChart3 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/finance/reports" as never)}
            />
          </SurfaceGroup>
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Operations")} />
        <SurfaceGroup>
          {caps.canUseOperationsDesk ? (
            <ListRow
              title={t("Campus Operations")}
              subtitle="Library, Transport, Hostel, Inventory"
              leading={<Briefcase size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/operations" as never)}
            />
          ) : null}
          <ListRow
            title={t("Scan QR / Barcode")}
            leading={<QrCode size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(shared)/scanner")}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Communication")} />
        <SurfaceGroup>
          {caps.canViewNotices ? (
            <ListRow
              title={t("Notices")}
              leading={<Megaphone size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/notices" as never)}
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
          <ListRow
            title={t("Notifications")}
            leading={<Bell size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(shared)/notifications")}
          />
        </SurfaceGroup>
      </View>

      {(caps.canGenerateDocuments || caps.canViewExams) ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Documents")} />
          <SurfaceGroup>
            {caps.canGenerateDocuments ? (
              <ListRow
                title={t("ID Cards & Certificates")}
                leading={<CreditCard size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/documents" as never)}
              />
            ) : null}
            {caps.canViewExams ? (
              <ListRow
                title={t("Report Cards")}
                leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(leadership)/examinations" as never)}
              />
            ) : null}
          </SurfaceGroup>
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Account")} />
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
    </AppScreen>
  );
}
