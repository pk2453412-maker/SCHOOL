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
import {canUseLibraryDesk} from "@/features/workspace/role-routes";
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

  const academicItems = [
    {
      key: "schedule",
      title: t("Teaching Schedule"),
      icon: <Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/schedule",
      visible: true,
    },
    {
      key: "calendar",
      title: t("Academic Calendar"),
      icon: <Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/calendar",
      visible: true,
    },
    {
      key: "students",
      title: t("Student Directory"),
      icon: <Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/students",
      visible: true,
    },
    {
      key: "homework",
      title: t("Homework & Review"),
      icon: <ClipboardCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/homework",
      visible: caps.canManageTeacherHomework || caps.canGradeTeacherSubmissions,
    },
    {
      key: "reviews",
      title: t("Review Submissions"),
      icon: <ClipboardCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/submission-review",
      visible: caps.canGradeTeacherSubmissions,
    },
    {
      key: "materials",
      title: t("Learning Materials"),
      icon: <BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/materials",
      visible: caps.canManageTeacherLms,
    },
    {
      key: "lesson-plans",
      title: t("Lesson Plans"),
      icon: <NotebookPen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/lesson-plans",
      visible: caps.canManageLessonPlans,
    },
    {
      key: "syllabus",
      title: t("Syllabus Progress"),
      icon: <ListChecks size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/syllabus",
      visible: caps.canManageTeacherLms,
    },
    {
      key: "examinations",
      title: t("Examinations"),
      icon: <GraduationCap size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/examinations",
      visible: caps.canViewTeacherExaminations,
    },
    {
      key: "marks",
      title: t("Marks Entry"),
      icon: <FileSpreadsheet size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/marks",
      visible: caps.canEnterTeacherMarks,
    },
    {
      key: "quizzes",
      title: t("Online Assessments"),
      icon: <FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/quizzes",
      visible: caps.canManageTeacherQuizzes,
    },
    {
      key: "analytics",
      title: t("Academic Analytics"),
      icon: <BarChart3 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/analytics",
      visible: caps.canViewTeacherAnalytics,
    },
  ].filter((item) => item.visible);

  const communicationItems = [
    {key:"library-duty",title:t("Library"),icon:<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH}/>,route:"/(librarian)",visible:canUseLibraryDesk(bootstrap)},
    {
      key: "class-teacher",
      title: t("Class Teacher Workspace"),
      icon: <Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/class-teacher",
      visible: caps.isClassTeacherProfile,
    },
    {
      key: "announcements",
      title: t("Class Announcements"),
      icon: <Megaphone size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/announcements",
      visible: true,
    },
    {
      key: "messages",
      title: t("Parent Messages"),
      icon: <MessageCircle size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/messages",
      visible: true,
    },
    {
      key: "meetings",
      title: t("PTM Meetings"),
      icon: <Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/meetings",
      visible: caps.canManageTeacherMeetings,
    },
    {
      key: "search",
      title: t("Search"),
      icon: <Search size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
      route: "/(teacher)/search",
      visible: true,
    },
  ].filter((item) => item.visible);

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Teaching & Academics")} />
        <SurfaceGroup>
          {academicItems.map((item, idx, arr) => (
            <ListRow
              key={item.key}
              title={item.title}
              leading={item.icon}
              showChevron
              showDivider={idx < arr.length - 1}
              onPress={() => router.push(item.route as never)}
            />
          ))}
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Communication & Homeroom")} />
        <SurfaceGroup>
          {communicationItems.map((item, idx, arr) => (
            <ListRow
              key={item.key}
              title={item.title}
              leading={item.icon}
              showChevron
              showDivider={idx < arr.length - 1}
              onPress={() => router.push(item.route as never)}
            />
          ))}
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
