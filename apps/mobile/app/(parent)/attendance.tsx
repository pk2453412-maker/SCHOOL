import { studentSchoolDate, sessionMonth } from "@arclivo/portal-core";
import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useParentAttendanceDetail, useSwitchParentChild } from "@/features/parent/parent-queries";
import {
  attendanceToneMeta,
  InteractiveAttendanceCalendar,
} from "@/features/parent/parent-widgets";
import { useAuthStore } from "@/stores/auth.store";

function shiftMonth(month: string, offset: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1 + offset, 1)).toISOString().slice(0, 7);
}

export default function ParentAttendanceScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;
  const canAccessAttendance = Boolean(activeChild?.can_access_attendance);

  const currentMonth = studentSchoolDate(new Date(), bootstrap?.school.timezone).slice(0, 7);
  const [month, setMonth] = useState(currentMonth);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<{
    date: string;
    status: string;
    isLate?: boolean;
    lateMinutes?: number | null;
    remarks?: string | null;
    holidayTitle?: string | null;
  } | null>(null);

  const attQ = useParentAttendanceDetail(activeChild?.id, month, sessionId, canAccessAttendance);
  const data = attQ.data;
  const todayMeta = attendanceToneMeta(
    data?.todayIsLate && data.todayStatus === "PRESENT"
      ? "LATE"
      : (data?.todayStatus ?? "NOT_MARKED"),
    t,
  );

  return (
    <AppScreen
      refreshing={attQ.isRefetching}
      onRefresh={canAccessAttendance ? () => void attQ.refetch() : undefined}
      header={<ScreenHeader title={t("Attendance")} subtitle={activeChild?.fullName} showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => {
          setSessionId(null);
          void switchChild(id);
        }}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : !canAccessAttendance ? (
        <PermissionDeniedState
          message={t("Attendance access is restricted for this guardian relationship.")}
        />
      ) : attQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : attQ.isError ? (
        <ApiQueryErrorState error={attQ.error} onRetry={() => void attQ.refetch()} />
      ) : data ? (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Today")}
                value={todayMeta.label}
                hint={data.todayRemarks ?? data.todayDate}
                tone={
                  todayMeta.tone === "info" || todayMeta.tone === "neutral"
                    ? "primary"
                    : todayMeta.tone
                }
              />
            </View>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Overall Rate")}
                value={
                  data.overallPercentage !== null ? `${data.overallPercentage.toFixed(1)}%` : "—"
                }
                hint={
                  data.monthSummary.percentage !== null
                    ? `${month}: ${data.monthSummary.percentage.toFixed(1)}%`
                    : month
                }
                tone="accent"
              />
            </View>
          </View>

          {data.availableSessions.length > 1 ? (
            <SelectInput
              label={t("Academic Session")}
              value={data.academicSessionId}
              options={data.availableSessions.map((s) => ({
                label: s.isCurrent ? `${s.name} (${t("Current")})` : s.name,
                value: s.id,
              }))}
              onSelect={(v) => {
                setMonth(
                  sessionMonth(
                    data.availableSessions.find((s) => s.id === v),
                    currentMonth,
                  ),
                );
                setSessionId(v);
                setSelectedDay(null);
              }}
            />
          ) : null}

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: spacing.sm,
            }}
          >
            <SecondaryButton
              label={t("Prev")}
              compact
              onPress={() => setMonth((m) => shiftMonth(m, -1))}
            />
            <AppText variant="bodyMedium" tabular>
              {new Date(month + "-01T00:00:00Z").toLocaleDateString("en-IN", {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })}
            </AppText>
            <SecondaryButton
              label={t("Next")}
              compact
              onPress={() => setMonth((m) => shiftMonth(m, 1))}
            />
          </View>

          <SecondaryButton
            compact
            label={t("Current month")}
            onPress={() => {
              setSessionId(null);
              setMonth(currentMonth);
              setSelectedDay(null);
            }}
          />
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Attendance Calendar")} />
            <InteractiveAttendanceCalendar
              month={month}
              days={data.days}
              holidays={data.holidays}
              onSelectDay={(day) => setSelectedDay(day)}
            />
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Monthly Breakdown")} />
            <SurfaceGroup>
              <ListRow
                title={t("Present Days")}
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {data.monthSummary.present}
                  </AppText>
                }
              />
              <ListRow
                title={t("Half Days")}
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {data.monthSummary.halfDay ?? 0}
                  </AppText>
                }
              />
              <ListRow
                title={t("Absent Days")}
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {data.monthSummary.absent}
                  </AppText>
                }
              />
              <ListRow
                title={t("Approved Leave")}
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {data.monthSummary.leave}
                  </AppText>
                }
              />
              <ListRow
                title={t("Late Arrivals")}
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {data.monthSummary.late}
                  </AppText>
                }
              />
              <ListRow
                title={t("Unmarked Days")}
                subtitle={t("Entries marked as unrecorded")}
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {data.monthSummary.unmarked}
                  </AppText>
                }
                showDivider={false}
              />
            </SurfaceGroup>
          </View>

          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                label={t("Apply Leave")}
                compact
                onPress={() => router.push("/(parent)/leave")}
              />
            </View>
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label={t("Request Correction")}
                compact
                onPress={() =>
                  router.push({
                    pathname: "/(shared)/requests",
                    params: {
                      category: "ATTENDANCE_CORRECTION",
                      subject: `Attendance check (${activeChild.fullName})`,
                    },
                  })
                }
              />
            </View>
          </View>
        </View>
      ) : null}

      <BottomSheet
        visible={Boolean(selectedDay)}
        title={selectedDay?.date ?? t("Attendance Detail")}
        onClose={() => setSelectedDay(null)}
      >
        {selectedDay ? (
          <View style={{ gap: spacing.md }}>
            {(() => {
              const meta = attendanceToneMeta(
                selectedDay.isLate && selectedDay.status === "PRESENT"
                  ? "LATE"
                  : selectedDay.status,
                t,
              );
              return (
                <SurfaceGroup>
                  <ListRow
                    title={t("Status")}
                    trailing={<StatusIndicator label={meta.label} tone={meta.tone} />}
                  />
                  {selectedDay.isLate ? (
                    <ListRow
                      title={t("Late Arrival")}
                      trailing={
                        <AppText variant="meta" tabular>
                          {selectedDay.lateMinutes ? `${selectedDay.lateMinutes} min` : t("Yes")}
                        </AppText>
                      }
                    />
                  ) : null}
                  {selectedDay.holidayTitle ? (
                    <ListRow
                      title={t("Holiday")}
                      trailing={<AppText variant="meta">{selectedDay.holidayTitle}</AppText>}
                    />
                  ) : null}
                  <ListRow
                    title={t("Remarks")}
                    subtitle={selectedDay.remarks ?? t("No additional remarks recorded.")}
                    showDivider={false}
                  />
                </SurfaceGroup>
              );
            })()}
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
