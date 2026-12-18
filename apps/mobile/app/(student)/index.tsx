import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  Bell,
  BookCheck,
  Calendar,
  FileSpreadsheet,
  Library,
  Megaphone,
  QrCode,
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

interface StudentDashboardPayload {
  profile: {
    fullName?: string;
    admissionNumber?: string;
    className?: string | null;
    sectionName?: string | null;
  } | null;
  todayClasses: Array<{
    id: string;
    subjectName: string;
    startTime: string;
    endTime: string;
    teacherName?: string | null;
    classroomCode?: string | null;
  }>;
  pendingHomeworkCount: number;
  pendingHomework: Array<{
    id: string;
    title: string;
    subjectName?: string | null;
    dueAt?: string | null;
  }>;
  upcomingExaminations: Array<{ id: string; title: string; startDate: string; endDate: string }>;
  attendanceSummary: {
    recordedDays: number;
    presentDays: number;
    absentDays: number;
    unmarkedDays: number;
    percentage: number | null;
  };
  publishedResultsCount: number;
  announcements: Array<{ id: string; title: string; publishedAt?: string | null }>;
  unreadNotificationCount: number;
  libraryReminders: Array<{ id: string; title: string; dueAt: string; status: string }>;
}

export default function StudentHomeScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const allowed = Boolean(bootstrap?.workspaces.availableRoles.includes("STUDENT"));

  const query = useQuery({
    queryKey: ["student-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<StudentDashboardPayload>(MOBILE_ENDPOINTS.dashboard("student")),
    enabled: allowed,
  });

  if (!bootstrap) return null;

  const studentName = query.data?.profile?.fullName ?? bootstrap.user.fullName;
  const classSubtitle =
    [query.data?.profile?.className, query.data?.profile?.sectionName].filter(Boolean).join(" • ") ||
    bootstrap.school.shortName ||
    bootstrap.school.name;

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <DashboardHeader
          title={studentName}
          contextLabel={classSubtitle}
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
                icon={<Avatar name={studentName} size={30} />}
                onPress={() => router.push("/(student)/profile")}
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
                label={t("Attendance")}
                value={
                  query.data.attendanceSummary.percentage !== null
                    ? `${query.data.attendanceSummary.percentage}%`
                    : "—"
                }
                hint={`${query.data.attendanceSummary.presentDays}/${query.data.attendanceSummary.recordedDays} days`}
                tone="success"
                onPress={() => router.push("/(student)/attendance")}
              />
              <MetricTile
                label={t("Pending Homework")}
                value={query.data.pendingHomeworkCount}
                hint={query.data.pendingHomeworkCount > 0 ? t("Pending") : t("All caught up")}
                tone={query.data.pendingHomeworkCount > 0 ? "warning" : "primary"}
                onPress={() => router.push("/(student)/homework")}
              />
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Today's Classes")}
                actionLabel={t("Calendar")}
                onActionPress={() => router.push("/(student)/calendar")}
              />
              {query.data.todayClasses.length === 0 ? (
                <EmptyState title={t("No classes today")} />
              ) : (
                <AgendaList
                  items={query.data.todayClasses.map((slot, idx) => ({
                    id: slot.id,
                    startTime: slot.startTime,
                    endTime: slot.endTime,
                    title: slot.subjectName,
                    subtitle: slot.teacherName,
                    location: slot.classroomCode ? `Room ${slot.classroomCode}` : null,
                    isHighlight: idx === 0,
                    badgeText: idx === 0 ? t("Next class") : undefined,
                  }))}
                />
              )}
            </View>

            {query.data.pendingHomework.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader
                  title={t("Pending Homework")}
                  actionLabel={t("Tasks")}
                  onActionPress={() => router.push("/(student)/homework")}
                />
                <SurfaceGroup>
                  {query.data.pendingHomework.slice(0, 4).map((hw, idx, arr) => (
                    <ListRow
                      key={hw.id}
                      title={hw.title}
                      subtitle={[hw.subjectName, hw.dueAt ? `Due ${hw.dueAt.slice(0, 10)}` : null]
                        .filter(Boolean)
                        .join(" • ")}
                      leading={<BookCheck size={17} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={<StatusIndicator label={t("Pending")} tone="warning" showIcon={false} />}
                      showChevron
                      showDivider={idx < arr.length - 1}
                      onPress={() => router.push(`/(student)/homework/${hw.id}` as never)}
                    />
                  ))}
                </SurfaceGroup>
              </View>
            ) : null}

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Quick Actions")} />
              <SurfaceGroup>
                <ListRow
                  title={t("Timetable")}
                  leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(student)/calendar")}
                />
                <ListRow
                  title={t("Results")}
                  trailing={
                    <StatusIndicator label={String(query.data.publishedResultsCount)} tone="accent" showIcon={false} />
                  }
                  leading={<Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(student)/results")}
                />
                <ListRow
                  title="Quizzes"
                  leading={<FileSpreadsheet size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(student)/quizzes")}
                />
                <ListRow
                  title="Library & Transport"
                  leading={<Library size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(student)/campus")}
                />
                <ListRow
                  title={t("Scan QR / Barcode")}
                  leading={<QrCode size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(shared)/scanner")}
                />
              </SurfaceGroup>
            </View>

            {query.data.upcomingExaminations.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t("Upcoming Examinations")} />
                <SurfaceGroup>
                  {query.data.upcomingExaminations.map((ex, idx, arr) => (
                    <ListRow
                      key={ex.id}
                      title={ex.title}
                      subtitle={`${ex.startDate} – ${ex.endDate}`}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              </View>
            ) : null}

            {query.data.announcements.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t("Announcements")} />
                <SurfaceGroup>
                  {query.data.announcements.slice(0, 3).map((a, idx, arr) => (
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
