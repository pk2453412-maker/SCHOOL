import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  BookOpen,
  Calendar,
  CreditCard,
  FileText,
  GraduationCap,
  Search,
  UserCheck,
} from "lucide-react-native";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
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
import { useAppLocale } from "@/localization/i18n";
import { useParentDashboard, useSwitchParentChild } from "@/features/parent/parent-queries";
import {
  attendanceToneMeta,
  formatMinorCurrency,
} from "@/features/parent/parent-widgets";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentHomeScreen() {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const dashboardQ = useParentDashboard(activeChild?.id);
  const data = dashboardQ.data;
  const currency = data?.feeSummary?.currency ?? bootstrap?.school.currency ?? "INR";

  const outstandingMinor = data?.feeSummary?.totals?.totalOutstandingMinor ?? "0";
  const overdueMinor = Number(data?.feeSummary?.totals?.totalOverdueMinor ?? 0);
  const attStatus = attendanceToneMeta(data?.todayAttendance?.status ?? "NOT_MARKED", t);

  const headerActions = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("Search")}
        onPress={() => router.push("/(parent)/search")}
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
      refreshing={dashboardQ.isRefetching}
      onRefresh={() => void dashboardQ.refetch()}
      header={
        <AppHeader
          title={bootstrap?.school.shortName || bootstrap?.school.name || t("Home")}
          subtitle={
            activeChild
              ? [activeChild.fullName, activeChild.className, activeChild.sectionName]
                  .filter(Boolean)
                  .join(" · ")
              : bootstrap?.user.fullName
          }
          rightAction={headerActions}
        />
      }
    >
      <NetworkStatusBanner />

      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(nextId) => {
          void switchChild(nextId);
        }}
      />

      {childrenList.length === 0 ? (
        <EmptyState
          title={t("No linked child profile")}
          description={t("Contact the school office to link your guardian account.")}
          actionLabel={t("Open Requests")}
          onAction={() => router.push("/(shared)/requests")}
        />
      ) : dashboardQ.isLoading && !data ? (
        <DashboardSkeleton />
      ) : dashboardQ.isError ? (
        <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {data?.unavailableSections?.length ? (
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

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Today's Attendance")}
                value={attStatus.label}
                hint={
                  data?.todayAttendance?.overallPercentage !== null &&
                  data?.todayAttendance?.overallPercentage !== undefined
                    ? `${data.todayAttendance.overallPercentage.toFixed(1)}% ${t("overall")}`
                    : t("Tap to inspect")
                }
                tone={
                  attStatus.tone === "info" || attStatus.tone === "neutral"
                    ? "primary"
                    : attStatus.tone
                }
                onPress={() => router.push("/(parent)/attendance")}
              />
            </View>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Pending Homework")}
                value={data?.homeworkCount ?? 0}
                hint={t("Due & active")}
                tone={(data?.homeworkCount ?? 0) > 0 ? "accent" : "primary"}
                onPress={() => router.push("/(parent)/homework")}
              />
            </View>
            {activeChild?.can_access_fees ? (
              <View style={{ width: "48.5%", flexGrow: 1 }}>
                <MetricTile
                  label={t("Outstanding Fees")}
                  value={formatMinorCurrency(outstandingMinor, currency, formatCurrency)}
                  hint={overdueMinor > 0 ? t("Overdue balance") : t("Account standing")}
                  tone={overdueMinor > 0 ? "error" : "primary"}
                  onPress={() => router.push("/(parent)/fees")}
                />
              </View>
            ) : null}
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Upcoming Exam")}
                value={data?.upcomingExam ? data.upcomingExam.name : t("None")}
                hint={data?.upcomingExam ? data.upcomingExam.startDate : t("View examinations")}
                tone={data?.upcomingExam ? "warning" : "primary"}
                onPress={() => router.push("/(parent)/examinations")}
              />
            </View>
          </View>

          <SurfaceGroup>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {[
                {
                  label: t("Apply Leave"),
                  Icon: Calendar,
                  route: "/(parent)/leave" as const,
                },
                {
                  label: t("Timetable"),
                  Icon: BookOpen,
                  route: "/(parent)/timetable" as const,
                },
                {
                  label: t("Child Profile"),
                  Icon: UserCheck,
                  route: "/(parent)/child-profile" as const,
                },
                {
                  label: t("Documents"),
                  Icon: FileText,
                  route: "/(parent)/documents" as const,
                },
              ].map((action) => {
                const IconComp = action.Icon;
                return (
                  <Pressable
                    key={action.route}
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    onPress={() => router.push(action.route)}
                    style={{
                      width: "25%",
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
                      {action.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </SurfaceGroup>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Today's Timetable")}
              actionLabel={t("See all")}
              onActionPress={() => router.push("/(parent)/timetable")}
            />
            {!(data?.todayTimetable?.length) ? (
              <EmptyState title={t("No classes scheduled today")} />
            ) : (
              <SurfaceGroup>
                {data.todayTimetable.slice(0, 4).map((slot, idx, arr) => (
                  <ListRow
                    key={slot.id}
                    title={slot.subjectName}
                    subtitle={[`${slot.startTime}–${slot.endTime}`, slot.teacherName, slot.roomName]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      slot.isCurrentPeriod ? (
                        <StatusIndicator label={t("Now")} tone="accent" showIcon={false} />
                      ) : slot.isCancelled ? (
                        <StatusIndicator label={t("Cancelled")} tone="error" showIcon={false} />
                      ) : undefined
                    }
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push("/(parent)/timetable")}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Homework")}
              actionLabel={t("See all")}
              onActionPress={() => router.push("/(parent)/homework")}
            />
            {!(data?.homework?.length) ? (
              <EmptyState title={t("No active homework")} />
            ) : (
              <SurfaceGroup>
                {data.homework.slice(0, 3).map((hw, idx, arr) => {
                  const subStatus = hw.submissions?.[0]?.status;
                  return (
                    <ListRow
                      key={hw.id}
                      title={hw.title}
                      subtitle={[hw.subject?.name, hw.dueAt ? `${t("Due")}: ${hw.dueAt.slice(0, 10)}` : null]
                        .filter(Boolean)
                        .join(" · ")}
                      trailing={
                        <StatusIndicator
                          label={subStatus ? t(subStatus.replace(/_/g, " ")) : t("Pending")}
                          tone={subStatus === "GRADED" ? "success" : subStatus === "SUBMITTED" ? "accent" : "warning"}
                          showIcon={false}
                        />
                      }
                      showChevron
                      showDivider={idx < arr.length - 1}
                      onPress={() =>
                        router.push({
                          pathname: "/(parent)/homework/[id]",
                          params: { id: hw.id },
                        })
                      }
                    />
                  );
                })}
              </SurfaceGroup>
            )}
          </View>

          {(data?.recentFeedback?.length ?? 0) > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Recent Teacher Feedback")} />
              <SurfaceGroup>
                {data!.recentFeedback.slice(0, 3).map((fb, idx, arr) => (
                  <ListRow
                    key={fb.id}
                    title={`${fb.subjectName} · ${fb.assignmentTitle}`}
                    subtitle={fb.feedbackText}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(parent)/homework/[id]",
                        params: { id: fb.assignmentId },
                      })
                    }
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Notices & Events")}
              actionLabel={t("Updates")}
              onActionPress={() => router.push("/(parent)/messages")}
            />
            {!(data?.notices?.length) && !(data?.announcements?.length) && !(data?.upcomingEvents?.length) ? (
              <EmptyState title={t("No recent announcements")} />
            ) : (
              <SurfaceGroup>
                {[
                  ...(data?.notices ?? []).slice(0, 2).map((n) => ({
                    id: `notice:${n.id}`,
                    title: n.title,
                    subtitle: n.summary || n.category,
                    badge: n.priority,
                    route: "/(parent)/messages" as const,
                  })),
                  ...(data?.announcements ?? []).slice(0, 2).map((a) => ({
                    id: `ann:${a.id}`,
                    title: a.title,
                    subtitle: a.content ?? "",
                    badge: a.priority ?? "NOTICE",
                    route: "/(parent)/messages" as const,
                  })),
                  ...(data?.upcomingEvents ?? []).slice(0, 2).map((ev) => ({
                    id: `evt:${ev.id}`,
                    title: ev.title,
                    subtitle: `${ev.startAt.slice(0, 10)}${ev.venue ? ` · ${ev.venue}` : ""}`,
                    badge: ev.category,
                    route: "/(parent)/calendar" as const,
                  })),
                ].map((item, idx, arr) => (
                  <ListRow
                    key={item.id}
                    title={item.title}
                    subtitle={item.subtitle}
                    trailing={
                      item.badge ? (
                        <StatusIndicator
                          label={item.badge}
                          tone={item.badge === "EMERGENCY" || item.badge === "HIGH" ? "error" : "info"}
                          showIcon={false}
                        />
                      ) : undefined
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => router.push(item.route)}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          {activeChild?.can_access_fees && overdueMinor > 0 ? (
            <SurfaceGroup>
              <ListRow
                leading={<CreditCard size={18} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
                title={t("Overdue fee installment requires attention")}
                subtitle={`${formatMinorCurrency(overdueMinor, currency, formatCurrency)} ${t("overdue")}`}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(parent)/fees")}
              />
            </SurfaceGroup>
          ) : null}

          <SurfaceGroup>
            <ListRow
              leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              title={t("Academic Performance & Report Cards")}
              subtitle={t("View grades, syllabus coverage and published results")}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(parent)/performance")}
            />
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
