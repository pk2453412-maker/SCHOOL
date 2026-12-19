import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  BriefcaseBusiness,
  Building2,
  Calendar,
  CalendarCheck,
  FileText,
  IndianRupee,
  LifeBuoy,
  Megaphone,
  Search,
  UserPlus,
  Users,
} from "lucide-react-native";
import {
  AppScreen,
  AppText,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

type RoleDesk = {
  title: string;
  subtitle: string;
  route: string;
  icon: typeof BriefcaseBusiness;
  visible: boolean;
};

export default function RoleWorkspaceScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const caps = useMobileCapabilities();
  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const roleKeys = (bootstrap?.workspaces.roleKeys ?? []).map((role) => role.toUpperCase());
  const roleNames = (bootstrap?.workspaces.roleNames ?? []).filter(Boolean);
  const assignedRoles = roleKeys.length > 0 ? roleKeys : roleNames;

  const desks: RoleDesk[] = [
    {
      title: "People & Directory",
      subtitle: "Students, employees and directory search",
      route: "/(admin)/people",
      icon: Users,
      visible: caps.canViewPeople || perms.has("hr.reports.view"),
    },
    {
      title: "Approvals",
      subtitle: "Authorized requests and operational approvals",
      route: "/(admin)/approvals",
      icon: CalendarCheck,
      visible: caps.canViewApprovals,
    },
    {
      title: "Reports",
      subtitle: "Permission-filtered school reports",
      route: "/(admin)/reports",
      icon: BarChart3,
      visible: caps.canViewReports,
    },
    {
      title: "Admissions Applications",
      subtitle: "Review applications and convert to students",
      route: "/(leadership)/admissions",
      icon: UserPlus,
      visible: caps.canViewAdmissions,
    },
    {
      title: "Admission Enquiries",
      subtitle: "Lead follow-up and conversion pipeline",
      route: "/(leadership)/admissions/enquiries",
      icon: Users,
      visible: caps.canViewAdmissions || perms.has("school.admission_enquiries.view"),
    },
    {
      title: "Guardians",
      subtitle: "Verified family links and accounts",
      route: "/(leadership)/guardians",
      icon: Users,
      visible: caps.canViewGuardians,
    },
    {
      title: "Finance Overview & Collection",
      subtitle: "Fee collection, ledgers and expenses",
      route: "/(leadership)/finance",
      icon: IndianRupee,
      visible: caps.canViewFinanceDashboard || caps.canCollectFees || caps.canManageExpenses,
    },
    {
      title: "Financial Reports",
      subtitle: "Outstanding receivables, cash & bank summary",
      route: "/(leadership)/finance/reports",
      icon: BarChart3,
      visible: caps.canViewFinanceReports || caps.canViewFinanceDashboard,
    },
    {
      title: "Academics",
      subtitle: "Classes, subjects, timetable and substitutes",
      route: "/(leadership)/academics",
      icon: BookOpen,
      visible: caps.canViewAcademics,
    },
    {
      title: "Attendance",
      subtitle: "Campus-wide student and staff registers",
      route: "/(leadership)/attendance",
      icon: CalendarCheck,
      visible: caps.canViewAttendance,
    },
    {
      title: "Examinations",
      subtitle: "Schedules, marks approval and result publication",
      route: "/(leadership)/examinations",
      icon: Award,
      visible: caps.canViewExams,
    },
    {
      title: "Workforce Reports",
      subtitle: "HR headcount, attendance and analytics",
      route: "/(leadership)/hr",
      icon: Briefcase,
      visible: perms.has("hr.reports.view"),
    },
    {
      title: "Employee Onboarding",
      subtitle: "Track new-hire checklists and progress",
      route: "/(leadership)/hr-onboarding",
      icon: UserPlus,
      visible: perms.has("hr.onboarding.manage"),
    },
    {
      title: "Recruitment",
      subtitle: "Requisitions, candidate pipeline and stage actions",
      route: "/(leadership)/hr-recruitment",
      icon: BriefcaseBusiness,
      visible: perms.has("hr.recruitment.view"),
    },
    {
      title: "Payroll",
      subtitle: "Review runs, approve payroll and generate payslips",
      route: "/(leadership)/payroll",
      icon: IndianRupee,
      visible: perms.has("payroll.view") || perms.has("school.payroll.view"),
    },
    {
      title: "Campus Operations",
      subtitle: "Library, transport, hostel, inventory and reception",
      route: "/(leadership)/operations",
      icon: BriefcaseBusiness,
      visible: caps.canUseOperationsDesk,
    },
    {
      title: "School Website",
      subtitle: "Pages, SEO checklist, media and live status",
      route: "/(leadership)/website",
      icon: Building2,
      visible: perms.has("school.website.view"),
    },
    {
      title: "Documents & ID Cards",
      subtitle: "Generate and inspect official school documents",
      route: "/(leadership)/documents",
      icon: FileText,
      visible: caps.canGenerateDocuments,
    },
    {
      title: "Notices & Calendar",
      subtitle: "School notices, circulars and events",
      route: "/(leadership)/notices",
      icon: Megaphone,
      visible: caps.canViewNotices,
    },
    {
      title: "Academic Calendar",
      subtitle: "Holidays, exams and school events",
      route: "/(leadership)/calendar",
      icon: Calendar,
      visible: caps.canViewCalendar,
    },
    {
      title: "Universal Search",
      subtitle: "Permission-scoped cross-module search",
      route: "/(leadership)/search",
      icon: Search,
      visible: caps.canUseUniversalSearch,
    },
    {
      title: "Support",
      subtitle: "School support tickets and escalations",
      route: "/(leadership)/support",
      icon: LifeBuoy,
      visible: caps.canViewSupport,
    },
  ];

  const visibleDesks = desks.filter((desk) => desk.visible);

  return (
    <AppScreen header={<ScreenHeader title="Role workspaces" subtitle={bootstrap?.school.name} showBack />}>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Assigned roles" />
          <SurfaceGroup>
            {assignedRoles.length === 0 ? (
              <EmptyState title="No assigned role names returned" />
            ) : (
              assignedRoles.map((role, index) => (
                <ListRow
                  key={`${role}-${index}`}
                  title={role.replaceAll("_", " ")}
                  leading={<BriefcaseBusiness size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showDivider={index < assignedRoles.length - 1}
                />
              ))
            )}
          </SurfaceGroup>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={`Authorized desks (${visibleDesks.length})`} />
          {visibleDesks.length === 0 ? (
            <EmptyState
              title="No authorized desks"
              description="Available desks appear when your assigned role grants the required server permissions."
            />
          ) : (
            <SurfaceGroup>
              {visibleDesks.map((desk, index) => {
                const IconComp = desk.icon;
                return (
                  <ListRow
                    key={desk.route}
                    title={desk.title}
                    subtitle={desk.subtitle}
                    leading={<IconComp size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={index < visibleDesks.length - 1}
                    onPress={() => router.push(desk.route as never)}
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>

        <AppText variant="meta" tone="secondary">
          Navigation visibility is permission-aware, and every destination remains protected by server authorization.
        </AppText>
      </View>
    </AppScreen>
  );
}
