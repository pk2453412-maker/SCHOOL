import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  BarChart2,
  Bell,
  Calendar,
  CalendarCheck,
  CheckSquare,
  IndianRupee,
  Megaphone,
  Search,
  UserPlus,
  Users,
} from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { mobileApi } from "@/api/session-client";
import { QuickActionGrid } from "@/components/cards/domain-cards";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import { WorkspaceSwitcher, SchoolBranding } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  Avatar,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface AdminMobileDashboard {
  dashboard: {
    widgets?: Array<{
      widgetKey: string;
      metric?: { status: string; value?: number; displayValue?: string };
    }>;
  } | null;
  attendanceSummary?: {
    studentAttendance?: {
      presentCount?: number;
      totalRecords?: number;
      percentage?: { value?: number | null };
    };
  } | null;
  financeSummary?: {
    currency?: string;
    feesCollectedThisMonthMinor?: string;
    totalOutstandingMinor?: string;
  } | null;
  pendingApprovalsCount: number;
  pendingApprovals: Array<{
    id: string;
    category: string;
    title: string;
    description: string;
  }>;
  announcements: Array<{ id: string; title: string; summary?: string | null }>;
}

function readWidgetMetric(
  widgets: NonNullable<AdminMobileDashboard["dashboard"]>["widgets"] | undefined,
  key: string,
): number | string | null {
  const m = widgets?.find((w) => w.widgetKey === key)?.metric;
  if (!m || m.status !== "AVAILABLE") return null;
  return m.displayValue ?? m.value ?? null;
}

export default function SchoolAdminOverviewScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const sessionId = bootstrap?.academicSession.currentSession?.id ?? "NONE";

  const adminQ = useQuery({
    queryKey: ["admin-dashboard", schoolId, branchId, sessionId, epoch],
    queryFn: () => mobileApi.get<AdminMobileDashboard>(MOBILE_ENDPOINTS.dashboard("admin")),
    enabled: Boolean(schoolId),
  });

  if (!bootstrap) return null;

  if (
    !caps.canViewPeople &&
    !caps.canViewApprovals &&
    !caps.canViewReports &&
    !caps.canViewFinanceDashboard
  ) {
    return (
      <AppScreen>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const widgets = adminQ.data?.dashboard?.widgets;
  const studentsVal = readWidgetMetric(widgets, "students.active_total");
  const staffVal =
    readWidgetMetric(widgets, "hr.teacher_count") ??
    readWidgetMetric(widgets, "school.user_memberships");
  const admissionCount = readWidgetMetric(widgets, "admissions.application_count");

  const stuAtt = adminQ.data?.attendanceSummary?.studentAttendance;
  const attendanceDisplay =
    typeof stuAtt?.percentage?.value === "number"
      ? `${Math.round(stuAtt.percentage.value)}%`
      : stuAtt?.totalRecords
        ? `${stuAtt.presentCount ?? 0}/${stuAtt.totalRecords}`
        : readWidgetMetric(widgets, "attendance.student_today") ?? "—";

  const fin = adminQ.data?.financeSummary;
  const monthCollectedMinor = fin?.feesCollectedThisMonthMinor
    ? Number(fin.feesCollectedThisMonthMinor)
    : null;
  const outstandingMinor = fin?.totalOutstandingMinor ? Number(fin.totalOutstandingMinor) : null;

  const quickActions = [
    ...(caps.canCreateStudents
      ? [
          {
            key: "add-student",
            label: t("Add Student"),
            subtitle: "New enrollment admission",
            icon: <UserPlus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/students/create" as never),
          },
        ]
      : caps.canViewStudents
        ? [
            {
              key: "students",
              label: t("Students"),
              subtitle: "Student directory",
              icon: <Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
              onPress: () => router.push("/(admin)/people"),
            },
          ]
        : []),
    ...(caps.canViewAttendance
      ? [
          {
            key: "attendance",
            label: t("Attendance"),
            subtitle: "Daily register & exceptions",
            icon: <CalendarCheck size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/attendance" as never),
          },
        ]
      : []),
    ...(caps.canCollectFees
      ? [
          {
            key: "collect-fees",
            label: t("Collect Fee"),
            subtitle: "Record payment & receipt",
            icon: <IndianRupee size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/finance/collect" as never),
          },
        ]
      : []),
    ...(caps.canViewAdmissions
      ? [
          {
            key: "admissions",
            label: t("Admissions"),
            subtitle: "Review applications",
            icon: <UserPlus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/admissions" as never),
          },
        ]
      : []),
    ...(caps.canViewNotices
      ? [
          {
            key: "notices",
            label: t("Notices"),
            subtitle: "Publish circulars",
            icon: <Megaphone size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/notices" as never),
          },
        ]
      : []),
    ...(caps.canViewApprovals
      ? [
          {
            key: "approvals",
            label: t("Tasks"),
            subtitle: `${adminQ.data?.pendingApprovalsCount ?? 0} pending`,
            icon: <CheckSquare size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(admin)/approvals"),
          },
        ]
      : []),
    ...(caps.canViewExams
      ? [
          {
            key: "exams",
            label: t("Examinations"),
            subtitle: "Schedules & report cards",
            icon: <Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(leadership)/examinations" as never),
          },
        ]
      : []),
    ...(caps.canViewReports
      ? [
          {
            key: "reports",
            label: t("Reports"),
            subtitle: "School analytics",
            icon: <BarChart2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />,
            onPress: () => router.push("/(admin)/reports"),
          },
        ]
      : []),
  ];

  return (
    <AppScreen
      refreshing={adminQ.isRefetching}
      onRefresh={() => void adminQ.refetch()}
      header={
        <View
          style={{
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.sm,
          }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <SchoolBranding
              schoolName={bootstrap.school.name}
              schoolCode={t("School Admin")}
              logoUrl={bootstrap.school.logoUrl}
            />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
            {caps.canUseUniversalSearch ? (
              <IconButton
                accessibilityLabel={t("Search")}
                onPress={() => router.push("/(leadership)/search" as never)}
                icon={<Search size={19} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : null}
            <IconButton
              accessibilityLabel={t("Notifications")}
              onPress={() => router.push("/(shared)/notifications")}
              icon={<Bell size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
            />
            <Avatar name={bootstrap.user.fullName} size={34} />
          </View>
        </View>
      }
    >
      <LeadershipContextBar />

      {bootstrap.workspaces.availableRoles.length > 1 ? (
        <WorkspaceSwitcher
          bootstrap={bootstrap}
          activeRole={activeRole}
          onSelectRole={(r) => {
            void clearPrivateMobileQueryCache();
            setActiveRole(r);
            router.replace(homeRouteForRole(r, bootstrap) as never);
          }}
        />
      ) : null}

      {adminQ.isLoading ? (
        <DashboardSkeleton />
      ) : adminQ.isError ? (
        <ApiQueryErrorState
          error={adminQ.error}
          onRetry={() => void adminQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {caps.canViewStudents ? (
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Total Students")}
                  value={studentsVal ?? "—"}
                  hint={t("Active enrollments")}
                  tone="accent"
                />
              </View>
            ) : null}
            {caps.canViewEmployees ? (
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Staff & Faculty")}
                  value={staffVal ?? "—"}
                  hint={t("Active employees")}
                />
              </View>
            ) : null}
            {caps.canViewAttendance ? (
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Today's Attendance")}
                  value={attendanceDisplay}
                  hint="Daily check-in"
                  tone="success"
                />
              </View>
            ) : null}
            {caps.canViewFinanceDashboard && monthCollectedMinor !== null ? (
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label="Monthly Collection"
                  value={formatCurrency(monthCollectedMinor / 100, fin?.currency ?? "INR")}
                  hint={
                    outstandingMinor !== null
                      ? `${formatCurrency(outstandingMinor / 100, fin?.currency ?? "INR")} due`
                      : undefined
                  }
                  tone="success"
                />
              </View>
            ) : caps.canViewAdmissions && admissionCount !== null ? (
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Admissions")}
                  value={admissionCount}
                  hint="Applications"
                />
              </View>
            ) : (
              <View style={{ flexBasis: "48%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Pending approvals")}
                  value={adminQ.data?.pendingApprovalsCount ?? 0}
                  hint="Tasks waiting"
                  tone={(adminQ.data?.pendingApprovalsCount ?? 0) > 0 ? "warning" : "primary"}
                />
              </View>
            )}
          </View>

          {quickActions.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Quick Actions")} />
              <QuickActionGrid actions={quickActions.slice(0, 6)} />
            </View>
          ) : null}

          {adminQ.data && adminQ.data.pendingApprovals.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Pending approvals")}
                actionLabel="View all"
                onActionPress={() => router.push("/(admin)/approvals")}
              />
              <SurfaceGroup>
                {adminQ.data.pendingApprovals.slice(0, 4).map((item, idx, arr) => (
                  <ListRow
                    key={item.id}
                    title={item.title}
                    subtitle={item.description}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push("/(admin)/approvals")}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Announcements")}
              actionLabel={caps.canViewCalendar ? t("Calendar") : undefined}
              onActionPress={
                caps.canViewCalendar ? () => router.push("/(leadership)/calendar" as never) : undefined
              }
            />
            {!adminQ.data || adminQ.data.announcements.length === 0 ? (
              <EmptyState title="No school announcements" />
            ) : (
              <SurfaceGroup>
                {adminQ.data.announcements.map((ann, idx, arr) => (
                  <ListRow
                    key={ann.id}
                    title={ann.title}
                    subtitle={ann.summary ?? undefined}
                    leading={<Calendar size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showDivider={idx < arr.length - 1}
                    onPress={
                      caps.canViewNotices
                        ? () => router.push("/(leadership)/notices" as never)
                        : undefined
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
