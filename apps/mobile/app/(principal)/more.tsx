import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Award,
  BarChart2,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CreditCard,
  FileText,
  GraduationCap,
  LifeBuoy,
  LogOut,
  Megaphone,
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
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function PrincipalMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = usePrincipalLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const env = getMobilePublicEnvironment();
  const caps = useMobileCapabilities();
  const isDevMode = __DEV__;
  const hasEmployeeLink = Boolean(bootstrap?.workspaces.identities.employee);

  const showWorkspaceButton =
    !env.brandedApp ||
    (bootstrap?.workspaces.availableRoles.length ?? 0) > 1 ||
    Boolean(bootstrap?.branch.canSwitchBranch);

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      {(caps.canViewStudents || caps.canViewEmployees || caps.canViewAdmissions || caps.canUseUniversalSearch) ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("School management")} />
          <SurfaceGroup>
            {caps.canUseUniversalSearch ? (
              <ListRow
                title={t("Universal Search")}
                leading={<Search size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/search" as never)}
              />
            ) : null}
            {caps.canViewStudents ? (
              <ListRow
                title={t("Students")}
                leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/search?category=STUDENT" as never)}
              />
            ) : null}
            {caps.canViewEmployees ? (
              <ListRow
                title="Faculty & Staff"
                leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/search?category=EMPLOYEE" as never)}
              />
            ) : null}
            {caps.canViewAdmissions ? (
              <ListRow
                title={t("Admissions")}
                leading={<FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(leadership)/admissions" as never)}
              />
            ) : null}
          </SurfaceGroup>
        </View>
      ) : null}

      {(caps.canViewNotices || caps.canViewCalendar) ? (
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
      ) : null}

      {(caps.canViewExams || caps.canGenerateDocuments || caps.canUseOperationsDesk || caps.canViewReports || caps.canViewAcademics) ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Reports")} />
          <SurfaceGroup>
            {caps.canViewReports ? (
              <ListRow
                title={t("Reports")}
                leading={<BarChart2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(principal)/reports" as never)}
              />
            ) : null}
            {caps.canViewAcademics || caps.canViewHomeworkPlans ? (
              <ListRow
                title={t("Syllabus Progress")}
                leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(principal)/syllabus" as never)}
              />
            ) : null}
            {caps.canViewExams ? (
              <ListRow
                title={t("Report Cards")}
                leading={<Award size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/examinations" as never)}
              />
            ) : null}
            {caps.canGenerateDocuments ? (
              <ListRow
                title={t("ID Cards & Certificates")}
                leading={<CreditCard size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/documents" as never)}
              />
            ) : null}
            {caps.canUseOperationsDesk ? (
              <ListRow
                title={t("Campus Operations")}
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
      ) : null}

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
