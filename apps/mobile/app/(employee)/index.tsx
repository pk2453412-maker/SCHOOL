import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  CalendarOff,
  CheckCircle2,
  ClipboardList,
  FileText,
  Megaphone,
  Package,
  Receipt,
} from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  Avatar,
  DashboardHeader,
  DashboardSkeleton,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  MetricTile,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { RoleGuard, WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

interface EmployeeDashboardPayload {
  profile: {
    id?: string;
    fullName?: string;
    employeeCode?: string;
    designationName?: string | null;
    departmentName?: string | null;
    shiftName?: string | null;
  } | null;
  todayAttendance: {
    status: string;
    checkInAt?: string | null;
    checkOutAt?: string | null;
  } | null;
  leaveBalances: Array<{ leaveType: string; code: string; availableDays: number }>;
  pendingTasksCount: number;
  publishedPayslipsCount: number;
  announcements: Array<{ id: string; title: string }>;
}

export default function EmployeeHomeScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const allowed = Boolean(
    bootstrap?.workspaces.availableRoles.includes("EMPLOYEE") ||
      bootstrap?.workspaces.availableRoles.includes("TEACHER"),
  );

  const query = useQuery({
    queryKey: ["employee-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<EmployeeDashboardPayload>(MOBILE_ENDPOINTS.dashboard("employee")),
    enabled: allowed,
  });

  if (!bootstrap) return null;
  const totalLeaveDays = (query.data?.leaveBalances ?? []).reduce((s, r) => s + r.availableDays, 0);
  const fullName = query.data?.profile?.fullName ?? bootstrap.user.fullName;

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <DashboardHeader
          title={fullName}
          contextLabel={
            [query.data?.profile?.designationName, query.data?.profile?.departmentName]
              .filter(Boolean)
              .join(" • ") || bootstrap.school.name
          }
          rightAction={
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <IconButton
                accessibilityLabel={t("Notifications")}
                badgeCount={bootstrap.unreadNotificationCount}
                icon={<Bell size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => router.push("/(shared)/notifications")}
              />
              <IconButton
                accessibilityLabel={t("Profile")}
                icon={<Avatar name={fullName} size={30} />}
                onPress={() => router.push("/(employee)/profile")}
              />
            </View>
          }
        />
      }
    >
      <WorkspaceSwitcher
        bootstrap={bootstrap}
        activeRole={activeRole}
        onSelectRole={(role) => {
          setActiveRole(role);
          router.replace(homeRouteForRole(role, bootstrap) as never);
        }}
      />

      <RoleGuard allowed={allowed}>
        {query.isLoading ? (
          <DashboardSkeleton />
        ) : query.isError ? (
          <ApiQueryErrorState
            error={query.error}
            onRetry={() => void query.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : query.data ? (
          <View style={{ gap: spacing.xl }}>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <MetricTile
                label="Today"
                value={query.data.todayAttendance?.status ?? "NOT MARKED"}
                hint={query.data.profile?.shiftName ?? "Scheduled shift"}
                tone={query.data.todayAttendance?.status === "PRESENT" ? "success" : "accent"}
                onPress={() => router.push("/(employee)/attendance")}
              />
              <MetricTile
                label="Leave Balance"
                value={`${totalLeaveDays.toFixed(1)}d`}
                hint={`${query.data.pendingTasksCount} ${t("Tasks")}`}
                tone="primary"
                onPress={() => router.push("/(employee)/leave")}
              />
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Quick Actions")} />
              <SurfaceGroup>
                <ListRow
                  title="Check-In / Out"
                  subtitle={query.data.profile?.shiftName ?? undefined}
                  leading={<CheckCircle2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(employee)/attendance")}
                />
                <ListRow
                  title="Leave Requests"
                  leading={<CalendarOff size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(employee)/leave")}
                />
                <ListRow
                  title={t("Tasks")}
                  trailing={
                    query.data.pendingTasksCount > 0 ? (
                      <StatusIndicator label={String(query.data.pendingTasksCount)} tone="warning" showIcon={false} />
                    ) : undefined
                  }
                  leading={<ClipboardList size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(employee)/tasks")}
                />
                <ListRow
                  title={t("Payslips")}
                  leading={<Receipt size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(employee)/payslips")}
                />
                <ListRow
                  title="HR Documents"
                  leading={<FileText size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(employee)/documents")}
                />
                <ListRow
                  title={t("My assets")}
                  leading={<Package size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(employee)/assets")}
                />
              </SurfaceGroup>
            </View>

            {query.data.announcements.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t("Announcements")} />
                <SurfaceGroup>
                  {query.data.announcements.map((a, idx, arr) => (
                    <ListRow
                      key={a.id}
                      title={a.title}
                      leading={<Megaphone size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              </View>
            ) : null}
          </View>
        ) : null}
      </RoleGuard>
    </AppScreen>
  );
}
