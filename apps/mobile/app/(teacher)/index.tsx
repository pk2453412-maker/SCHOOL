import { TeacherActions, TeacherOverview } from "@/features/teacher/TeacherOverview";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { resolveLiveTeacherSchedule, teacherDate } from "@arclivo/portal-core";
import { Bell, BookOpen, Search, Users } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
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
  const { colors, spacing, touchTargets } = useAppTheme();
  const { t, deviceLocaleTag } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);

  const dashQ = useTeacherDashboard();
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const data = useMemo(
    () => (dashQ.data ? resolveLiveTeacherSchedule(dashQ.data, new Date(nowTick)) : undefined),
    [dashQ.data, nowTick],
  );

  const unreadCount = data?.unreadNotificationsCount ?? 0;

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
        accessibilityLabel={
          unreadCount > 0 ? `${t("Notifications")} (${unreadCount})` : t("Notifications")
        }
        onPress={() => router.push("/(shared)/notifications")}
        style={{
          minWidth: touchTargets.iconButtonSize,
          minHeight: touchTargets.iconButtonSize,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View>
          <Bell size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
          {unreadCount > 0 ? (
            <View
              style={{
                position: "absolute",
                top: -2,
                right: -2,
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: colors.error,
              }}
            />
          ) : null}
        </View>
      </Pressable>
    </View>
  );

  const isTimetableUnavailable = data?.unavailableSections?.includes("timetable") ?? false;
  const isExamsUnavailable = data?.unavailableSections?.includes("exams") ?? false;
  const isAnnouncementsUnavailable = data?.unavailableSections?.includes("announcements") ?? false;

  return (
    <AppScreen
      refreshing={dashQ.isRefetching}
      onRefresh={() => void dashQ.refetch()}
      header={
        <AppHeader
          title={data?.employeeName ?? bootstrap?.user.fullName ?? t("Teacher")}
          subtitle={[
            data?.schoolName ?? bootstrap?.school.shortName ?? bootstrap?.school.name,
            data?.branchName,
            data?.academicSessionName ?? bootstrap?.academicSession.currentSession?.name,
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
      ) : dashQ.isError && !data ? (
        <ApiQueryErrorState error={dashQ.error} onRetry={() => void dashQ.refetch()} />
      ) : data ? (
        <View style={{ gap: spacing.lg }}>
          {dashQ.isError ? (
            <SectionHeader
              title={t("Unable to reach Arclivo School Cloud. Check your connection and retry.")}
              actionLabel={t("Retry")}
              onActionPress={() => void dashQ.refetch()}
            />
          ) : null}

          <TeacherOverview data={data} onRetry={() => void dashQ.refetch()} />

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Today's Timetable")}
              actionLabel={t("Weekly")}
              onActionPress={() => router.push("/(teacher)/schedule")}
            />
            {isTimetableUnavailable ? (
              <EmptyState
                title={t("Timetable temporarily unavailable")}
                actionLabel={t("Retry")}
                onAction={() => void dashQ.refetch()}
              />
            ) : data.todayPeriods.length === 0 ? (
              <EmptyState
                title={
                  data.holiday ||
                  t(
                    data.hasTeachingAssignment === false
                      ? "No teaching classes are currently assigned to your account in this session."
                      : "No periods scheduled today",
                  )
                }
              />
            ) : (
              <SurfaceGroup>
                {data.todayPeriods.map((p, idx, arr) => {
                  const isNow = p.id === data.currentPeriod?.id;
                  const isNext = !isNow && p.id === data.nextPeriod?.id;
                  return (
                    <ListRow
                      key={p.id}
                      title={`${p.subjectName} · ${p.className}${p.sectionName ? ` ${p.sectionName}` : ""}`}
                      subtitle={[
                        `${p.startTime}–${p.endTime}`,
                        p.roomCode ? `${t("Room")} ${p.roomCode}` : null,
                        p.isSubstitute ? t("Substitute") : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      trailing={
                        isNow || isNext ? (
                          <StatusIndicator
                            label={t(isNow ? "Now" : "Next")}
                            tone={isNow ? "success" : "info"}
                            showIcon={false}
                          />
                        ) : undefined
                      }
                      showDivider={idx < arr.length - 1}
                      onPress={() => router.push("/(teacher)/schedule")}
                    />
                  );
                })}
              </SurfaceGroup>
            )}
          </View>

          <TeacherActions data={data} />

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

          {data.access?.exams !== false ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Upcoming exams")}
                actionLabel={t("All")}
                onActionPress={() => router.push("/(teacher)/examinations")}
              />
              {isExamsUnavailable ? (
                <EmptyState
                  title={t("Unable to load upcoming exams")}
                  actionLabel={t("Retry")}
                  onAction={() => void dashQ.refetch()}
                />
              ) : (data.upcomingExams ?? []).length === 0 ? (
                <EmptyState title={t("No upcoming exams")} />
              ) : (
                <SurfaceGroup>
                  {(data.upcomingExams ?? []).slice(0, 3).map((ex, idx, arr) => {
                    const isOngoing =
                      ex.status === "IN_PROGRESS" ||
                      ex.status === "MARKS_ENTRY" ||
                      (ex.startDate <= data.todayDate &&
                        (!ex.endDate || ex.endDate >= data.todayDate));
                    return (
                      <ListRow
                        key={ex.id}
                        leading={
                          <BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                        }
                        title={ex.name}
                        subtitle={teacherDate(ex.startDate, deviceLocaleTag) || ex.startDate}
                        trailing={
                          <StatusIndicator
                            label={t(isOngoing ? "Ongoing" : "Scheduled")}
                            tone={isOngoing ? "success" : "info"}
                            showIcon={false}
                          />
                        }
                        showChevron
                        showDivider={idx < arr.length - 1}
                        onPress={() => router.push("/(teacher)/examinations")}
                      />
                    );
                  })}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Announcements")}
              actionLabel={t("All")}
              onActionPress={() => router.push("/(teacher)/announcements")}
            />
            {isAnnouncementsUnavailable ? (
              <EmptyState
                title={t("Unable to load announcements")}
                actionLabel={t("Retry")}
                onAction={() => void dashQ.refetch()}
              />
            ) : (data.announcements ?? []).length === 0 ? (
              <EmptyState title={t("No recent announcements")} />
            ) : (
              <SurfaceGroup>
                {(data.announcements ?? []).slice(0, 4).map((ann, idx, arr) => (
                  <ListRow
                    key={ann.id}
                    title={ann.title}
                    onPress={() => router.push("/(teacher)/announcements")}
                    subtitle={[
                      ann.publishedAt ? teacherDate(ann.publishedAt, deviceLocaleTag) : null,
                      ann.content,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      ann.priority && ann.priority !== "NORMAL" ? (
                        <StatusIndicator
                          label={t(ann.priority)}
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
