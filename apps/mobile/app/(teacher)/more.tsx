import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  ListChecks,
  LogOut,
  Megaphone,
  MessageCircle,
  NotebookPen,
  QrCode,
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
import { canUseLibraryDesk } from "@/features/workspace/role-routes";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function TeacherMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const caps = useMobileCapabilities();
  const brandedApp = getMobilePublicEnvironment().brandedApp;

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <View style={{ gap: spacing.sm }}>
        {canUseLibraryDesk(bootstrap) && (
          <SurfaceGroup>
            <ListRow
              title={t("Library")}
              leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(librarian)")}
            />
          </SurfaceGroup>
        )}
        <SectionHeader title={t("Teaching & Academics")} />
        <SurfaceGroup>
          <ListRow
            title={t("Teaching Schedule")}
            leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/schedule")}
          />
          <ListRow
            title={t("Student Directory")}
            leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/students")}
          />
          <ListRow
            title={t("Homework & Review")}
            leading={<ClipboardCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/homework")}
          />
          <ListRow
            title={t("Learning Materials")}
            leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/materials")}
          />
          <ListRow
            title={t("Lesson Plans")}
            leading={<NotebookPen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/lesson-plans")}
          />
          <ListRow
            title={t("Syllabus Progress")}
            leading={<ListChecks size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/syllabus")}
          />
          <ListRow
            title={t("Examinations")}
            leading={<GraduationCap size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/examinations")}
          />
          <ListRow
            title={t("Marks Entry")}
            leading={<FileSpreadsheet size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/marks")}
          />
          <ListRow
            title={t("Online Assessments")}
            leading={<FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/quizzes")}
          />
          <ListRow
            title={t("Academic Analytics")}
            leading={<BarChart3 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(teacher)/analytics")}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Communication & Homeroom")} />
        <SurfaceGroup>
          {caps.isClassTeacherProfile ? (
            <ListRow
              title={t("Class Teacher Workspace")}
              leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(teacher)/class-teacher")}
            />
          ) : null}
          <ListRow
            title={t("Class Announcements")}
            leading={<Megaphone size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/announcements")}
          />
          <ListRow
            title={t("Parent Messages")}
            leading={<MessageCircle size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/messages")}
          />
          <ListRow
            title={t("PTM Meetings")}
            leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/meetings")}
          />
          <ListRow
            title={t("Search")}
            leading={<Search size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(teacher)/search")}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Personal & HR")} />
        <SurfaceGroup>
          <ListRow
            title={t("Personal Attendance, Leave & Payslips")}
            leading={<Briefcase size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(employee)")}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Account")} />
        <SurfaceGroup>
          {!brandedApp || (bootstrap?.workspaces.availableRoles.length ?? 0) > 1 ? (
            <ListRow
              title={t("Workspaces & Context")}
              leading={<Building2 size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(workspace)/select")}
            />
          ) : null}
          <ListRow
            title={t("Notifications")}
            leading={<Bell size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/notifications")}
          />
          <ListRow
            title={t("Offline Queue")}
            leading={<Layers size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/offline-queue")}
          />
          <ListRow
            title={t("Scan QR / Barcode")}
            leading={<QrCode size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/scanner")}
          />
          <ListRow
            title={t("Profile & Preferences")}
            leading={<Settings size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/settings")}
          />
          <ListRow
            title={t("Security")}
            leading={<Shield size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/security")}
          />
          <ListRow
            title={t("Help & Support")}
            leading={<HelpCircle size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/requests")}
          />
          <ListRow
            title={t("Sign out")}
            leading={<LogOut size={17} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
            showDivider={false}
            onPress={() =>
              void performSecureLogout({
                clearSchoolSelection: !brandedApp,
                onNavigate: (fallback) =>
                  router.replace((fallback ?? getFallbackRouteForUnauthenticated()) as never),
              })
            }
          />
        </SurfaceGroup>
      </View>
    </AppScreen>
  );
}
