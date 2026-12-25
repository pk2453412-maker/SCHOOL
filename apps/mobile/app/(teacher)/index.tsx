import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  FileSpreadsheet,
  NotebookPen,
  PlusSquare,
  Search,
  Users,
} from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  NetworkStatusBanner,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { useTeacherDashboard } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
export type { TeacherDashboardPayload } from "@/features/teacher/teacher-types";

export default function TeacherHomeScreen() {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);

  const dashQ = useTeacherDashboard();
  const data = dashQ.data;

  const headerActions = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("Search")}
        onPress={() => router.push("/(teacher)/search")}
        style={{
          minWidth: touchTargets.iconButtonSize,
          minHeight: touchTargets.iconButtonSize,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Search size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("Notifications")}
        onPress={() => router.push("/(shared)/notifications")}
        style={{
          minWidth: touchTargets.iconButtonSize,
          minHeight: touchTargets.iconButtonSize,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Bell size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
      </Pressable>
    </View>
  );

  return (
    <AppScreen
      refreshing={dashQ.isRefetching}
      onRefresh={() => void dashQ.refetch()}
      header={
        <AppHeader
          title={bootstrap?.user.fullName ?? t("Teacher")}
          subtitle={[
            bootstrap?.school.shortName || bootstrap?.school.name,
            bootstrap?.academicSession.currentSession?.name,
          ]
            .filter(Boolean)
            .join(" · ")}
          rightAction={headerActions}
        />
      }
    >
      <NetworkStatusBanner />

      {bootstrap && activeRole ? (
        <WorkspaceSwitcher
          bootstrap={bootstrap}
          activeRole={activeRole}
          onSelectRole={(nextRole) => {
            setActiveRole(nextRole);
            router.replace(homeRouteForRole(nextRole) as never);
          }}
        />
      ) : null}

      {dashQ.isLoading && !data ? (
        <DashboardSkeleton />
      ) : dashQ.isError ? (
        <ApiQueryErrorState error={dashQ.error} onRetry={() => void dashQ.refetch()} />
      ) : data ? (
        <View style={{ gap: spacing.lg }}>
          {data.currentPeriod || data.nextPeriod ? (
            <SurfaceGroup>
              {data.currentPeriod ? (
                <ListRow
                  title={`${t("Current Class")}: ${data.currentPeriod.subjectName}`}
                  subtitle={`${data.currentPeriod.startTime}–${data.currentPeriod.endTime} · ${data.currentPeriod.className}${data.currentPeriod.sectionName ? ` ${data.currentPeriod.sectionName}` : ""}${data.currentPeriod.roomCode ? ` · ${t("Room")} ${data.currentPeriod.roomCode}` : ""}`}
                  trailing={
                    <StatusIndicator
                      label={data.currentPeriod.isSubstitute ? t("Substitute") : t("Now")}
                      tone={data.currentPeriod.isSubstitute ? "warning" : "success"}
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={Boolean(data.nextPeriod)}
                  onPress={() => router.push("/(teacher)/schedule")}
                />
              ) : null}
              {data.nextPeriod ? (
                <ListRow
                  title={`${t("Next Class")}: ${data.nextPeriod.subjectName}`}
                  subtitle={`${data.nextPeriod.startTime}–${data.nextPeriod.endTime} · ${data.nextPeriod.className}${data.nextPeriod.sectionName ? ` ${data.nextPeriod.sectionName}` : ""}${data.nextPeriod.roomCode ? ` · ${t("Room")} ${data.nextPeriod.roomCode}` : ""}`}
                  trailing={
                    <StatusIndicator
                      label={data.nextPeriod.isSubstitute ? t("Substitute") : t("Scheduled")}
                      tone={data.nextPeriod.isSubstitute ? "warning" : "accent"}
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(teacher)/schedule")}
                />
              ) : null}
            </SurfaceGroup>
          ) : null}

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Pending Attendance")}
                value={data.pendingAttendanceDrafts}
                tone={data.pendingAttendanceDrafts > 0 ? "warning" : "success"}
                onPress={() => router.push("/(teacher)/attendance")}
              />
            </View>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Homework to Review")}
                value={data.pendingHomeworkReviews}
                tone={data.pendingHomeworkReviews > 0 ? "accent" : "primary"}
                onPress={() => router.push("/(teacher)/submission-review")}
              />
            </View>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Pending Marks")}
                value={data.pendingMarksCount}
                tone={data.pendingMarksCount > 0 ? "warning" : "primary"}
                onPress={() => router.push("/(teacher)/marks")}
              />
            </View>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("PTM Requests")}
                value={data.meetingRequestsCount}
                tone={data.meetingRequestsCount > 0 ? "accent" : "primary"}
                onPress={() => router.push("/(teacher)/meetings")}
              />
            </View>
          </View>

          <SurfaceGroup>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {[
                { label: t("Attendance"), Icon: CheckSquare, route: "/(teacher)/attendance" as const },
                { label: t("New Homework"), Icon: PlusSquare, route: "/(teacher)/homework-create" as const },
                { label: t("Review"), Icon: ClipboardCheck, route: "/(teacher)/submission-review" as const },
                { label: t("Enter Marks"), Icon: FileSpreadsheet, route: "/(teacher)/marks" as const },
                { label: t("Timetable"), Icon: Calendar, route: "/(teacher)/schedule" as const },
                { label: t("Lesson Plan"), Icon: NotebookPen, route: "/(teacher)/lesson-plans" as const },
              ].map((qa) => {
                const IconComp = qa.Icon;
                return (
                  <Pressable
                    key={qa.route}
                    accessibilityRole="button"
                    accessibilityLabel={qa.label}
                    onPress={() => router.push(qa.route)}
                    style={{
                      width: "33.33%",
                      minHeight: Math.max(64, touchTargets.controlHeight + 12),
                      alignItems: "center",
                      justifyContent: "center",
                      paddingVertical: spacing.sm,
                      paddingHorizontal: 4,
                      gap: 6,
                    }}
                  >
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: radius.md,
                        backgroundColor: colors.accentSoft,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <IconComp size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                    </View>
                    <AppText variant="micro" numberOfLines={2} style={{ textAlign: "center" }}>
                      {qa.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </SurfaceGroup>

          {data.isClassTeacher ? (
            <SurfaceGroup>
              <ListRow
                leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                title={t("Class Teacher Workspace")}
                subtitle={t("Homeroom attendance, student leave approvals and remarks")}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(teacher)/class-teacher")}
              />
            </SurfaceGroup>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Today's Timetable")}
              actionLabel={t("Weekly")}
              onActionPress={() => router.push("/(teacher)/schedule")}
            />
            {data.todayPeriods.length === 0 ? (
              <EmptyState title={t("No periods scheduled today")} />
            ) : (
              <SurfaceGroup>
                {data.todayPeriods.map((p, idx, arr) => (
                  <ListRow
                    key={p.id}
                    title={`${p.subjectName} · ${p.className}${p.sectionName ? ` ${p.sectionName}` : ""}`}
                    subtitle={[`${p.startTime}–${p.endTime}`, p.roomCode ? `${t("Room")} ${p.roomCode}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      p.isSubstitute ? (
                        <StatusIndicator label={t("Sub")} tone="warning" showIcon={false} />
                      ) : undefined
                    }
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push("/(teacher)/schedule")}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          {(data.upcomingExams ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Upcoming Examinations")}
                actionLabel={t("All")}
                onActionPress={() => router.push("/(teacher)/examinations")}
              />
              <SurfaceGroup>
                {(data.upcomingExams ?? []).slice(0, 3).map((ex, idx, arr) => (
                  <ListRow
                    key={ex.id}
                    leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    title={ex.name}
                    subtitle={ex.startDate}
                    trailing={<StatusIndicator label={ex.status.replace(/_/g, " ")} tone="info" showIcon={false} />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push("/(teacher)/examinations")}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Announcements")}
              actionLabel={t("Manage")}
              onActionPress={() => router.push("/(teacher)/announcements")}
            />
            {(data.announcements ?? []).length === 0 ? (
              <EmptyState title={t("No recent announcements")} />
            ) : (
              <SurfaceGroup>
                {(data.announcements ?? []).slice(0, 4).map((ann, idx, arr) => (
                  <ListRow
                    key={ann.id}
                    title={ann.title}
                    subtitle={ann.content ?? ""}
                    trailing={
                      ann.priority ? (
                        <StatusIndicator
                          label={ann.priority}
                          tone={ann.priority === "EMERGENCY" ? "error" : "info"}
                          showIcon={false}
                        />
                      ) : undefined
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      ) : null}
    </AppScreen>
  );
}
