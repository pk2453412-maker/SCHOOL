import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  BookOpen,
  Bus,
  CalendarClock,
  CreditCard,
  FileText,
  Megaphone,
  MessageSquare,
  Users,
} from "lucide-react-native";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { summarizeParentPublishedResult, type ParentPublishedResultRecord } from "@/features/workspace/parent-result-summary";
import {
  ApiQueryErrorState,
  AppScreen,
  Avatar,
  DashboardHeader,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  MetricTile,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { ChildSwitcher, RoleGuard, WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

interface ParentDashboardPayload {
  children: Array<{ id: string; fullName: string; can_access_academics: boolean; can_access_fees: boolean }>;
  selectedChild: { id: string; fullName: string; can_access_academics: boolean; can_access_fees: boolean } | null;
  homeworkCount: number;
  resultsCount: number;
  latestResults?: ParentPublishedResultRecord[];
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
  const { colors, spacing } = useAppTheme();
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
    queryFn: ({ signal }) =>
      mobileApi.get<ParentDashboardPayload>(
        buildQueryPath(MOBILE_ENDPOINTS.dashboard("parent"), { studentId: selectedChildId }),
        { signal },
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
        <DashboardHeader
          title={bootstrap.school.shortName ?? bootstrap.school.name}
          contextLabel={bootstrap.user.fullName}
          rightAction={
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <IconButton
                accessibilityLabel={t("Notifications")}
                badgeCount={bootstrap.unreadNotificationCount}
                icon={<Bell size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => router.push("/(shared)/notifications")}
              />
              <IconButton
                accessibilityLabel={t("Settings")}
                icon={<Avatar name={bootstrap.user.fullName} size={30} />}
                onPress={() => router.push("/(shared)/settings")}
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
        <ChildSwitcher
          childrenList={childrenList}
          selectedChildId={selectedChildId}
          onSelectChild={setSelectedChildId}
        />

        {childrenList.length === 0 ? (
          <EmptyState
            title="No linked students"
            description="Submit a request to link verified children."
            actionLabel="Contact School Office"
            onAction={() => router.push("/(shared)/requests")}
          />
        ) : query.isLoading ? (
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
                label={t("Fee Balance")}
                value={
                  query.data.selectedChild?.can_access_fees
                    ? formatCurrency(outstandingAmount, bootstrap.school.currency)
                    : "Restricted"
                }
                tone={outstandingAmount > 0 ? "warning" : "success"}
                onPress={() => router.push("/(parent)/fees")}
              />
              <MetricTile
                label={t("Homework")}
                value={query.data.homeworkCount}
                hint={`${query.data.resultsCount} ${t("Results")}`}
                tone="accent"
                onPress={() => router.push("/(parent)/academics")}
              />
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Quick Actions")} />
              <SurfaceGroup>
                <ListRow
                  title={t("Academics")}
                  leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(parent)/academics")}
                />
                <ListRow
                  title={t("Fees")}
                  leading={<CreditCard size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(parent)/fees")}
                />
                <ListRow
                  title={t("Leave")}
                  leading={<CalendarClock size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(parent)/leave")}
                />
                <ListRow
                  title="PTM Meetings"
                  leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(parent)/meetings")}
                />
                <ListRow
                  title={t("Messages")}
                  leading={<MessageSquare size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(parent)/messages")}
                />
                <ListRow
                  title={t("Documents")}
                  leading={<FileText size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(parent)/documents")}
                />
              </SurfaceGroup>
            </View>

            {query.data.latestResults?.length ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t("Recent Updates")} />
                <SurfaceGroup>
                  {query.data.latestResults.slice(0, 3).map((result, idx, items) => {
                    const summary = summarizeParentPublishedResult(result);
                    return (
                      <ListRow
                        key={summary.id}
                        title={summary.title}
                        subtitle={summary.subtitle}
                        trailing={<StatusIndicator label={summary.outcome} tone="accent" showIcon={false} />}
                        showChevron
                        showDivider={idx < items.length - 1}
                        onPress={() => router.push("/(parent)/academics")}
                      />
                    );
                  })}
                </SurfaceGroup>
              </View>
            ) : null}

            {query.data.transportHostel?.transport ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title="Transport" />
                <SurfaceGroup>
                  <ListRow
                    title={query.data.transportHostel.transport.routeName}
                    subtitle={
                      query.data.transportHostel.transport.latestTripEvent ??
                      query.data.transportHostel.transport.liveLocation.reason ??
                      "Boarding and drop verification"
                    }
                    leading={<Bus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={
                      <StatusIndicator
                        label={query.data.transportHostel.transport.latestTripStatus ?? "Scheduled"}
                        tone="info"
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={false}
                    onPress={() => router.push("/(parent)/transport-hostel")}
                  />
                </SurfaceGroup>
              </View>
            ) : null}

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
