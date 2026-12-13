import React from "react";
import { Linking, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Bell, Briefcase, CheckCheck, ExternalLink, Users } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { DashboardMetricCard, QuickActionGrid } from "@/components/cards/domain-cards";
import { AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { RoleGuard, WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export interface AdminDashboardPayload {
  dashboard: {
    metrics?: Array<{ key: string; label: string; value: string | number; subtitle?: string }>;
    alerts?: Array<{ id?: string; title: string; severity?: string }>;
  } | null;
  pendingApprovalsCount: number;
  pendingApprovals: Array<{
    id: string;
    category?: string;
    title: string;
    subtitle?: string;
    actionUrl?: string;
  }>;
  announcements: Array<{ id: string; title: string }>;
  webPortalOrigin: string;
}

export default function AdminOverviewScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const allowed = Boolean(bootstrap?.workspaces.availableRoles.includes("ADMIN"));

  const query = useQuery({
    queryKey: ["admin-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<AdminDashboardPayload>(MOBILE_ENDPOINTS.dashboard("admin")),
    enabled: allowed,
  });

  if (!bootstrap) return null;
  const metrics = query.data?.dashboard?.metrics ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <AppHeader
          title={t("Overview")}
          subtitle={`${bootstrap.school.name} • School Operations`}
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
            message="Could not load school administration metrics."
            onRetry={() => void query.refetch()}
          />
        ) : query.data ? (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <DashboardMetricCard
                label="Pending Approvals"
                value={query.data.pendingApprovalsCount}
                tone={query.data.pendingApprovalsCount > 0 ? "warning" : "success"}
                onPress={() => router.push("/(admin)/approvals")}
              />
              {metrics.slice(0, 5).map((m) => (
                <DashboardMetricCard
                  key={m.key}
                  label={m.label}
                  value={m.value}
                  hint={m.subtitle}
                  tone="accent"
                />
              ))}
            </View>

            <QuickActionGrid
              actions={[
                {
                  key: "approvals",
                  label: t("Approvals"),
                  icon: <CheckCheck size={18} color={colors.accent} />,
                  onPress: () => router.push("/(admin)/approvals"),
                },
                {
                  key: "people",
                  label: t("People"),
                  icon: <Users size={18} color={colors.accent} />,
                  onPress: () => router.push("/(admin)/people"),
                },
                {
                  key: "reports",
                  label: t("Reports"),
                  icon: <BarChart3 size={18} color={colors.accent} />,
                  onPress: () => router.push("/(admin)/reports"),
                },
                {
                  key: "ops",
                  label: "Campus Ops Desks",
                  icon: <Briefcase size={18} color={colors.accent} />,
                  onPress: () => router.push("/(admin)/operations"),
                },
              ]}
            />

            {(query.data.dashboard?.alerts ?? []).length > 0 ? (
              <AppCard title="Operational Alerts">
                {query.data.dashboard!.alerts!.map((al, i) => (
                  <Text key={al.id ?? i} style={{ fontSize: 13, color: colors.text }}>
                    • {al.title}
                  </Text>
                ))}
              </AppCard>
            ) : null}

            <AppCard
              title="Advanced Web Administration"
              subtitle="Desktop website builder, ledger configuration, and workflow canvas remain safely on web."
            >
              <AppButton
                label="Open Full Web Portal"
                variant="outline"
                onPress={() => void Linking.openURL(`${query.data!.webPortalOrigin}/portal`)}
                icon={<ExternalLink size={15} color={colors.accent} />}
              />
            </AppCard>
          </View>
        ) : null}
      </RoleGuard>
    </AppScreen>
  );
}
