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
  AppText,
  Avatar,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  SearchInput,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalCard,
  PrincipalHeader,
  PrincipalScreen,
  PrincipalSectionCard,
  PrincipalSectionHeader,
} from "@/features/principal/PrincipalUi";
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
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const hasEmployeeProfile = Boolean(bootstrap?.workspaces.identities.employee?.id);
  const [search, setSearch] = useState("");

  const wrapIcon = (node: React.ReactNode) => (
    <View
      style={{
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: colors.primarySoft,
        borderWidth: 1,
        borderColor: colors.primaryBorder,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {node}
    </View>
  );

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
            icon: wrapIcon(<ClipboardCheck size={17} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewTasks,
          },
          {
            key: "setup",
            title: t("Setup Progress"),
            subtitle: "School onboarding milestones",
            route: "/(leadership)/principal/setup",
            icon: wrapIcon(<CheckCircle2 size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewSetup,
          },
          {
            key: "search",
            title: t("Global Search"),
            subtitle: "Find students, staff & records",
            route: "/(leadership)/search",
            icon: wrapIcon(<Search size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canUseUniversalSearch,
          },
          {
            key: "activity",
            title: t("Activity Logs"),
            subtitle: "Audit events across branches",
            route: "/(leadership)/activity",
            icon: wrapIcon(<Activity size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: true,
          },
          {
            key: "calendar",
            title: t("Academic Calendar"),
            subtitle: "Holidays, events & exam windows",
            route: "/(leadership)/calendar",
            icon: wrapIcon(<Calendar size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewCalendar,
          },
          {
            key: "notifications",
            title: t("Notifications"),
            subtitle: "Inbox alerts & updates",
            route: "/(shared)/notifications",
            icon: wrapIcon(<Bell size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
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
            icon: wrapIcon(<Users size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewAdmissions,
          },
          {
            key: "guardians",
            title: t("Guardians"),
            subtitle: "Linked parent & family contacts",
            route: "/(leadership)/guardians",
            icon: wrapIcon(<Users size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewGuardians,
          },
          {
            key: "promotions",
            title: t("Promotions"),
            subtitle: "Cohort progression & transfers",
            route: "/(leadership)/students/promotions",
            icon: wrapIcon(<TrendingUp size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.permissions.has("students.promote") || caps.canViewStudents,
          },
          {
            key: "documents",
            title: t("ID Cards & Certificates"),
            subtitle: "Student cards, certificates & approvals",
            route: "/(leadership)/documents",
            icon: wrapIcon(<CreditCard size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canGenerateDocuments || caps.canViewStudents,
          },
          {
            key: "transfers",
            title: t("Transfers & Withdrawals"),
            subtitle: "Branch transfers & leaving records",
            route: "/(leadership)/principal/transfers",
            icon: wrapIcon(<Users size={17} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewStudents,
          },
          {
            key: "stu-reports",
            title: t("Student Reports"),
            subtitle: "Strength, classes & document status",
            route: "/(leadership)/principal/student-reports",
            icon: wrapIcon(<BarChart3 size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewStudents,
          },
          {
            key: "attendance",
            title: t("Attendance"),
            subtitle: "Student & staff daily registers",
            route: "/(leadership)/attendance",
            icon: wrapIcon(<CheckCircle2 size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewAttendance,
          },
          {
            key: "attendance-ops",
            title: `${t("Corrections & Locks")} / ${t("Policies & Shifts")}`,
            subtitle: "Corrections queue, finalize locks & CSV export",
            route: "/(leadership)/principal/attendance-ops",
            icon: wrapIcon(<ClipboardCheck size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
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
            icon: wrapIcon(<Briefcase size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.permissions.has("hr.reports.view"),
          },
          {
            key: "hr-teachers",
            title: `${t("Teachers")} & ${t("Leave Policies")}`,
            subtitle: "Faculty roster & leave configurations",
            route: "/(leadership)/principal/hr-teachers",
            icon: wrapIcon(<UserCheck size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewEmployees,
          },
          {
            key: "hr-org",
            title: `${t("Departments")}, ${t("Designations")} & Org`,
            subtitle: "Org chart, departments & roles",
            route: "/(leadership)/principal/hr-org",
            icon: wrapIcon(<Network size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewHrOrg || caps.canViewEmployees,
          },
          {
            key: "hr-recruitment",
            title: "Recruitment & Hiring",
            subtitle: "Requisitions, candidates & offers",
            route: "/(leadership)/hr-recruitment",
            icon: wrapIcon(<Users size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.permissions.has("hr.recruitment.view"),
          },
          {
            key: "hr-performance",
            title: t("Performance Reviews"),
            subtitle: "Staff qualitative evaluations",
            route: "/(leadership)/principal/hr-performance",
            icon: wrapIcon(<Award size={17} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewHrPerformance,
          },
        ],
      },
      {
        title: "Academics, LMS & Examinations",
        items: [
          {
            key: "academics-hub",
            title: t("Academics"),
            subtitle: "Sessions, classes, subjects, timetable & substitutes",
            route: "/(principal)/academics",
            icon: wrapIcon(<BookOpen size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewAcademics || caps.canViewExams || caps.canViewAttendance,
          },
          {
            key: "academics-ext",
            title: `${t("Curriculum")}, Rooms & Solver`,
            subtitle: "Curriculum maps, labs, timetables & reports",
            route: "/(leadership)/principal/academics-extended",
            icon: wrapIcon(<Layers size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewAcademics,
          },
          {
            key: "lms-hub",
            title: t("LMS & Homework"),
            subtitle: "Courses, materials, lesson plans & discussions",
            route: "/(leadership)/principal/lms",
            icon: wrapIcon(<BookOpen size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewHomeworkPlans || caps.canViewAcademics,
          },
          {
            key: "exams-center",
            title: t("Exams Control Center"),
            subtitle: "Grading scales, seating, rechecking & results",
            route: "/(leadership)/principal/exams-center",
            icon: wrapIcon(<Award size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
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
            icon: wrapIcon(<FileSpreadsheet size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewReports,
          },
          {
            key: "analytics",
            title: t("Analytics & BI"),
            subtitle: "Custom dashboards, insights & KPI targets",
            route: "/(leadership)/principal/analytics",
            icon: wrapIcon(<BarChart3 size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewAnalytics,
          },
          {
            key: "automation",
            title: t("Automation"),
            subtitle: "Workflows, approvals, schedules & dead letters",
            route: "/(leadership)/principal/automation",
            icon: wrapIcon(<Workflow size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewAutomation,
          },
          {
            key: "communication",
            title: t("Communication Hub"),
            subtitle: "Messages inbox, announcements, campaigns & logs",
            route: "/(leadership)/principal/communication",
            icon: wrapIcon(<Mail size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewNotices || caps.canManageCommunication,
          },
          {
            key: "notices",
            title: t("Notices"),
            subtitle: "Announcements & public notices",
            route: "/(leadership)/notices",
            icon: wrapIcon(<Mail size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewNotices,
          },
          {
            key: "website-cms",
            title: t("Website & CMS"),
            subtitle: "CMS approvals, traffic analytics & versions",
            route: "/(leadership)/principal/website-cms",
            icon: wrapIcon(<Globe size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewWebsite,
          },
          {
            key: "ops",
            title: t("Campus Operations"),
            subtitle: "Library, transport, hostel, inventory, front office",
            route: "/(shared)/operations",
            icon: wrapIcon(<Building2 size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />),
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
            icon: wrapIcon(<UserCheck size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: hasEmployeeProfile,
          },
          {
            key: "emp-leave",
            title: t("My Leave"),
            subtitle: "Apply and track personal leave",
            route: "/(employee)/leave",
            icon: wrapIcon(<Calendar size={17} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: hasEmployeeProfile,
          },
          {
            key: "emp-pay",
            title: t("My Payslips"),
            subtitle: "Personal salary statements",
            route: "/(employee)/payslips",
            icon: wrapIcon(<Wallet size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: hasEmployeeProfile,
          },
          {
            key: "emp-docs",
            title: t("My Documents"),
            subtitle: "ID card and certificates",
            route: "/(employee)/documents",
            icon: wrapIcon(<Briefcase size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />),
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
            icon: wrapIcon(<Building2 size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canManageSchoolSettings || caps.canManageBranches,
          },
          {
            key: "branding",
            title: "Branding",
            subtitle: "School logo & mobile identity",
            route: "/(leadership)/branding",
            icon: wrapIcon(<Palette size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: true,
          },
          {
            key: "support",
            title: t("Support"),
            subtitle: "Raise or review school tickets",
            route: "/(leadership)/support",
            icon: wrapIcon(<LifeBuoy size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: caps.canViewSupport,
          },
          {
            key: "security",
            title: t("Security"),
            subtitle: "2FA & active login sessions",
            route: "/(shared)/security",
            icon: wrapIcon(<Shield size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: true,
          },
          {
            key: "settings",
            title: t("Settings"),
            subtitle: "App theme (Light/Dark) & language (EN/HI)",
            route: "/(shared)/settings",
            icon: wrapIcon(<Settings size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />),
            visible: true,
          },
          {
            key: "portal-pages",
            title: t("Portal pages"),
            subtitle: t("Open full school portal"),
            route: "/(principal)/portal-pages",
            icon: wrapIcon(<HelpCircle size={17} color={colors.textMuted} strokeWidth={ICON_STROKE_WIDTH} />),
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
    <PrincipalScreen
      header={<PrincipalHeader title={t("More")} subtitle={bootstrap?.school.name} badgeText={t("All Modules")} />}
    >
      <PrincipalCard>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Avatar name={bootstrap?.user.fullName ?? "P"} size={42} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText variant="bodyMedium" color={colors.textPrimary} style={{ fontWeight: "700" }} numberOfLines={1}>
              {bootstrap?.user.fullName ?? t("Principal")}
            </AppText>
            <AppText variant="micro" color={colors.textMuted} numberOfLines={1}>
              {[bootstrap?.school.name, bootstrap?.branch.currentBranch?.name].filter(Boolean).join(" • ")}
            </AppText>
          </View>
        </View>
      </PrincipalCard>

      <PrincipalCard>
        <SearchInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search Principal modules (exams, LMS, HR, automation, BI...)"
        />
      </PrincipalCard>

      {visibleSections.length === 0 ? (
        <EmptyState title="No matching Principal modules" />
      ) : (
        visibleSections.map((sec) => (
          <View key={sec.title} style={{ gap: spacing.xs }}>
            <PrincipalSectionHeader title={sec.title} />
            <PrincipalSectionCard>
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
            </PrincipalSectionCard>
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
    </PrincipalScreen>
  );
}
