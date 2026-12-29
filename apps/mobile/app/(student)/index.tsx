import { classifyAssignmentStatus, studentSchoolDate } from "@arclivo/portal-core";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  BookOpen,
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
  NetworkStatusBanner,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useAuthorizedBinaryUri } from "@/features/student/student-storage";
import { useStudentDashboard } from "@/features/student/student-queries";
import { StudentOverview } from "@/features/student/StudentOverview";
import { BrandedLogoMark } from "@/components/branding/BrandedLogoMark";
import { useAuthStore } from "@/stores/auth.store";

export default function StudentHomeScreen() {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { t } = useAppLocale();
  const caps = useMobileCapabilities();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const { data, isLoading, error, refetch, isRefetching } = useStudentDashboard();

  const photoUri = useAuthorizedBinaryUri(data?.profile.photoUrl, Boolean(data?.profile.photoUrl));

  const studentName = data?.profile.name ?? bootstrap?.user.fullName ?? t("Student");
  const schoolName = data?.profile.schoolName ?? bootstrap?.school.name ?? "School";
  const logoUri = useAuthorizedBinaryUri(
    data?.profile.schoolLogoUrl,
    Boolean(data?.profile.schoolLogoUrl),
  );

  const headerRight = (
    <View
      style={{ position: "relative", flexDirection: "row", alignItems: "center", gap: spacing.xs }}
    >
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
          position: "relative",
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
              { backgroundColor: colors.accent, borderColor: colors.surface },
            ]}
          />
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("Profile")}
        onPress={() => router.push({ pathname: "/(student)/profile", params: { tab: "profile" } })}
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
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            backgroundColor: colors.surface,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <BrandedLogoMark
            schoolName={schoolName}
            logoUrl={logoUri}
            size={38}
            surfaceColor={colors.accentSoft}
            foregroundColor={colors.accent}
          />
          <AppText variant="rowTitle" style={{ flex: 1, fontWeight: "700" }} numberOfLines={2}>
            {schoolName}
          </AppText>
          {headerRight}
        </View>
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

          <StudentOverview data={data} />
          {caps.canViewOwnHomework && !data.unavailableSections?.includes("homework") && (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Assignments")}
                actionLabel={t("All")}
                onActionPress={() => router.push("/(student)/homework")}
              />
              {data.pendingHomework.length > 0 ? (
                <SurfaceGroup>
                  {data.pendingHomework.slice(0, 4).map((hw, idx, arr) => {
                    const dueDate = hw.dueAt && studentSchoolDate(hw.dueAt, data.schoolTimezone);
                    const state = classifyAssignmentStatus(hw, data.todayDate, data.schoolTimezone);
                    const isOverdue = state === "OVERDUE";
                    const label = isOverdue
                      ? "Overdue"
                      : state === "DRAFT"
                        ? "Draft"
                        : state === "RETURNED"
                          ? "Returned for correction"
                          : state === "DUE_TODAY"
                            ? "Due today"
                            : "Upcoming";
                    return (
                      <ListRow
                        key={hw.id}
                        title={hw.title}
                        subtitle={`${hw.subject.name}${hw.dueAt ? ` · ${t("Due date")}: ${dueDate}` : ""}`}
                        leading={
                          <ClipboardList
                            size={18}
                            color={isOverdue ? colors.error : colors.accent}
                            strokeWidth={ICON_STROKE_WIDTH}
                          />
                        }
                        trailing={
                          <StatusIndicator
                            label={t(label)}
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
                    leading={
                      <CheckCircle2
                        size={18}
                        color={colors.success}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    showDivider={false}
                  />
                </SurfaceGroup>
              )}
            </View>
          )}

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
                    leading={
                      <Sparkles size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                    }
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
              leading={
                <GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
              }
              showChevron
              onPress={() => router.push("/(student)/id-card")}
            />
            <ListRow
              title={t("Document Center")}
              subtitle={t("All authorized PDFs & records")}
              leading={
                <FileText size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
              }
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
