import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  Globe,
  HelpCircle,
  Layers,
  LifeBuoy,
  LogOut,
  Mail,
  Network,
  Palette,
  Search,
  Settings,
  Shield,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  Workflow,
} from "lucide-react-native";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import {
  AppButton,
  AppHeader,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  SearchInput,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface DirectoryItem {
  key: string;
  title: string;
  subtitle: string;
  route: string;
  icon: React.ReactNode;
  visible: boolean;
}

export default function PrincipalMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const hasEmployeeProfile = Boolean(bootstrap?.workspaces.identities.employee?.id);
  const [search, setSearch] = useState("");

  const sections: Array<{ title: string; items: DirectoryItem[] }> = useMemo(
    () => [
      {
        title: "Workspace",
        items: [
          {
            key: "tasks",
            title: t("My Tasks"),
            subtitle: "Pending actions & follow-ups",
            route: "/(leadership)/principal/tasks",
            icon: <ClipboardCheck size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewTasks,
          },
          {
            key: "setup",
            title: t("Setup Progress"),
            subtitle: "School onboarding milestones",
            route: "/(leadership)/principal/setup",
            icon: <CheckCircle2 size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewSetup,
          },
          {
            key: "search",
            title: t("Global Search"),
            subtitle: "Find students, staff & records",
            route: "/(leadership)/search",
            icon: <Search size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canUseUniversalSearch,
          },
          {
            key: "activity",
            title: t("Activity Logs"),
            subtitle: "Audit events across branches",
            route: "/(leadership)/activity",
            icon: <Activity size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: true,
          },
          {
            key: "calendar",
            title: t("Academic Calendar"),
            subtitle: "Holidays, events & exam windows",
            route: "/(leadership)/calendar",
            icon: <Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewCalendar,
          },
          {
            key: "notifications",
            title: t("Notifications"),
            subtitle: "Inbox alerts & updates",
            route: "/(shared)/notifications",
            icon: <Bell size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: true,
          },
        ],
      },
      {
        title: "Student Management & Attendance",
        items: [
          {
            key: "admissions",
            title: t("Admissions"),
            subtitle: "Applications review & enquiries",
            route: "/(leadership)/admissions",
            icon: <Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewAdmissions,
          },
          {
            key: "guardians",
            title: t("Guardians"),
            subtitle: "Linked parent & family contacts",
            route: "/(leadership)/guardians",
            icon: <Users size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewGuardians,
          },
          {
            key: "promotions",
            title: t("Promotions"),
            subtitle: "Cohort progression & transfers",
            route: "/(leadership)/students/promotions",
            icon: <TrendingUp size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.permissions.has("students.promote") || caps.canViewStudents,
          },
          {
            key: "documents",
            title: t("ID Cards & Certificates"),
            subtitle: "Student cards, certificates & approvals",
            route: "/(leadership)/documents",
            icon: <CreditCard size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canGenerateDocuments || caps.canViewStudents,
          },
          {
            key: "transfers",
            title: t("Transfers & Withdrawals"),
            subtitle: "Branch transfers & leaving records",
            route: "/(leadership)/principal/transfers",
            icon: <Users size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewStudents,
          },
          {
            key: "stu-reports",
            title: t("Student Reports"),
            subtitle: "Strength, classes & document status",
            route: "/(leadership)/principal/student-reports",
            icon: <BarChart3 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewStudents,
          },
          {
            key: "attendance",
            title: t("Attendance"),
            subtitle: "Student & staff daily registers",
            route: "/(leadership)/attendance",
            icon: <CheckCircle2 size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewAttendance,
          },
          {
            key: "attendance-ops",
            title: `${t("Corrections & Locks")} / ${t("Policies & Shifts")}`,
            subtitle: "Corrections queue, finalize locks & CSV export",
            route: "/(leadership)/principal/attendance-ops",
            icon: <ClipboardCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewAttendance,
          },
        ],
      },
      {
        title: t("HR & Staff"),
        items: [
          {
            key: "hr-overview",
            title: "HR Overview & Reports",
            subtitle: "Workforce breakdown & capacity",
            route: "/(leadership)/hr",
            icon: <Briefcase size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.permissions.has("hr.reports.view"),
          },
          {
            key: "hr-teachers",
            title: `${t("Teachers")} & ${t("Leave Policies")}`,
            subtitle: "Faculty roster & leave configurations",
            route: "/(leadership)/principal/hr-teachers",
            icon: <UserCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewEmployees,
          },
          {
            key: "hr-org",
            title: `${t("Departments")}, ${t("Designations")} & Org`,
            subtitle: "Org chart, departments & roles",
            route: "/(leadership)/principal/hr-org",
            icon: <Network size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewHrOrg || caps.canViewEmployees,
          },
          {
            key: "hr-recruitment",
            title: "Recruitment & Hiring",
            subtitle: "Requisitions, candidates & offers",
            route: "/(leadership)/hr-recruitment",
            icon: <Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.permissions.has("hr.recruitment.view"),
          },
          {
            key: "hr-performance",
            title: t("Performance Reviews"),
            subtitle: "Staff qualitative evaluations",
            route: "/(leadership)/principal/hr-performance",
            icon: <Award size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewHrPerformance,
          },
        ],
      },
      {
        title: "Academics, LMS & Examinations",
        items: [
          {
            key: "academics-ext",
            title: `${t("Curriculum")}, Rooms & Solver`,
            subtitle: "Curriculum maps, labs, timetables & reports",
            route: "/(leadership)/principal/academics-extended",
            icon: <Layers size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewAcademics,
          },
          {
            key: "lms-hub",
            title: t("LMS & Homework"),
            subtitle: "Courses, materials, lesson plans & discussions",
            route: "/(leadership)/principal/lms",
            icon: <BookOpen size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewHomeworkPlans || caps.canViewAcademics,
          },
          {
            key: "exams-center",
            title: t("Exams Control Center"),
            subtitle: "Grading scales, seating, rechecking & results",
            route: "/(leadership)/principal/exams-center",
            icon: <Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewExams,
          },
        ],
      },
      {
        title: "Analytics, Automation & Communication",
        items: [
          {
            key: "reports",
            title: t("Reports"),
            subtitle: "Saved reports, 100 templates, builder & CSV",
            route: "/(principal)/reports",
            icon: <FileSpreadsheet size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewReports,
          },
          {
            key: "analytics",
            title: t("Analytics & BI"),
            subtitle: "Custom dashboards, insights & KPI targets",
            route: "/(leadership)/principal/analytics",
            icon: <BarChart3 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewAnalytics,
          },
          {
            key: "automation",
            title: t("Automation"),
            subtitle: "Workflows, approvals, schedules & dead letters",
            route: "/(leadership)/principal/automation",
            icon: <Workflow size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewAutomation,
          },
          {
            key: "communication",
            title: t("Communication Hub"),
            subtitle: "Messages inbox, announcements, campaigns & logs",
            route: "/(leadership)/principal/communication",
            icon: <Mail size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewNotices || caps.canManageCommunication,
          },
          {
            key: "notices",
            title: t("Notices"),
            subtitle: "Announcements & public notices",
            route: "/(leadership)/notices",
            icon: <Mail size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewNotices,
          },
          {
            key: "website-cms",
            title: t("Website & CMS"),
            subtitle: "CMS approvals, traffic analytics & versions",
            route: "/(leadership)/principal/website-cms",
            icon: <Globe size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewWebsite,
          },
          {
            key: "ops",
            title: t("Campus Operations"),
            subtitle: "Library, transport, hostel, inventory, front office",
            route: "/(shared)/operations",
            icon: <Building2 size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canUseOperationsDesk,
          },
        ],
      },
      {
        title: t("My Workspace"),
        items: [
          {
            key: "emp-att",
            title: t("My Attendance"),
            subtitle: "Personal attendance register",
            route: "/(employee)/attendance",
            icon: <UserCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: hasEmployeeProfile,
          },
          {
            key: "emp-leave",
            title: t("My Leave"),
            subtitle: "Apply and track personal leave",
            route: "/(employee)/leave",
            icon: <Calendar size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: hasEmployeeProfile,
          },
          {
            key: "emp-pay",
            title: t("My Payslips"),
            subtitle: "Personal salary statements",
            route: "/(employee)/payslips",
            icon: <Wallet size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: hasEmployeeProfile,
          },
          {
            key: "emp-docs",
            title: t("My Documents"),
            subtitle: "ID card and certificates",
            route: "/(employee)/documents",
            icon: <Briefcase size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: hasEmployeeProfile,
          },
        ],
      },
      {
        title: t("Settings"),
        items: [
          {
            key: "school-settings",
            title: `${t("School Settings")}, ${t("Branches")} & ${t("Help Center")}`,
            subtitle: "Profile, regional, branch switcher & guides",
            route: "/(leadership)/principal/school-settings",
            icon: <Building2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canManageSchoolSettings || caps.canManageBranches,
          },
          {
            key: "branding",
            title: "Branding",
            subtitle: "School logo & mobile identity",
            route: "/(leadership)/branding",
            icon: <Palette size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: true,
          },
          {
            key: "support",
            title: t("Support"),
            subtitle: "Raise or review school tickets",
            route: "/(leadership)/support",
            icon: <LifeBuoy size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: caps.canViewSupport,
          },
          {
            key: "security",
            title: t("Security"),
            subtitle: "2FA & active login sessions",
            route: "/(shared)/security",
            icon: <Shield size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: true,
          },
          {
            key: "settings",
            title: t("Settings"),
            subtitle: "App theme (Light/Dark) & language (EN/HI)",
            route: "/(shared)/settings",
            icon: <Settings size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: true,
          },
          {
            key: "portal-pages",
            title: t("Portal pages"),
            subtitle: t("Open full school portal"),
            route: "/(principal)/portal-pages",
            icon: <HelpCircle size={17} color={colors.textMuted} strokeWidth={ICON_STROKE_WIDTH} />,
            visible: true,
          },
        ],
      },
    ],
    [caps, colors, hasEmployeeProfile, t],
  );

  const term = search.trim().toLowerCase();
  const visibleSections = useMemo(
    () =>
      sections
        .map((sec) => ({
          title: sec.title,
          items: sec.items.filter(
            (it) =>
              it.visible &&
              (!term || `${it.title} ${it.subtitle} ${sec.title}`.toLowerCase().includes(term)),
          ),
        }))
        .filter((sec) => sec.items.length > 0),
    [sections, term],
  );

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search Principal modules (exams, LMS, HR, automation, BI...)"
      />

      {visibleSections.length === 0 ? (
        <EmptyState title="No matching Principal modules" />
      ) : (
        visibleSections.map((sec) => (
          <View key={sec.title} style={{ gap: spacing.xs }}>
            <SectionHeader title={sec.title} />
            <SurfaceGroup>
              {sec.items.map((item, idx, arr) => (
                <ListRow
                  key={item.key}
                  title={item.title}
                  subtitle={item.subtitle}
                  leading={item.icon}
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => router.push(item.route as never)}
                />
              ))}
            </SurfaceGroup>
          </View>
        ))
      )}

      <AppButton
        label={t("Sign out")}
        variant="outline"
        icon={<LogOut size={16} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
        onPress={async () => {
          await clearPrivateMobileQueryCache();
          await performSecureLogout();
          router.replace("/(auth)/login" as never);
        }}
      />
    </AppScreen>
  );
}
