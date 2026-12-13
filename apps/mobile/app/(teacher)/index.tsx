import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Bell, BookOpen, Briefcase, CheckSquare, ClipboardCheck, FileSpreadsheet, Users } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  DashboardMetricCard,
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
  const { colors } = useAppTheme();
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
        <AppHeader
          title={bootstrap.user.fullName}
          subtitle={`${bootstrap.school.name} • Teacher`}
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
          <AppSkeleton lines={6} height={38} />
        ) : query.isError ? (
          <AppErrorState
            message={query.error instanceof Error ? query.error.message : "Could not load teacher home."}
            onRetry={() => void query.refetch()}
          />
        ) : query.data ? (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <DashboardMetricCard
                label="Today's Periods"
                value={query.data.todayPeriods.length}
                tone="accent"
              />
              <DashboardMetricCard
                label="Pending Reviews"
                value={query.data.pendingHomeworkReviews}
                hint="Homework submissions"
                tone={query.data.pendingHomeworkReviews > 0 ? "warning" : "default"}
                onPress={() => router.push("/(teacher)/submission-review")}
              />
              <DashboardMetricCard
                label="Attendance Drafts"
                value={query.data.pendingAttendanceDrafts}
                tone="default"
                onPress={() => router.push("/(teacher)/attendance")}
              />
              <DashboardMetricCard
                label="Assigned Subjects"
                value={query.data.assignedClasses.length}
                onPress={() => router.push("/(teacher)/classes")}
              />
            </View>

            <QuickActionGrid
              actions={[
                {
                  key: "att",
                  label: "Mark Attendance",
                  icon: <CheckSquare size={18} color={colors.accent} />,
                  onPress: () => router.push("/(teacher)/attendance"),
                },
                {
                  key: "hw-new",
                  label: "Assign Homework",
                  icon: <BookOpen size={18} color={colors.accent} />,
                  onPress: () => router.push("/(teacher)/homework-create"),
                },
                {
                  key: "marks",
                  label: t("Marks"),
                  icon: <FileSpreadsheet size={18} color={colors.accent} />,
                  onPress: () => router.push("/(teacher)/marks"),
                },
                {
                  key: "plans",
                  label: t("Lesson plans"),
                  icon: <ClipboardCheck size={18} color={colors.accent} />,
                  onPress: () => router.push("/(teacher)/lesson-plans"),
                },
                {
                  key: "ptm",
                  label: "PTM Inbox",
                  icon: <Users size={18} color={colors.accent} />,
                  onPress: () => router.push("/(teacher)/meetings"),
                },
                {
                  key: "emp",
                  label: "My HR & Payslips",
                  icon: <Briefcase size={18} color={colors.accent} />,
                  onPress: () => router.push("/(employee)"),
                },
              ]}
            />

            <AppCard title="Today's Teaching Periods">
              {query.data.todayPeriods.length === 0 ? (
                <AppEmptyState
                  title="No periods scheduled today"
                  description="Assigned teaching periods and substitution duties appear here."
                />
              ) : (
                <View style={{ gap: 8 }}>
                  {query.data.todayPeriods.map((p) => (
                    <TimetableCard
                      key={p.id}
                      subjectName={p.subjectName}
                      startTime={p.startTime}
                      endTime={p.endTime}
                      teacherName={[p.className, p.sectionName].filter(Boolean).join(" - ")}
                      roomCode={p.roomCode}
                    />
                  ))}
                </View>
              )}
            </AppCard>
          </View>
        ) : null}
      </RoleGuard>
    </AppScreen>
  );
}
