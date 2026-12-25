import React, { useMemo } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  MessageSquare,
  PackageSearch,
  QrCode,
  ShieldAlert,
  UserPlus,
} from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { getSchoolDateIso } from "@arclivo/operations/front-office";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import { SchoolBranding, WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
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
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  buildReceptionAttentionItems,
  hasReceptionPermission,
  type ReceptionistDashboardPayload,
} from "@/features/receptionist/receptionist-api";
import { useReceptionistLocale } from "@/features/receptionist/receptionist-locale";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function ReceptionistHomeScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useReceptionistLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";

  const canVisitors = hasReceptionPermission(bootstrap, "visitors.view", "visitors.create");
  const canCreateVisitors = hasReceptionPermission(bootstrap, "visitors.create");
  const canEnquiries = hasReceptionPermission(
    bootstrap,
    "school.admission_enquiries.view",
    "school.contact_enquiries.view",
    "school.admission_applications.view",
  );
  const canInbox = hasReceptionPermission(bootstrap, "school.communication.inbox.view");

  const dashQ = useQuery({
    queryKey: ["rec-dashboard", schoolId, branchId, epoch],
    enabled: Boolean(schoolId) && (canVisitors || canEnquiries || canInbox),
    queryFn: ({ signal }) =>
      mobileApi.get<ReceptionistDashboardPayload>(MOBILE_ENDPOINTS.dashboard("receptionist"), {
        signal,
      }),
  });

  const pendingPickups = useMemo(
    () => (dashQ.data?.pickupReleases ?? []).filter((p) => p.status === "REQUESTED"),
    [dashQ.data?.pickupReleases],
  );

  if (!bootstrap) return null;

  if (!canVisitors && !canEnquiries && !canInbox) {
    return (
      <AppScreen>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const data = dashQ.data;
  const counts = data?.counts;
  const attention = buildReceptionAttentionItems(data, {
    canViewVisitors: canVisitors,
    canViewEnquiries: canEnquiries,
    canViewInbox: canInbox,
  });

  const todayLabel = data?.todayIso ?? getSchoolDateIso(new Date(), data?.timezone ?? bootstrap.school.timezone ?? "UTC");

  return (
    <AppScreen
      refreshing={dashQ.isRefetching}
      onRefresh={() => void dashQ.refetch()}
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
              schoolCode={`${t("Receptionist")} • ${bootstrap.user.fullName}`}
              logoUrl={bootstrap.school.logoUrl}
            />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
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

      {dashQ.isLoading ? (
        <DashboardSkeleton />
      ) : dashQ.isError ? (
        <ApiQueryErrorState
          error={dashQ.error}
          onRetry={() => void dashQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {pendingPickups.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Student Early Departure")} />
              <SurfaceGroup>
                {pendingPickups.slice(0, 3).map((pickup, idx, arr) => (
                  <ListRow
                    key={pickup.id}
                    title={pickup.studentName ?? `Student ${pickup.admissionNumber ?? ""}`}
                    subtitle={`Pickup by ${pickup.pickupPersonName} • Guardian: ${pickup.guardianName ?? "Verified"}`}
                    leading={
                      <ShieldAlert
                        size={18}
                        color={pickup.authorizationValid === false ? colors.error : colors.warning}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    trailing={
                      <StatusIndicator
                        label={pickup.authorizationValid === false ? "HOLD" : t("Pending")}
                        tone={pickup.authorizationValid === false ? "error" : "warning"}
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push("/(receptionist)/pickup-releases" as never)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Reception Overview")} actionLabel={todayLabel} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {canVisitors ? (
                <>
                  <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                    <MetricTile
                      label={t("Active Visitors")}
                      value={counts?.activeVisitors ?? 0}
                      tone={(counts?.expiredPasses ?? 0) > 0 ? "warning" : "accent"}
                      onPress={() => router.push("/(receptionist)/visitors" as never)}
                    />
                  </View>
                  <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                    <MetricTile
                      label={t("Today's Visitors")}
                      value={counts?.todaysVisitors ?? 0}
                      onPress={() => router.push("/(receptionist)/visitors" as never)}
                    />
                  </View>
                  <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                    <MetricTile
                      label={t("Scheduled Appointments")}
                      value={counts?.pendingAppointments ?? 0}
                      tone="accent"
                      onPress={() => router.push("/(receptionist)/appointments" as never)}
                    />
                  </View>
                  <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                    <MetricTile
                      label={t("Pending Pickups")}
                      value={counts?.pendingPickupsCount ?? 0}
                      tone={(counts?.pendingPickupsCount ?? 0) > 0 ? "error" : "success"}
                      onPress={() => router.push("/(receptionist)/pickup-releases" as never)}
                    />
                  </View>
                </>
              ) : null}
              {canEnquiries ? (
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile
                    label={t("Admission Enquiries")}
                    value={counts?.pendingEnquiriesCount ?? 0}
                    tone="warning"
                    onPress={() => router.push("/(receptionist)/enquiries" as never)}
                  />
                </View>
              ) : null}
              {canVisitors ? (
                <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
                  <MetricTile
                    label={t("Lost & Found")}
                    value={counts?.foundItemsCount ?? 0}
                    onPress={() => router.push("/(receptionist)/lost-found" as never)}
                  />
                </View>
              ) : null}
            </View>
          </View>

          {attention.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Needs Attention")} />
              <SurfaceGroup>
                {attention.map((item, idx) => (
                  <ListRow
                    key={item.id}
                    title={item.title}
                    subtitle={item.subtitle}
                    leading={
                      <AlertTriangle
                        size={17}
                        color={
                          item.tone === "error"
                            ? colors.error
                            : item.tone === "warning"
                              ? colors.warning
                              : colors.accent
                        }
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    trailing={
                      <StatusIndicator
                        label={item.tone === "error" ? "URGENT" : "ACTION"}
                        tone={item.tone}
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={idx < attention.length - 1}
                    onPress={() => router.push(item.route as never)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : (
            <EmptyState
              title="Front desk queue clear"
              description="No expired visitor passes or pending pickup handovers right now"
            />
          )}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Quick Actions")} />
            <SurfaceGroup>
              {canCreateVisitors ? (
                <ListRow
                  title={t("Register Visitor")}
                  subtitle="Walk-in or scheduled check-in & pass"
                  leading={<UserPlus size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() =>
                    router.push({ pathname: "/(receptionist)/visitors", params: { mode: "CHECKIN" } } as never)
                  }
                />
              ) : null}
              {canVisitors ? (
                <ListRow
                  title={t("Scan Visitor Pass")}
                  subtitle="Verify QR token & checkout status"
                  leading={<QrCode size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() =>
                    router.push({ pathname: "/(receptionist)/visitors", params: { mode: "SCAN" } } as never)
                  }
                />
              ) : null}
              {canEnquiries ? (
                <ListRow
                  title={t("New Enquiry")}
                  subtitle="Log admission lead, call or general enquiry"
                  leading={<MessageSquare size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(receptionist)/enquiries" as never)}
                />
              ) : null}
              {canVisitors ? (
                <ListRow
                  title={t("Book Appointment")}
                  subtitle="Schedule host visit & check slot conflicts"
                  leading={<CalendarClock size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(receptionist)/appointments" as never)}
                />
              ) : null}
              {canVisitors ? (
                <ListRow
                  title={t("Lost & Found")}
                  subtitle="Log found items or verify claim returns"
                  leading={<PackageSearch size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(receptionist)/lost-found" as never)}
                />
              ) : null}
            </SurfaceGroup>
          </View>
        </View>
      )}
    </AppScreen>
  );
}
