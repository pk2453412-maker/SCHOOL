import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Bell, Bus, CalendarClock, CreditCard, FileText, Users } from "lucide-react-native";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { DashboardMetricCard, QuickActionGrid } from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { ChildSwitcher, RoleGuard, WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import { AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface ParentDashboardPayload {
  children: Array<{ id: string; fullName: string; can_access_academics: boolean; can_access_fees: boolean }>;
  selectedChild: { id: string; fullName: string; can_access_academics: boolean; can_access_fees: boolean } | null;
  homeworkCount: number;
  resultsCount: number;
  feeSummary: {
    totals?: { outstandingDecimal?: string; overdueDecimal?: string };
  } | null;
  announcements: Array<{ id: string; title: string }>;
  transportHostel: {
    transport: {
      routeName: string;
      latestTripStatus: string | null;
      latestTripEvent: string | null;
      liveLocation: { available: boolean; reason?: string; freshnessSeconds?: number };
    } | null;
    hostel: { hostelName: string; roomNumber: string } | null;
  } | null;
}

export default function ParentHomeScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const allowed = Boolean(bootstrap?.workspaces.availableRoles.includes("PARENT"));
  const childrenList = bootstrap?.workspaces.identities.children ?? [];

  const query = useQuery({
    queryKey: ["parent-dashboard", bootstrap?.school.id, selectedChildId, epoch],
    queryFn: () =>
      mobileApi.get<ParentDashboardPayload>(
        buildQueryPath(MOBILE_ENDPOINTS.dashboard("parent"), { studentId: selectedChildId }),
      ),
    enabled: allowed,
  });

  if (!bootstrap) return null;
  const outstandingAmount = Number(query.data?.feeSummary?.totals?.outstandingDecimal ?? "0");

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <AppHeader
          title={`Welcome, ${bootstrap.user.fullName}`}
          subtitle={bootstrap.school.name}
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
        <ChildSwitcher
          childrenList={childrenList}
          selectedChildId={selectedChildId}
          onSelectChild={setSelectedChildId}
        />

        {childrenList.length === 0 ? (
          <AppEmptyState
            title="No verified children linked"
            description="Guardian access only displays children verified by your school registrar. Submit a support enquiry if a sibling link is missing."
            actionLabel="Contact School Office"
            onAction={() => router.push("/(shared)/requests")}
          />
        ) : query.isLoading ? (
          <AppSkeleton lines={6} height={40} />
        ) : query.isError ? (
          <AppErrorState
            message={query.error instanceof Error ? query.error.message : "Could not load parent dashboard."}
            onRetry={() => void query.refetch()}
          />
        ) : query.data ? (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <DashboardMetricCard
                label="Fee Balance"
                value={
                  query.data.selectedChild?.can_access_fees
                    ? formatCurrency(outstandingAmount, bootstrap.school.currency)
                    : "Restricted"
                }
                tone={outstandingAmount > 0 ? "warning" : "success"}
                onPress={() => router.push("/(parent)/fees")}
              />
              <DashboardMetricCard
                label={t("Homework")}
                value={query.data.homeworkCount}
                hint="Assigned items"
                onPress={() => router.push("/(parent)/academics")}
              />
              <DashboardMetricCard
                label={t("Results")}
                value={query.data.resultsCount}
                hint="Published records"
                tone="accent"
                onPress={() => router.push("/(parent)/academics")}
              />
            </View>

            <QuickActionGrid
              actions={[
                {
                  key: "fees",
                  label: t("Fees"),
                  icon: <CreditCard size={18} color={colors.accent} />,
                  onPress: () => router.push("/(parent)/fees"),
                },
                {
                  key: "leave",
                  label: t("Leave"),
                  icon: <CalendarClock size={18} color={colors.accent} />,
                  onPress: () => router.push("/(parent)/leave"),
                },
                {
                  key: "ptm",
                  label: "PTM Meetings",
                  icon: <Users size={18} color={colors.accent} />,
                  onPress: () => router.push("/(parent)/meetings"),
                },
                {
                  key: "bus",
                  label: "Transport & Hostel",
                  icon: <Bus size={18} color={colors.accent} />,
                  onPress: () => router.push("/(parent)/transport-hostel"),
                },
                {
                  key: "docs",
                  label: t("Documents"),
                  icon: <FileText size={18} color={colors.accent} />,
                  onPress: () => router.push("/(parent)/documents"),
                },
              ]}
            />

            {query.data.transportHostel?.transport ? (
              <AppCard
                title="Transport Status"
                subtitle={query.data.transportHostel.transport.routeName}
              >
                <Text style={{ fontSize: 13, color: colors.text }}>
                  Trip: {query.data.transportHostel.transport.latestTripStatus ?? "No recent trip"}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                  {query.data.transportHostel.transport.latestTripEvent ??
                    query.data.transportHostel.transport.liveLocation.reason ??
                    "Boarding and drop verification events appear here."}
                </Text>
              </AppCard>
            ) : null}

            {query.data.announcements.length > 0 ? (
              <AppCard title="School Notices">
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
