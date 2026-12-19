import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { summarizeParentPublishedResult, type ParentPublishedResultRecord } from "@/features/workspace/parent-result-summary";
import { AttendanceCalendar, type AttendanceDayStatus } from "@/components/forms/learning-attendance-widgets";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  DocumentRow,
  EmptyState,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

function moveMonth(month: string, offset: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + offset, 1)).toISOString().slice(0, 7);
}

export default function ParentAcademicsScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t, deviceLocaleTag } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [month, setMonth] = useState(currentMonth);

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? null;
  const canAccess = Boolean(activeChild?.can_access_academics);
  const canAccessAttendance = Boolean(
    activeChild?.can_access_attendance ?? activeChild?.can_access_academics,
  );

  const attendanceQ = useQuery({
    queryKey: ["parent-child-att", selectedChildId, epoch, month],
    queryFn: ({ signal }) =>
      mobileApi.get<{ children: Array<{
        studentId: string;
        days: Array<{ date: string; status: AttendanceDayStatus; isLate?: boolean }>;
      }> }>(
        buildQueryPath("/api/v1/school/self-service/parent/attendance", { studentId: selectedChildId, month }),
        { signal },
      ),
    enabled: canAccessAttendance,
  });

  const homeworkQ = useQuery({
    queryKey: ["parent-child-hw", selectedChildId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{
        assignments?: Array<{
          id: string;
          title: string;
          dueAt?: string | null;
          subject?: { name: string } | null;
        }>;
      }>(
        buildQueryPath("/api/v1/school/self-service/parent/homework", { studentId: selectedChildId }),
        { signal },
      ),
    enabled: Boolean(selectedChildId && canAccess),
  });

  const resultsQ = useQuery({
    queryKey: ["parent-child-res", selectedChildId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{
        results?: ParentPublishedResultRecord[];
      }>(
        buildQueryPath("/api/v1/school/self-service/parent/results", { studentId: selectedChildId }),
        { signal },
      ),
    enabled: Boolean(selectedChildId && canAccess),
  });
  const reportCardsQ = useQuery({
    queryKey: ["parent-child-report-cards", selectedChildId, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ reportCards: Array<{
      id: string;
      issuedAt: string;
      examination: { name: string };
    }> }>(
      buildQueryPath("/api/v1/school/self-service/parent/report-cards", { studentId: selectedChildId }),
      { signal },
    ),
    enabled: canAccess,
  });

  const hwRows = homeworkQ.data?.assignments ?? [];
  const resultRows = resultsQ.data?.results ?? [];
  const attendanceDays = attendanceQ.data?.children.find(
    (child) => child.studentId === selectedChildId,
  )?.days ?? [];

  return (
    <AppScreen
      refreshing={attendanceQ.isRefetching || homeworkQ.isRefetching || resultsQ.isRefetching || reportCardsQ.isRefetching}
      onRefresh={() => {
        if (canAccessAttendance) void attendanceQ.refetch();
        if (canAccess) {
          void homeworkQ.refetch();
          void resultsQ.refetch();
          void reportCardsQ.refetch();
        }
      }}
      header={<ScreenHeader title={t("Academics")} subtitle={activeChild?.fullName} />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      {!activeChild || (!canAccess && !canAccessAttendance) ? (
        <EmptyState
          title="Academic access unavailable"
          description="Guardian academic visibility must be enabled for this student."
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {canAccessAttendance ? <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Attendance")} />
            <AppText variant="bodyMedium">
              {new Intl.DateTimeFormat(deviceLocaleTag, {
                year: "numeric", month: "long", timeZone: "UTC",
              }).format(new Date(`${month}-01T00:00:00Z`))}
            </AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <SecondaryButton label={t("Previous month")} compact onPress={() => setMonth(moveMonth(month, -1))} />
              <SecondaryButton label={t("Next month")} compact disabled={month >= currentMonth} onPress={() => setMonth(moveMonth(month, 1))} />
            </View>
            {attendanceQ.isLoading ? (
              <ListSkeleton rows={3} />
            ) : attendanceQ.isError ? (
              <ApiQueryErrorState error={attendanceQ.error} onRetry={() => void attendanceQ.refetch()} />
            ) : attendanceDays.length === 0 ? (
              <EmptyState title="No attendance recorded this month" />
            ) : (
              <AttendanceCalendar days={attendanceDays.map(({ date, status, isLate }) => ({
                date,
                status: status === "PRESENT" && isLate ? "LATE" : status,
              }))} />
            )}
          </View> : null}

          {canAccess ? <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Homework")} />
            {homeworkQ.isLoading ? (
              <ListSkeleton rows={3} />
            ) : homeworkQ.isError ? (
              <ApiQueryErrorState error={homeworkQ.error} onRetry={() => void homeworkQ.refetch()} />
            ) : hwRows.length === 0 ? (
              <EmptyState title="No active homework" />
            ) : (
              <SurfaceGroup>
                {hwRows.slice(0, 8).map((hw, idx, arr) => (
                  <ListRow
                    key={hw.id}
                    title={hw.title}
                    subtitle={[hw.subject?.name, hw.dueAt ? `Due ${hw.dueAt.slice(0, 10)}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={<StatusIndicator label="Assigned" tone="info" showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View> : null}

          {canAccess ? <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Results")} />
            {resultsQ.isLoading ? (
              <ListSkeleton rows={2} />
            ) : resultsQ.isError ? (
              <ApiQueryErrorState error={resultsQ.error} onRetry={() => void resultsQ.refetch()} />
            ) : resultRows.length === 0 ? (
              <EmptyState title="No published results yet" />
            ) : (
              <SurfaceGroup>
                {resultRows.map((res, idx) => {
                  const summary = summarizeParentPublishedResult(res);
                  return (
                    <ListRow
                      key={summary.id}
                      title={summary.title}
                      subtitle={summary.subtitle}
                      trailing={<StatusIndicator label={summary.outcome} tone="accent" showIcon={false} />}
                      showDivider={idx < resultRows.length - 1}
                    />
                  );
                })}
              </SurfaceGroup>
            )}
          </View> : null}
          {canAccess ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Report Cards")} />
              {reportCardsQ.isLoading ? <ListSkeleton rows={2} /> : reportCardsQ.isError ? (
                <ApiQueryErrorState error={reportCardsQ.error} onRetry={() => void reportCardsQ.refetch()} />
              ) : !reportCardsQ.data?.reportCards.length ? (
                <EmptyState title={t("No report cards released")} />
              ) : (
                <SurfaceGroup>
                  {reportCardsQ.data.reportCards.map((card, index, cards) => (
                    <DocumentRow
                      key={card.id}
                      title={card.examination.name}
                      subtitle={card.issuedAt.slice(0, 10)}
                      actionLabel={t("Open")}
                      showDivider={index < cards.length - 1}
                      onPress={() => router.push({
                        pathname: "/(shared)/document-viewer",
                        params: {
                          title: card.examination.name,
                          path: `/api/v1/school/self-service/parent/report-cards/${encodeURIComponent(card.id)}/pdf`,
                          mimeType: "application/pdf",
                          sensitive: "1",
                        },
                      })}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
