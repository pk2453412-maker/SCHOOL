import { addDaysIso, studentSchoolDate } from "@arclivo/portal-core";
import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { Coffee } from "lucide-react-native";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  DatePickerField,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  ScreenHeader,
  SecondaryButton,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useParentTimetable, useSwitchParentChild } from "@/features/parent/parent-queries";
import type { ParentTimetableSlot } from "@/features/parent/parent-types";
import { useAuthStore } from "@/stores/auth.store";

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function ParentTimetableScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;
  const canAccess = Boolean(activeChild?.can_access_academics);

  const [viewMode, setViewMode] = useState<"TODAY" | "DAY" | "WEEK">("TODAY");
  const [dateIso, setDateIso] = useState(studentSchoolDate(new Date(), bootstrap?.school.timezone));
  const effectiveDate = viewMode === "TODAY" ? undefined : dateIso;

  const ttQ = useParentTimetable(activeChild?.id, effectiveDate, canAccess);
  const data = ttQ.data;
  const [selectedWeekDate, setSelectedWeekDate] = useState<string | null>(null);

  const activeWeekDay =
    data?.weekDays.find((d) => d.dateIso === (selectedWeekDate ?? data.dateIso)) ??
    data?.weekDays[0];

  const slotsToRender: ParentTimetableSlot[] =
    viewMode === "WEEK" ? (activeWeekDay?.slots ?? []) : (data?.slots ?? []);

  return (
    <AppScreen
      refreshing={ttQ.isRefetching}
      onRefresh={canAccess ? () => void ttQ.refetch() : undefined}
      header={<ScreenHeader title={t("Timetable")} subtitle={activeChild?.fullName} showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => {
          setSelectedWeekDate(null);
          void switchChild(id);
        }}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : !canAccess ? (
        <PermissionDeniedState message={t("Timetable access is disabled for this child.")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SegmentedControl
            value={viewMode}
            onChange={(val) => {
              setDateIso(
                val === "TODAY"
                  ? studentSchoolDate(new Date(), bootstrap?.school.timezone)
                  : (selectedWeekDate ?? dateIso),
              );
              setSelectedWeekDate(null);
              setViewMode(val as "TODAY" | "DAY" | "WEEK");
            }}
            options={[
              { label: t("Today"), value: "TODAY" },
              { label: t("Day"), value: "DAY" },
              { label: t("Week"), value: "WEEK" },
            ]}
          />

          {viewMode === "DAY" ? (
            <DatePickerField label={t("Select Date")} value={dateIso} onChange={setDateIso} />
          ) : null}

          {viewMode === "WEEK" && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <SecondaryButton
                compact
                label={t("Prev")}
                onPress={() => {
                  setDateIso(addDaysIso(selectedWeekDate ?? dateIso, -7));
                  setSelectedWeekDate(null);
                }}
              />
              <AppText variant="bodyMedium" tabular>
                {selectedWeekDate ?? dateIso}
              </AppText>
              <SecondaryButton
                compact
                label={t("Next")}
                onPress={() => {
                  setDateIso(addDaysIso(selectedWeekDate ?? dateIso, 7));
                  setSelectedWeekDate(null);
                }}
              />
            </View>
          )}
          {viewMode === "WEEK" && data?.weekDays?.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.sm }}
            >
              {data.weekDays.map((wd) => {
                const label = `${t(WEEKDAY_NAMES[wd.weekday] ?? "Day")} ${wd.dateIso.slice(8, 10)}`;
                return (
                  <FilterChip
                    key={wd.dateIso}
                    label={label}
                    selected={(selectedWeekDate ?? data.dateIso) === wd.dateIso}
                    onPress={() => setSelectedWeekDate(wd.dateIso)}
                  />
                );
              })}
            </ScrollView>
          ) : null}

          {ttQ.isLoading ? (
            <ListSkeleton rows={6} />
          ) : ttQ.isError ? (
            <ApiQueryErrorState error={ttQ.error} onRetry={() => void ttQ.refetch()} />
          ) : !data ? null : (viewMode === "WEEK" ? activeWeekDay?.isHoliday : data.isHoliday) ? (
            <EmptyState
              title={t("School Holiday")}
              description={
                (viewMode === "WEEK" ? activeWeekDay?.holidayTitle : data.holidayTitle) ??
                t("No regular classes on this date.")
              }
            />
          ) : (viewMode === "WEEK" ? activeWeekDay?.isWeekend : data.isWeekend) ? (
            <EmptyState title={t("Weekend")} description={t("No scheduled classes on weekend.")} />
          ) : slotsToRender.length === 0 ? (
            <EmptyState
              title={t("No periods published")}
              description={t("No active timetable entries for this date.")}
            />
          ) : (
            <SurfaceGroup>
              {slotsToRender.map((slot, idx, arr) => {
                if (slot.isBreak) {
                  return (
                    <ListRow
                      key={slot.id}
                      leading={
                        <Coffee
                          size={16}
                          color={colors.textSecondary}
                          strokeWidth={ICON_STROKE_WIDTH}
                        />
                      }
                      title={slot.subjectName || slot.periodLabel}
                      subtitle={`${slot.startTime} – ${slot.endTime}`}
                      showDivider={idx < arr.length - 1}
                    />
                  );
                }
                const metaLine = [
                  `${slot.startTime} – ${slot.endTime}`,
                  slot.teacherName,
                  slot.roomName ? `${t("Room")} ${slot.roomName}` : null,
                  slot.overrideReason ? `${t("Note")}: ${slot.overrideReason}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <ListRow
                    key={slot.id}
                    title={slot.subjectName}
                    subtitle={metaLine}
                    trailing={
                      slot.isCancelled ? (
                        <StatusIndicator label={t("Cancelled")} tone="error" showIcon={false} />
                      ) : slot.overrideReason ? (
                        <StatusIndicator label={t("Updated")} tone="warning" showIcon={false} />
                      ) : slot.isCurrentPeriod ? (
                        <StatusIndicator label={t("Now")} tone="accent" showIcon={false} />
                      ) : undefined
                    }
                    showDivider={idx < arr.length - 1}
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>
      )}
    </AppScreen>
  );
}
