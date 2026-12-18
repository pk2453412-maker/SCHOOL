import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  BookOpen,
  Briefcase,
  CheckSquare,
  ClipboardCheck,
  FileSpreadsheet,
  Users,
} from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  AgendaList,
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
import { RoleGuard, WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export interface TeacherDashboardPayload {
  todayPeriods: Array<{
    id: string;
    startTime: string;
    endTime: string;
    subjectName: string;
    className: string;
    sectionName: string | null;
    roomCode: string | null;
  }>;
  assignedClasses: Array<{
    id: string;
    branchId: string;
    academicClassId: string;
    className: string;
    sectionId: string | null;
    sectionName: string | null;
    subjectId: string;
    subjectName: string;
  }>;
  digitalClassroomsCount: number;
  pendingAttendanceDrafts: number;
  pendingHomeworkReviews: number;
  assignmentsCount: number;
  lessonPlansCount: number;
  meetingRequestsCount: number;
}

export default function TeacherHomeScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const allowed = Boolean(bootstrap?.workspaces.availableRoles.includes("TEACHER"));

  const query = useQuery({
    queryKey: ["teacher-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TeacherDashboardPayload>(MOBILE_ENDPOINTS.dashboard("teacher")),
    enabled: allowed,
  });

  if (!bootstrap) return null;

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <DashboardHeader
          title={bootstrap.user.fullName}
          contextLabel={`${bootstrap.school.shortName ?? bootstrap.school.name} • ${t("Teacher")}`}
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
                label="Today's Periods"
                value={query.data.todayPeriods.length}
                tone="accent"
              />
              <MetricTile
                label="Pending Reviews"
                value={query.data.pendingHomeworkReviews}
                hint={`${query.data.pendingAttendanceDrafts} attendance drafts`}
                tone={query.data.pendingHomeworkReviews > 0 ? "warning" : "success"}
                onPress={() => router.push("/(teacher)/submission-review")}
              />
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Today's Schedule" />
              {query.data.todayPeriods.length === 0 ? (
                <EmptyState title={t("No classes today")} />
              ) : (
                <AgendaList
                  items={query.data.todayPeriods.map((p, idx) => ({
                    id: p.id,
                    startTime: p.startTime,
                    endTime: p.endTime,
                    title: p.subjectName,
                    subtitle: [p.className, p.sectionName].filter(Boolean).join(" - "),
                    location: p.roomCode ? `Room ${p.roomCode}` : null,
                    isHighlight: idx === 0,
                    badgeText: idx === 0 ? "Next" : undefined,
                  }))}
                />
              )}
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Quick Actions")} />
              <SurfaceGroup>
                <ListRow
                  title={t("Mark Attendance")}
                  leading={<CheckSquare size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    query.data.pendingAttendanceDrafts > 0 ? (
                      <StatusIndicator label={`${query.data.pendingAttendanceDrafts} drafts`} tone="warning" showIcon={false} />
                    ) : undefined
                  }
                  showChevron
                  onPress={() => router.push("/(teacher)/attendance")}
                />
                <ListRow
                  title={t("Assign Homework")}
                  leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(teacher)/homework-create")}
                />
                <ListRow
                  title={t("Marks")}
                  leading={<FileSpreadsheet size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(teacher)/marks")}
                />
                <ListRow
                  title={t("Lesson plans")}
                  leading={<ClipboardCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(teacher)/lesson-plans")}
                />
                <ListRow
                  title="PTM Inbox"
                  leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(teacher)/meetings")}
                />
                <ListRow
                  title="Employee HR & Payslips"
                  leading={<Briefcase size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(employee)")}
                />
              </SurfaceGroup>
            </View>
          </View>
        ) : null}
      </RoleGuard>
    </AppScreen>
  );
}
