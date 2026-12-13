import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Bell, BookCheck, CalendarCheck, FileSpreadsheet, Library, QrCode } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  DashboardMetricCard,
  HomeworkCard,
  QuickActionGrid,
  TimetableCard,
} from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { RoleGuard, WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import { AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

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
  const { colors } = useAppTheme();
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

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <AppHeader
          title={query.data?.profile?.fullName ?? bootstrap.user.fullName}
          subtitle={
            [
              bootstrap.school.shortName ?? bootstrap.school.name,
              query.data?.profile?.className,
              query.data?.profile?.sectionName,
            ]
              .filter(Boolean)
              .join(" • ") || "Student Portal"
          }
          rightAction={
            <Bell
              size={22}
              color={colors.text}
              onPress={() => router.push("/(shared)/notifications")}
            />
          }
        />
      }
    >
      <WorkspaceSwitcher
        bootstrap={bootstrap}
        activeRole={activeRole}
        onSelectRole={(role) => {
          setActiveRole(role);
          router.replace(homeRouteForRole(role) as never);
        }}
        onOpenWorkspaceModal={() => router.push("/(workspace)/select")}
      />

      <RoleGuard allowed={allowed}>
        {query.isLoading ? (
          <AppSkeleton lines={6} height={36} />
        ) : query.isError ? (
          <AppErrorState
            message={query.error instanceof Error ? query.error.message : "Could not load student home."}
            onRetry={() => void query.refetch()}
          />
        ) : query.data ? (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <DashboardMetricCard
                label={t("Attendance")}
                value={
                  query.data.attendanceSummary.percentage !== null
                    ? `${query.data.attendanceSummary.percentage}%`
                    : "-"
                }
                hint={`${query.data.attendanceSummary.presentDays}/${query.data.attendanceSummary.recordedDays} days`}
                tone="success"
                onPress={() => router.push("/(student)/attendance")}
              />
              <DashboardMetricCard
                label={t("Homework")}
                value={query.data.pendingHomeworkCount}
                hint="Pending tasks"
                tone={query.data.pendingHomeworkCount > 0 ? "warning" : "default"}
                onPress={() => router.push("/(student)/homework")}
              />
              <DashboardMetricCard
                label={t("Results")}
                value={query.data.publishedResultsCount}
                hint="Published exams"
                tone="accent"
                onPress={() => router.push("/(student)/results")}
              />
              <DashboardMetricCard
                label="Library Due"
                value={query.data.libraryReminders.length}
                hint="Issued books"
                onPress={() => router.push("/(student)/campus")}
              />
            </View>

            <QuickActionGrid
              actions={[
                {
                  key: "hw",
                  label: t("Homework"),
                  icon: <BookCheck size={18} color={colors.accent} />,
                  onPress: () => router.push("/(student)/homework"),
                },
                {
                  key: "att",
                  label: t("Attendance"),
                  icon: <CalendarCheck size={18} color={colors.accent} />,
                  onPress: () => router.push("/(student)/attendance"),
                },
                {
                  key: "quiz",
                  label: "Quizzes",
                  icon: <FileSpreadsheet size={18} color={colors.accent} />,
                  onPress: () => router.push("/(student)/quizzes"),
                },
                {
                  key: "campus",
                  label: "Library & Bus",
                  icon: <Library size={18} color={colors.accent} />,
                  onPress: () => router.push("/(student)/campus"),
                },
              ]}
            />

            <AppCard title="Today's Classes" subtitle="Verified school timetable">
              {query.data.todayClasses.length === 0 ? (
                <AppEmptyState
                  title="No classes scheduled today"
                  description="Check the full weekly calendar or holiday schedule."
                />
              ) : (
                <View style={{ gap: 8 }}>
                  {query.data.todayClasses.map((slot) => (
                    <TimetableCard
                      key={slot.id}
                      subjectName={slot.subjectName}
                      startTime={slot.startTime}
                      endTime={slot.endTime}
                      teacherName={slot.teacherName}
                      roomCode={slot.classroomCode}
                    />
                  ))}
                </View>
              )}
            </AppCard>

            {query.data.pendingHomework.length > 0 ? (
              <AppCard title="Pending Homework">
                <View style={{ gap: 8 }}>
                  {query.data.pendingHomework.map((hw) => (
                    <HomeworkCard
                      key={hw.id}
                      title={hw.title}
                      subjectName={hw.subjectName}
                      dueDate={hw.dueAt ? hw.dueAt.slice(0, 10) : null}
                      status="PENDING"
                      onPress={() => router.push(`/(student)/homework/${hw.id}` as never)}
                    />
                  ))}
                </View>
              </AppCard>
            ) : null}

            {query.data.upcomingExaminations.length > 0 ? (
              <AppCard title="Upcoming Examinations">
                {query.data.upcomingExaminations.map((ex) => (
                  <View key={ex.id} style={{ paddingVertical: 4 }}>
                    <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>{ex.title}</Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                      {ex.startDate} to {ex.endDate}
                    </Text>
                  </View>
                ))}
              </AppCard>
            ) : null}

            {query.data.announcements.length > 0 ? (
              <AppCard title="School Announcements">
                {query.data.announcements.map((a) => (
                  <Text key={a.id} style={{ fontSize: 13, color: colors.text }}>
                    • {a.title}
                  </Text>
                ))}
              </AppCard>
            ) : null}

            <AppCard
              title="Student Utilities"
              subtitle="Verify library barcode or switch workspaces"
            >
              <QuickActionGrid
                actions={[
                  {
                    key: "scan",
                    label: t("Scan QR / Barcode"),
                    icon: <QrCode size={18} color={colors.accent} />,
                    onPress: () => router.push("/(shared)/scanner"),
                  },
                  {
                    key: "docs",
                    label: t("My documents"),
                    icon: <FileSpreadsheet size={18} color={colors.accent} />,
                    onPress: () => router.push("/(student)/documents"),
                  },
                ]}
              />
            </AppCard>
          </View>
        ) : null}
      </RoleGuard>
    </AppScreen>
  );
}
