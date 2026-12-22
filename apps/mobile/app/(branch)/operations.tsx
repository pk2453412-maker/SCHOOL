import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  Calendar,
  CalendarCheck,
  CheckSquare,
  Clock,
  CreditCard,
  FileText,
  IndianRupee,
  Layers,
  Megaphone,
  Receipt,
  UserCheck,
  Users,
} from "lucide-react-native";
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
import { useBranchScope } from "@/features/branch/branch-api";
import { useBranchLocale } from "@/features/branch/branch-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function BranchOperationsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useBranchLocale();
  const { branchName, hasActiveBranch } = useBranchScope();
  const rawPerms = useAuthStore((s) => s.bootstrap?.capabilities.permissions);
  const canPayrollView = Boolean(
    rawPerms?.includes("payroll.view") || rawPerms?.includes("school.payroll.view"),
  );
  const canCreateExpense = Boolean(rawPerms?.includes("school.finance.expenses.create"));
  const caps = useMobileCapabilities();
  const [search, setSearch] = useState("");

  const groups = useMemo(
    () => [
      {
        key: "academics",
        title: t("Academics"),
        items: [
          { key: "classes", title: t("Classes & Sections"), route: "/(leadership)/academics/classes", icon: <Layers size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewAcademics },
          { key: "subjects", title: t("Subjects"), route: "/(leadership)/academics/subjects", icon: <BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewAcademics },
          { key: "alloc", title: t("Teacher Allocation"), route: "/(leadership)/academics/allocations", icon: <Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewAcademics },
          { key: "tt", title: t("Timetable"), route: "/(leadership)/academics/timetable", icon: <Clock size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewTimetable },
          { key: "subs", title: t("Substitutes"), route: "/(leadership)/academics/substitutes", icon: <UserCheck size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canManageSubstitutes },
          { key: "att", title: t("Student Attendance"), route: "/(leadership)/attendance", icon: <CalendarCheck size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewAttendance },
          { key: "exams", title: t("Examinations"), route: "/(leadership)/examinations", icon: <Award size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewExams },
          { key: "lms", title: t("LMS & Homework"), route: "/(leadership)/academics/homework-plans", icon: <BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewHomeworkPlans || caps.canViewAcademics },
        ],
      },
      {
        key: "finance",
        title: t("Finance"),
        items: [
          { key: "fin", title: t("Financial Overview"), route: "/(leadership)/finance", icon: <IndianRupee size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewFinanceDashboard },
          { key: "collect", title: t("Collect Fee"), route: "/(leadership)/finance/collect", icon: <Receipt size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canCollectFees },
          { key: "exp", title: t("Expenses"), route: "/(leadership)/finance/expenses", icon: <FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canManageExpenses || canCreateExpense },
          { key: "fin-rep", title: t("Financial Reports"), route: "/(leadership)/finance/reports", icon: <BarChart3 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewFinanceDashboard || caps.canViewFinanceReports },
          { key: "payroll", title: t("Payroll (View)"), route: "/(leadership)/payroll", icon: <CreditCard size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />, show: canPayrollView },
        ],
      },
      {
        key: "departments",
        title: t("Departments & Admin"),
        items: [
          { key: "campus", title: t("Campus Operations"), route: "/(leadership)/operations", icon: <Briefcase size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canUseOperationsDesk },
          { key: "docs", title: t("ID Cards & Certificates"), route: "/(leadership)/documents", icon: <CreditCard size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canGenerateDocuments },
          { key: "approvals", title: t("Approvals"), route: "/(admin)/approvals", icon: <CheckSquare size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewApprovals },
          { key: "notices", title: t("Announcements"), route: "/(leadership)/notices", icon: <Megaphone size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewNotices },
          { key: "calendar", title: t("Academic Calendar"), route: "/(leadership)/calendar", icon: <Calendar size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />, show: caps.canViewCalendar },
        ],
      },
    ],
    [t, colors, caps, canCreateExpense, canPayrollView],
  );

  if (!hasActiveBranch) {
    return (
      <AppScreen header={<AppHeader title={t("Operations")} />}>
        <EmptyState title={t("No active branch assigned")} />
      </AppScreen>
    );
  }

  const q = search.trim().toLowerCase();
  const visible = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => i.show && (!q || `${i.title} ${g.title}`.toLowerCase().includes(q))),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <AppScreen header={<AppHeader title={t("Operations")} subtitle={branchName} />}>
      <SearchInput value={search} onChangeText={setSearch} placeholder={t("Search modules")} />
      {visible.length === 0 ? (
        <EmptyState title="No matching modules" />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {visible.map((group) => (
            <View key={group.key} style={{ gap: spacing.sm }}>
              <SectionHeader title={group.title} />
              <SurfaceGroup>
                {group.items.map((item, idx, arr) => (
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
          ))}
        </View>
      )}
    </AppScreen>
  );
}
