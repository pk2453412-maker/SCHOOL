import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Bell, CalendarOff, CheckCircle2, ClipboardList, FileText, Package, Receipt } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { DashboardMetricCard, QuickActionGrid } from "@/components/cards/domain-cards";
import { AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { RoleGuard, WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import { AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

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
  const { colors } = useAppTheme();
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

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <AppHeader
          title={query.data?.profile?.fullName ?? bootstrap.user.fullName}
          subtitle={
            [
              query.data?.profile?.designationName,
              query.data?.profile?.departmentName,
              bootstrap.school.shortName ?? bootstrap.school.name,
            ]
              .filter(Boolean)
              .join(" • ") || "Employee Self-Service"
          }
          rightAction={
            <Bell
              size={22}
              color={colors.text}
              onPress={() => router.push("/(shared)/notifications")}
            />
          }
        />
      }
    >
      <WorkspaceSwitcher
        bootstrap={bootstrap}
        activeRole={activeRole}
        onSelectRole={(role) => {
          setActiveRole(role);
          router.replace(homeRouteForRole(role) as never);
        }}
        onOpenWorkspaceModal={() => router.push("/(workspace)/select")}
      />

      <RoleGuard allowed={allowed}>
        {query.isLoading ? (
          <AppSkeleton lines={6} height={38} />
        ) : query.isError ? (
          <AppErrorState
            message="Could not load employee dashboard."
            onRetry={() => void query.refetch()}
          />
        ) : query.data ? (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <DashboardMetricCard
                label="Today's Status"
                value={query.data.todayAttendance?.status ?? "NOT_MARKED"}
                hint={query.data.profile?.shiftName ?? "Scheduled shift"}
                tone="accent"
                onPress={() => router.push("/(employee)/attendance")}
              />
              <DashboardMetricCard
                label="Leave Balance"
                value={totalLeaveDays.toFixed(1)}
                hint="Available days"
                tone="success"
                onPress={() => router.push("/(employee)/leave")}
              />
              <DashboardMetricCard
                label="Pending Tasks"
                value={query.data.pendingTasksCount}
                tone={query.data.pendingTasksCount > 0 ? "warning" : "default"}
                onPress={() => router.push("/(employee)/tasks")}
              />
              <DashboardMetricCard
                label={t("Payslips")}
                value={query.data.publishedPayslipsCount}
                hint="Published statements"
                onPress={() => router.push("/(employee)/payslips")}
              />
            </View>

            <QuickActionGrid
              actions={[
                {
                  key: "punch",
                  label: "Check-In / Out",
                  icon: <CheckCircle2 size={18} color={colors.accent} />,
                  onPress: () => router.push("/(employee)/attendance"),
                },
                {
                  key: "leave",
                  label: "Apply Leave",
                  icon: <CalendarOff size={18} color={colors.accent} />,
                  onPress: () => router.push("/(employee)/leave"),
                },
                {
                  key: "payslips",
                  label: t("Payslips"),
                  icon: <Receipt size={18} color={colors.accent} />,
                  onPress: () => router.push("/(employee)/payslips"),
                },
                {
                  key: "tasks",
                  label: t("Tasks"),
                  icon: <ClipboardList size={18} color={colors.accent} />,
                  onPress: () => router.push("/(employee)/tasks"),
                },
                {
                  key: "assets",
                  label: t("My assets"),
                  icon: <Package size={18} color={colors.accent} />,
                  onPress: () => router.push("/(employee)/assets"),
                },
                {
                  key: "docs",
                  label: "HR Documents",
                  icon: <FileText size={18} color={colors.accent} />,
                  onPress: () => router.push("/(employee)/documents"),
                },
              ]}
            />

            {query.data.announcements.length > 0 ? (
              <AppCard title="Internal Announcements">
                {query.data.announcements.map((a) => (
                  <Text key={a.id} style={{ fontSize: 13, color: colors.text }}>
                    • {a.title}
                  </Text>
                ))}
              </AppCard>
            ) : null}
          </View>
        ) : null}
      </RoleGuard>
    </AppScreen>
  );
}
