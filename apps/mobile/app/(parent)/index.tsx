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
  NetworkStatusBanner,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useParentDashboard, useSwitchParentChild } from "@/features/parent/parent-queries";
import { ParentOverview } from "@/features/parent/ParentOverview";
import { studentSchoolDate } from "@arclivo/portal-core";
import { formatMinorCurrency } from "@/features/parent/parent-widgets";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentHomeScreen() {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { t, formatCurrency, language } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const dashboardQ = useParentDashboard(activeChild?.id);
  const data = dashboardQ.data;
  const currency = data?.feeSummary?.currency ?? bootstrap?.school.currency ?? "INR";

  const missing = new Set(data?.unavailableSections);
  const academics = activeChild?.can_access_academics;
  const [now, setNow] = React.useState(Date.now);
  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const meeting =
    academics &&
    data?.meetings?.bookings
      ?.filter(
        (row) =>
          row.studentId === activeChild?.id &&
          ["CONFIRMED", "PENDING"].includes(row.status) &&
          Date.parse(row.endTime) > now,
      )
      .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))[0];
  const overdueMinor = Number(data?.feeSummary?.totals?.totalOverdueMinor ?? 0);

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
      onRefresh={activeChild ? () => void dashboardQ.refetch() : undefined}
      header={
        <AppHeader
          title={bootstrap?.school.shortName || bootstrap?.school.name || t("Home")}
          subtitle={t("Parent Portal")}
          rightAction={headerActions}
        />
      }
    >
      <NetworkStatusBanner />

      <AppText variant="screenTitle" style={{ fontWeight: "700" }}>
        {t("Overview")}
      </AppText>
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
      ) : dashboardQ.isPending && !data ? (
        <DashboardSkeleton />
      ) : dashboardQ.isError || !activeChild || !data ? (
        <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
      ) : (
        <View style={{ gap: spacing.md }}>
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

          <ParentOverview child={activeChild} data={data} currency={currency} />
          {meeting && (
            <SurfaceGroup>
              <ListRow
                title={meeting.title}
                subtitle={[meeting.meetingDate, meeting.teacherName, meeting.location]
                  .filter(Boolean)
                  .join(" · ")}
                onPress={() => router.push("/(parent)/meetings")}
                showChevron
                showDivider={false}
              />
            </SurfaceGroup>
          )}
          {academics && !missing.has("examinations") && data.upcomingExam && (
            <SurfaceGroup>
              <ListRow
                title={data.upcomingExam.name}
                subtitle={
                  t("Upcoming Exam") +
                  " · " +
                  new Date(
                    data.upcomingExam.startDate.slice(0, 10) + "T12:00:00Z",
                  ).toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", {
                    timeZone: "UTC",
                    day: "numeric",
                    month: "short",
                  })
                }
                onPress={() => router.push("/(parent)/examinations")}
                showChevron
                showDivider={false}
              />
            </SurfaceGroup>
          )}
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
              ]
                .filter(({ route }) => {
                  if (route === "/(parent)/leave") return activeChild?.can_access_attendance;
                  if (route === "/(parent)/timetable") return activeChild?.can_access_academics;
                  if (route === "/(parent)/documents") return activeChild?.can_access_documents;
                  return true;
                })
                .map((action) => {
                  const IconComp = action.Icon;
                  return (
                    <Pressable
                      key={action.route}
                      accessibilityRole="button"
                      accessibilityLabel={action.label}
                      onPress={() => router.push(action.route)}
                      style={{
                        width: "25%",
                        flexGrow: 1,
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

          {academics && !missing.has("homework") && (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Homework")}
                actionLabel={t("See all")}
                onActionPress={() => router.push("/(parent)/homework")}
              />
              {!data?.homework?.length ? (
                <EmptyState title={t("No active homework")} />
              ) : (
                <SurfaceGroup>
                  {data.homework.slice(0, 3).map((hw, idx, arr) => {
                    const subStatus = hw.state ?? hw.submissions?.[0]?.status;
                    return (
                      <ListRow
                        key={hw.id}
                        title={hw.title}
                        subtitle={[
                          hw.subject?.name,
                          hw.dueAt
                            ? `${t("Due")}: ${studentSchoolDate(hw.dueAt, bootstrap?.school.timezone)}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        trailing={
                          <StatusIndicator
                            label={t(
                              subStatus === "DUE_TODAY"
                                ? "Due today"
                                : subStatus === "OVERDUE"
                                  ? "Overdue"
                                  : subStatus === "RETURNED"
                                    ? "Returned"
                                    : subStatus === "DRAFT"
                                      ? "Draft"
                                      : "Pending",
                            )}
                            tone={subStatus === "OVERDUE" ? "error" : "warning"}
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
          )}

          {academics && (data?.recentFeedback?.length ?? 0) > 0 ? (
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

          {activeChild.can_receive_notices && (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Notices & Events")}
                actionLabel={t("Updates")}
                onActionPress={() => router.push("/(parent)/messages")}
              />
              {!data?.notices?.length &&
              !data?.announcements?.length &&
              !data?.upcomingEvents?.length ? (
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
                      subtitle: `${studentSchoolDate(ev.startAt, bootstrap?.school.timezone)}${ev.venue ? ` · ${ev.venue}` : ""}`,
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
                            tone={
                              item.badge === "EMERGENCY" || item.badge === "HIGH" ? "error" : "info"
                            }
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
          )}

          {activeChild?.can_access_fees && !missing.has("fees") && overdueMinor > 0 ? (
            <SurfaceGroup>
              <ListRow
                leading={
                  <CreditCard size={18} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />
                }
                title={t("Overdue fee installment requires attention")}
                subtitle={`${formatMinorCurrency(overdueMinor, currency, formatCurrency)} ${t("overdue")}`}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(parent)/fees")}
              />
            </SurfaceGroup>
          ) : null}

          {academics && (
            <SurfaceGroup>
              <ListRow
                leading={
                  <GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                }
                title={t("Academic Performance & Report Cards")}
                subtitle={t("View grades, syllabus coverage and published results")}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(parent)/performance")}
              />
            </SurfaceGroup>
          )}
        </View>
      )}
    </AppScreen>
  );
}
