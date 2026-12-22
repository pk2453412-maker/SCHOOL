import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  ArrowRightLeft,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck,
  Clock,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Globe,
  GraduationCap,
  IndianRupee,
  Layers,
  Megaphone,
  Palette,
  Receipt,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react-native";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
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
import { useAdminLocale } from "@/features/admin/admin-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface ManageItem {
  key: string;
  title: string;
  subtitle: string;
  route: string;
  icon: React.ReactNode;
  show: boolean;
}

interface ManageGroup {
  key: string;
  heading: string;
  items: ManageItem[];
}

export default function AdminManageScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const caps = useMobileCapabilities();
  const [search, setSearch] = useState("");

  const canSessions =
    perms.has("academic_sessions.view") ||
    perms.has("academic_sessions.manage") ||
    perms.has("school.view") ||
    caps.canViewAcademics;
  const canHrDocs =
    perms.has("hr.view") ||
    perms.has("hr.reports.view") ||
    perms.has("employees.manage");
  const canPayroll = perms.has("payroll.view") || perms.has("school.payroll.view");
  const canWebsite = perms.has("school.website.view");

  const groups: ManageGroup[] = useMemo(
    () => [
      {
        key: "academics",
        heading: t("Academics"),
        items: [
          { key: "sessions", title: t("Academic Sessions"), subtitle: "Active, upcoming & locked sessions", route: "/(leadership)/academics/sessions", icon: <Calendar size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: canSessions },
          { key: "classes", title: t("Classes & Sections"), subtitle: "Strength, capacity & branch mapping", route: "/(leadership)/academics/classes", icon: <Layers size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewAcademics },
          { key: "subjects", title: t("Subjects"), subtitle: "Core, elective & practical subjects", route: "/(leadership)/academics/subjects", icon: <BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewAcademics },
          { key: "allocations", title: t("Teacher Allocation"), subtitle: "Subject & class teacher assignments", route: "/(leadership)/academics/allocations", icon: <Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewAcademics },
          { key: "timetable", title: t("Timetable"), subtitle: "Daily & weekly period schedule", route: "/(leadership)/academics/timetable", icon: <Clock size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewTimetable },
          { key: "subs", title: t("Substitutes"), subtitle: "Cover absent faculty periods", route: "/(leadership)/academics/substitutes", icon: <UserCheck size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canManageSubstitutes },
          { key: "workload", title: t("Teacher Workload"), subtitle: "Weekly load across sections", route: "/(leadership)/academics/workload", icon: <GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewAcademics },
          { key: "attendance", title: t("Student Attendance"), subtitle: "Daily registers & staff check-in", route: "/(leadership)/attendance", icon: <CalendarCheck size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewAttendance },
          { key: "exams", title: t("Examinations"), subtitle: "Schedules, results & report cards", route: "/(leadership)/examinations", icon: <Award size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewExams },
          { key: "lms", title: t("LMS & Homework"), subtitle: "Lesson plans & homework reviews", route: "/(leadership)/academics/homework-plans", icon: <BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewHomeworkPlans || caps.canViewAcademics },
          { key: "promotions", title: t("Student Promotions"), subtitle: "Preview & execute bulk promotion", route: "/(leadership)/students/promotions", icon: <ArrowRightLeft size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewStudents },
        ],
      },
      {
        key: "finance",
        heading: t("Finance"),
        items: [
          { key: "fin-dash", title: t("Finance Overview"), subtitle: "Collections, dues & overdue balances", route: "/(leadership)/finance", icon: <IndianRupee size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewFinanceDashboard },
          { key: "collect", title: t("Collect Fee"), subtitle: "Payments, receipts & student ledger", route: "/(leadership)/finance/collect", icon: <Receipt size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canCollectFees },
          { key: "expenses", title: t("Expenses"), subtitle: "Bills, vouchers & approvals", route: "/(leadership)/finance/expenses", icon: <FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canManageExpenses },
          { key: "fin-reports", title: t("Financial Reports"), subtitle: "Trial balance, cash/bank & aging", route: "/(leadership)/finance/reports", icon: <BarChart3 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewFinanceDashboard || caps.canViewFinanceReports },
          { key: "payroll", title: t("Payroll"), subtitle: "Periods, runs, approvals & payslips", route: "/(leadership)/payroll", icon: <CreditCard size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />, show: canPayroll },
        ],
      },
      {
        key: "operations",
        heading: t("Operations"),
        items: [
          { key: "campus-ops", title: t("Campus Operations"), subtitle: "Library, Transport, Hostel, Inventory & Reception", route: "/(leadership)/operations", icon: <Briefcase size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canUseOperationsDesk },
          { key: "admission", title: t("New Admission"), subtitle: "Guided enrollment workflow", route: "/(leadership)/students/create", icon: <UserPlus size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canCreateStudents },
          { key: "admissions", title: t("Admissions"), subtitle: "Applications & enquiries", route: "/(leadership)/admissions", icon: <UserPlus size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewAdmissions },
          { key: "guardians", title: t("Guardians"), subtitle: "Parents & linked children", route: "/(leadership)/guardians", icon: <Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewGuardians },
          { key: "hr-depts", title: t("Departments & Staff"), subtitle: "Departments, designations & org chart", route: "/(hr)/departments", icon: <Building2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: canHrDocs },
          { key: "bulk", title: t("Bulk Import & Export"), subtitle: "Templates, CSV/XLSX/PDF exports", route: "/(leadership)/students/import-export", icon: <FileSpreadsheet size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewStudents },
        ],
      },
      {
        key: "communication",
        heading: t("Communication"),
        items: [
          { key: "notices", title: t("Announcements & Circulars"), subtitle: "Publish & review notices", route: "/(leadership)/notices", icon: <Megaphone size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewNotices },
          { key: "calendar", title: t("Academic Calendar"), subtitle: "Events, PTM & holidays", route: "/(leadership)/calendar", icon: <Calendar size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewCalendar },
          { key: "notifications", title: t("Notifications"), subtitle: "Inbox & preferences", route: "/(shared)/notifications", icon: <Bell size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: true },
        ],
      },
      {
        key: "digital",
        heading: t("Digital Management"),
        items: [
          { key: "website", title: t("School Website"), subtitle: "Overview, pages, media & preview", route: "/(leadership)/website", icon: <Globe size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: canWebsite },
          { key: "branding", title: t("App Branding & Release"), subtitle: "Colors, icons, devices & APK status", route: "/(leadership)/branding", icon: <Palette size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: true },
          { key: "stu-docs", title: t("Student ID Cards & Certificates"), subtitle: "Generate, approve, issue & revoke", route: "/(leadership)/documents", icon: <CreditCard size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canGenerateDocuments },
          { key: "hr-docs", title: t("Employee ID Cards & Certificates"), subtitle: "Staff ID cards & HR letters", route: "/(hr)/documents", icon: <Briefcase size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: canHrDocs },
        ],
      },
    ],
    [t, colors, canSessions, canHrDocs, canPayroll, canWebsite, caps],
  );

  const visibleGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (item) =>
            item.show &&
            (!q || `${item.title} ${item.subtitle} ${g.heading}`.toLowerCase().includes(q)),
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, search]);

  return (
    <AppScreen header={<AppHeader title={t("Manage")} subtitle={bootstrap?.school.name} />}>
      <LeadershipContextBar />
      <SearchInput value={search} onChangeText={setSearch} placeholder={t("Search modules")} />

      {visibleGroups.length === 0 ? (
        <EmptyState title="No matching modules" />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {visibleGroups.map((group) => (
            <View key={group.key} style={{ gap: spacing.sm }}>
              <SectionHeader title={group.heading} />
              <SurfaceGroup>
                {group.items.map((item, idx, arr) => (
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
          ))}
        </View>
      )}
    </AppScreen>
  );
}
