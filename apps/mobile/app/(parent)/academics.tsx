import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { HomeworkCard, ResultCard } from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AttendanceCalendar, type AttendanceDayStatus } from "@/components/forms/learning-attendance-widgets";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import { AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function ParentAcademicsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? null;
  const canAccess = Boolean(activeChild?.can_access_academics);

  const attendanceQ = useQuery({
    queryKey: ["parent-child-att", selectedChildId, epoch],
    queryFn: () =>
      mobileApi.get<{ days: Array<{ date: string; status: AttendanceDayStatus }>; recordedDays: number }>(
        buildQueryPath("/api/v1/school/self-service/parent/attendance", { studentId: selectedChildId }),
      ),
    enabled: Boolean(selectedChildId && canAccess),
  });

  const homeworkQ = useQuery({
    queryKey: ["parent-child-hw", selectedChildId, epoch],
    queryFn: () =>
      mobileApi.get<{
        assignments?: Array<{ id: string; title: string; dueAt?: string | null; subjectName?: string | null }>;
      }>(
        buildQueryPath("/api/v1/school/self-service/parent/homework", { studentId: selectedChildId }),
      ),
    enabled: Boolean(selectedChildId && canAccess),
  });

  const resultsQ = useQuery({
    queryKey: ["parent-child-res", selectedChildId, epoch],
    queryFn: () =>
      mobileApi.get<{
        results?: Array<{ id: string; examinationTitle: string; subjectName?: string | null; grade?: string | null; publishedAt?: string | null }>;
      }>(
        buildQueryPath("/api/v1/school/self-service/parent/results", { studentId: selectedChildId }),
      ),
    enabled: Boolean(selectedChildId && canAccess),
  });

  const hwRows = homeworkQ.data?.assignments ?? [];
  const resultRows = resultsQ.data?.results ?? [];

  return (
    <AppScreen
      refreshing={attendanceQ.isRefetching || homeworkQ.isRefetching || resultsQ.isRefetching}
      onRefresh={() => {
        void attendanceQ.refetch();
        void homeworkQ.refetch();
        void resultsQ.refetch();
      }}
      header={<AppHeader title={t("Academics")} subtitle={activeChild?.fullName ?? "Child progress"} />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      {!activeChild || !canAccess ? (
        <AppEmptyState
          title="Academic access unavailable"
          description="Your verified guardian link must enable academic visibility to view attendance, homework, and published grades. Guardians cannot impersonate students in timed quizzes."
        />
      ) : (
        <View style={{ gap: 14 }}>
          <AppCard title="Attendance History">
            {attendanceQ.isLoading ? (
              <AppSkeleton lines={3} height={36} />
            ) : attendanceQ.isError ? (
              <AppErrorState message="Could not load attendance history." />
            ) : (
              <AttendanceCalendar days={attendanceQ.data?.days ?? []} />
            )}
          </AppCard>

          <AppCard title="Assigned Homework">
            {homeworkQ.isLoading ? (
              <AppSkeleton lines={3} height={42} />
            ) : hwRows.length === 0 ? (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                No active homework assigned for {activeChild.fullName}.
              </Text>
            ) : (
              <View style={{ gap: 8 }}>
                {hwRows.slice(0, 8).map((hw) => (
                  <HomeworkCard
                    key={hw.id}
                    title={hw.title}
                    subjectName={hw.subjectName}
                    dueDate={hw.dueAt ? hw.dueAt.slice(0, 10) : null}
                    status="ASSIGNED"
                  />
                ))}
              </View>
            )}
          </AppCard>

          <AppCard title="Published Examination Results">
            {resultsQ.isLoading ? (
              <AppSkeleton lines={2} height={40} />
            ) : resultRows.length === 0 ? (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                No published examination grades available yet.
              </Text>
            ) : (
              <View style={{ gap: 8 }}>
                {resultRows.map((res) => (
                  <ResultCard
                    key={res.id}
                    examTitle={res.examinationTitle}
                    subjectSummary={res.subjectName ?? "Published grade"}
                    gradeOrScore={res.grade ?? "Published"}
                    publishedAt={res.publishedAt?.slice(0, 10) ?? null}
                    onDownloadReport={() => router.push("/(parent)/documents")}
                  />
                ))}
              </View>
            )}
          </AppCard>
        </View>
      )}
    </AppScreen>
  );
}
