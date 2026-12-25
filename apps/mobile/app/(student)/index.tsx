import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  GraduationCap,
  Search,
  Sparkles,
} from "lucide-react-native";
import {
  AppScreen,
  AppText,
  Avatar,
  DashboardSkeleton,
  EmptyState,
  ErrorState,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  NetworkStatusBanner,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useAuthorizedBinaryUri } from "@/features/student/student-storage";
import { useStudentDashboard } from "@/features/student/student-queries";
import { formatMinutesAsClock, TimetableAgendaList } from "@/features/student/student-widgets";
import { useAuthStore } from "@/stores/auth.store";

function scheduleBannerMeta(
  state: string,
  holidayName: string | null,
  examName: string | null,
  t: (k: string) => string,
) {
  switch (state) {
    case "HOLIDAY":
      return {
        label: t("School closed today"),
        detail: holidayName || t("Holiday"),
        tone: "info" as const,
      };
    case "WEEKEND":
      return {
        label: t("Weekend break"),
        detail: t("No classes scheduled"),
        tone: "neutral" as const,
      };
    case "EXAM_PERIOD":
      return {
        label: t("Examination period"),
        detail: examName || t("Upcoming Examinations"),
        tone: "warning" as const,
      };
    case "BEFORE_SCHOOL":
      return {
        label: t("Before school hours"),
        detail: t("Today's Schedule"),
        tone: "info" as const,
      };
    case "IN_SCHOOL":
      return {
        label: t("Classes in progress"),
        detail: t("Today's Schedule"),
        tone: "accent" as const,
      };
    case "AFTER_SCHOOL":
      return {
        label: t("Classes finished for today"),
        detail: t("Today's Schedule"),
        tone: "success" as const,
      };
    default:
      return {
        label: t("No classes scheduled"),
        detail: t("Calendar"),
        tone: "neutral" as const,
      };
  }
}

export default function StudentHomeScreen() {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const { data, isLoading, error, refetch, isRefetching } = useStudentDashboard();

  const photoUri = useAuthorizedBinaryUri(data?.profile.photoUrl, Boolean(data?.profile.photoUrl));

  const studentName = data?.profile.name ?? bootstrap?.user.fullName ?? t("Student");
  const schoolName = data?.profile.schoolName ?? bootstrap?.school.name ?? "School";
  const classSection = data?.profile.className
    ? `${data.profile.className}${data.profile.sectionName ? ` · ${data.profile.sectionName}` : ""}`
    : data?.profile.admissionNumber ?? "";

  const statusMeta = useMemo(
    () =>
      data
        ? scheduleBannerMeta(
            data.scheduleState,
            data.todayHolidayName,
            data.activeExamPeriod?.name ?? null,
            t,
          )
        : null,
    [data, t],
  );

  const visibleTodaySlots = useMemo(
    () => (data?.todayClasses ?? []).filter((s) => !s.isBreak).slice(0, 4),
    [data?.todayClasses],
  );

  const headerRight = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("Search")}
        onPress={() => router.push("/(student)/search")}
        style={{
          minWidth: touchTargets.iconButtonSize,
          minHeight: touchTargets.iconButtonSize,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radius.md,
        }}
      >
        <Search size={19} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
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
          borderRadius: radius.md,
        }}
      >
        <Bell size={19} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
        {(data?.unreadNotificationCount ?? 0) > 0 ? (
          <View
            style={[
              styles.badgeDot,
              { backgroundColor: colors.error, borderColor: colors.surface },
            ]}
          />
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("Profile")}
        onPress={() => router.push("/(student)/profile")}
        style={{ paddingLeft: 2 }}
      >
        <Avatar name={studentName} uri={photoUri} size={32} />
      </Pressable>
    </View>
  );

  return (
    <AppScreen
      refreshing={isRefetching}
      onRefresh={() => void refetch()}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          pattern="dashboard"
          title={studentName}
          subtitle={`${schoolName}${classSection ? ` · ${classSection}` : ""}`}
          rightAction={headerRight}
        />
      }
    >
      {isLoading ? (
        <DashboardSkeleton />
      ) : error || !data ? (
        <ErrorState
          title={t("Unable to load dashboard")}
          message={toConciseErrorMessage(error)}
          onRetry={() => void refetch()}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {data.unavailableSections?.length ? (
            <View accessibilityRole="alert">
              <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs }}>
                <StatusIndicator
                  label={t("Some dashboard information is temporarily unavailable.")}
                  tone="warning"
                />
                <AppText variant="meta" tone="secondary">
                  {t("Pull to refresh after reconnecting.")}
                </AppText>
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Context-aware Next Class / Exam / Holiday Focus */}
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              {statusMeta ? <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} /> : null}
              <AppText variant="micro" tone="secondary" tabular>
                {data.todayDate}
              </AppText>
            </View>

            {data.scheduleState === "EXAM_PERIOD" && data.todayExamSchedules.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/(student)/examinations")}
                style={{ gap: 4, paddingTop: 2 }}
              >
                <AppText variant="sectionTitle">
                  {data.todayExamSchedules[0]!.subjectName}
                </AppText>
                <AppText variant="meta" tone="secondary" tabular>
                  {formatMinutesAsClock(data.todayExamSchedules[0]!.startMinute)}–
                  {formatMinutesAsClock(data.todayExamSchedules[0]!.endMinute)}
                  {data.todayExamSchedules[0]!.roomCode
                    ? ` · ${data.todayExamSchedules[0]!.roomCode}`
                    : ""}
                </AppText>
              </Pressable>
            ) : data.nextClass ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  data.nextClass?.subjectId
                    ? router.push(`/(student)/subjects/${data.nextClass.subjectId}`)
                    : router.push("/(student)/calendar")
                }
                style={{ gap: 4, paddingTop: 2 }}
              >
                <AppText variant="micro" tone="secondary">
                  {data.nextClass.isCurrentPeriod ? t("Current period") : t("Up next")}
                </AppText>
                <AppText variant="sectionTitle" numberOfLines={1}>
                  {data.nextClass.subjectName}
                </AppText>
                <AppText variant="meta" tone="secondary" tabular>
                  {data.nextClass.startTime}–{data.nextClass.endTime}
                  {data.nextClass.teacherName ? ` · ${data.nextClass.teacherName}` : ""}
                  {data.nextClass.roomCode ? ` · ${data.nextClass.roomCode}` : ""}
                </AppText>
              </Pressable>
            ) : (
              <View style={{ gap: 2, paddingTop: 2 }}>
                <AppText variant="rowTitle">{statusMeta?.label}</AppText>
                <AppText variant="meta" tone="secondary">
                  {statusMeta?.detail}
                </AppText>
              </View>
            )}
          </SurfaceGroup>

          {/* Daily Summary Grid */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile
              label={t("Today's Classes")}
              value={(data.todayClasses ?? []).filter((c) => !c.isBreak).length}
              tone="primary"
              onPress={() => router.push("/(student)/calendar")}
            />
            <MetricTile
              label={t("Pending Homework")}
              value={data.pendingHomeworkCount}
              tone={data.pendingHomeworkCount > 0 ? "warning" : "success"}
              onPress={() => router.push("/(student)/homework")}
            />
            <MetricTile
              label={t("Attendance")}
              value={
                data.attendanceSummary.percentage !== null
                  ? `${Math.round(data.attendanceSummary.percentage)}%`
                  : "—"
              }
              hint={data.attendanceSummary.todayStatus !== "NOT_MARKED" ? t(data.attendanceSummary.todayStatus) : undefined}
              tone="accent"
              onPress={() => router.push("/(student)/attendance")}
            />
            <MetricTile
              label={t("Examinations")}
              value={data.upcomingExaminations.length}
              tone="primary"
              onPress={() => router.push("/(student)/examinations")}
            />
          </View>

          {/* Today's Timetable Preview */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Today's Schedule")}
              actionLabel={t("Agenda")}
              onActionPress={() => router.push("/(student)/calendar")}
            />
            {visibleTodaySlots.length > 0 ? (
              <TimetableAgendaList
                slots={visibleTodaySlots}
                onSelectSlot={(slot) =>
                  slot.subjectId
                    ? router.push(`/(student)/subjects/${slot.subjectId}`)
                    : router.push("/(student)/calendar")
                }
              />
            ) : (
              <SurfaceGroup>
                <ListRow
                  title={data.todayHolidayName ?? t("No classes scheduled")}
                  subtitle={t("View weekly timetable and school calendar")}
                  leading={<Calendar size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(student)/calendar")}
                />
              </SurfaceGroup>
            )}
          </View>

          {/* Important Tasks */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Important Tasks")}
              actionLabel={t("All")}
              onActionPress={() => router.push("/(student)/homework")}
            />
            {data.pendingHomework.length > 0 ? (
              <SurfaceGroup>
                {data.pendingHomework.slice(0, 4).map((hw, idx, arr) => {
                  const dueDate = hw.dueAt?.slice(0, 10);
                  const isOverdue = Boolean(dueDate && dueDate < data.todayDate);
                  return (
                    <ListRow
                      key={hw.id}
                      title={hw.title}
                      subtitle={`${hw.subject.name}${hw.dueAt ? ` · ${t("Due date")}: ${hw.dueAt.slice(0, 10)}` : ""}`}
                      leading={
                        <ClipboardList
                          size={18}
                          color={isOverdue ? colors.error : colors.accent}
                          strokeWidth={ICON_STROKE_WIDTH}
                        />
                      }
                      trailing={
                        <StatusIndicator
                          label={isOverdue ? t("Overdue") : t("Upcoming")}
                          tone={isOverdue ? "error" : "warning"}
                        />
                      }
                      showChevron
                      showDivider={idx < arr.length - 1}
                      onPress={() => router.push(`/(student)/homework/${hw.id}`)}
                    />
                  );
                })}
              </SurfaceGroup>
            ) : (
              <SurfaceGroup>
                <ListRow
                  title={t("No pending homework")}
                  subtitle={t("All caught up")}
                  leading={<CheckCircle2 size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                  showDivider={false}
                />
              </SurfaceGroup>
            )}
          </View>

          {/* Recent Updates & Quick Academic Access */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Recent Updates")}
              actionLabel={t("Notices")}
              onActionPress={() => router.push("/(student)/notices")}
            />
            {data.announcements.length > 0 ? (
              <SurfaceGroup>
                {data.announcements.slice(0, 3).map((item, idx, arr) => (
                  <ListRow
                    key={item.id}
                    title={item.title}
                    subtitle={`${item.category} · ${item.publishedAt.slice(0, 10)}`}
                    leading={<Sparkles size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push("/(student)/notices")}
                  />
                ))}
              </SurfaceGroup>
            ) : (
              <EmptyState
                title={t("No new notifications")}
                description={t("Recent school notices appear here.")}
              />
            )}
          </View>

          {/* Quick Shortcuts */}
          <SurfaceGroup>
            <ListRow
              title={t("Subjects")}
              subtitle={t("Syllabus, chapters, lessons & study materials")}
              leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(student)/learning")}
            />
            <ListRow
              title={t("Online Quizzes")}
              subtitle={t("Timed assessments & practice")}
              leading={<Clock size={18} color={colors.info} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(student)/quizzes")}
            />
            <ListRow
              title={t("Digital ID Card")}
              subtitle={t("ID card, report cards & certificates")}
              leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(student)/id-card")}
            />
            <ListRow
              title={t("Document Center")}
              subtitle={t("All authorized PDFs & records")}
              leading={<FileText size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(student)/documents")}
            />
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  badgeDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
});
