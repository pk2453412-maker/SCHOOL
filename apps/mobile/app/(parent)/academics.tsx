import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { AttendanceCalendar, type AttendanceDayStatus } from "@/components/forms/learning-attendance-widgets";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentAcademicsScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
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
      header={<ScreenHeader title={t("Academics")} subtitle={activeChild?.fullName} />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      {!activeChild || !canAccess ? (
        <EmptyState
          title="Academic access unavailable"
          description="Guardian academic visibility must be enabled for this student."
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Attendance")} />
            {attendanceQ.isLoading ? (
              <ListSkeleton rows={3} />
            ) : attendanceQ.isError ? (
              <ApiQueryErrorState error={attendanceQ.error} onRetry={() => void attendanceQ.refetch()} />
            ) : (
              <AttendanceCalendar days={attendanceQ.data?.days ?? []} />
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Homework")} />
            {homeworkQ.isLoading ? (
              <ListSkeleton rows={3} />
            ) : hwRows.length === 0 ? (
              <EmptyState title="No active homework" />
            ) : (
              <SurfaceGroup>
                {hwRows.slice(0, 8).map((hw, idx, arr) => (
                  <ListRow
                    key={hw.id}
                    title={hw.title}
                    subtitle={[hw.subjectName, hw.dueAt ? `Due ${hw.dueAt.slice(0, 10)}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={<StatusIndicator label="Assigned" tone="info" showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Results")} />
            {resultsQ.isLoading ? (
              <ListSkeleton rows={2} />
            ) : resultRows.length === 0 ? (
              <EmptyState title="No published results yet" />
            ) : (
              <SurfaceGroup>
                {resultRows.map((res, idx) => (
                  <ListRow
                    key={res.id}
                    title={res.examinationTitle}
                    subtitle={[res.subjectName, res.publishedAt?.slice(0, 10)].filter(Boolean).join(" · ")}
                    trailing={<StatusIndicator label={res.grade ?? "Published"} tone="accent" showIcon={false} />}
                    showChevron
                    showDivider={idx < resultRows.length - 1}
                    onPress={() => router.push("/(parent)/documents")}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
