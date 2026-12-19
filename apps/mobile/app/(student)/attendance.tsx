import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Calendar, CheckCircle2, FileWarning, Info } from "lucide-react-native";
import {
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import {
  useStudentAttendance,
  useStudentProfile,
  useSubmitAttendanceCorrection,
} from "@/features/student/student-queries";
import type { StudentAttendanceResponse } from "@/features/student/student-types";
import { StudentAttendanceCalendar } from "@/features/student/student-widgets";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

type CalendarDayItem = StudentAttendanceResponse["monthly"]["calendarDays"][number];

function statusTone(status: string): "success" | "warning" | "error" | "info" | "neutral" {
  switch (status) {
    case "PRESENT":
      return "success";
    case "ABSENT":
    case "REJECTED":
      return "error";
    case "LATE":
    case "HALF_DAY":
    case "PENDING":
      return "warning";
    case "EXCUSED_LEAVE":
    case "HOLIDAY":
    case "APPROVED":
      return "info";
    default:
      return "neutral";
  }
}

export default function StudentAttendanceScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();
  const caps = useMobileCapabilities();

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [yearMonth, setYearMonth] = useState<string | undefined>(undefined);
  const [selectedDay, setSelectedDay] = useState<CalendarDayItem | null>(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionStatus, setCorrectionStatus] = useState<
    "PRESENT" | "LATE" | "HALF_DAY" | "EXCUSED_LEAVE"
  >("PRESENT");
  const [correctionReason, setCorrectionReason] = useState("");
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const profileQuery = useStudentProfile();
  const attendance = useStudentAttendance(yearMonth, selectedSessionId);
  const submitCorrection = useSubmitAttendanceCorrection();

  const data = attendance.data;
  const activeDay = useMemo(() => {
    if (!selectedDay || !data) return null;
    return data.monthly.calendarDays.find((d) => d.date === selectedDay.date) ?? selectedDay;
  }, [data, selectedDay]);

  const handleCorrectionSubmit = () => {
    if (!activeDay || correctionReason.trim().length < 5) {
      setToast({ msg: t("Please enter a valid correction reason."), tone: "error" });
      return;
    }
    submitCorrection.mutate(
      {
        attendanceDate: activeDay.date,
        requestedStatus: correctionStatus,
        reason: correctionReason.trim(),
      },
      {
        onSuccess: () => {
          setCorrectionOpen(false);
          setCorrectionReason("");
          setToast({ msg: t("Attendance correction submitted for approval."), tone: "success" });
        },
        onError: (err) => {
          setToast({ msg: toConciseErrorMessage(err), tone: "error" });
        },
      },
    );
  };

  return (
    <AppScreen
      refreshing={attendance.isRefetching}
      onRefresh={() => void attendance.refetch()}
      header={
        <ScreenHeader
          title={t("Attendance")}
          subtitle={data ? data.policyName : undefined}
          showBack
        />
      }
    >
      <Toast message={toast?.msg ?? null} tone={toast?.tone ?? "info"} onDismiss={() => setToast(null)} />

      {(profileQuery.data?.availableSessions.length ?? 0) > 1 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {profileQuery.data!.availableSessions.map((sess) => {
            const active = selectedSessionId ? selectedSessionId === sess.id : sess.isCurrent;
            return (
              <FilterChip
                key={sess.id}
                label={sess.isArchived ? `${sess.name} · ${t("Archived records")}` : sess.name}
                selected={active}
                onPress={() => setSelectedSessionId(sess.id)}
              />
            );
          })}
        </View>
      ) : null}

      {data?.isArchivedSession ? (
        <SurfaceGroup style={{ padding: spacing.md, backgroundColor: colors.infoSoft }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Info size={16} color={colors.info} strokeWidth={ICON_STROKE_WIDTH} />
            <AppText variant="micro" color={colors.info} style={{ flex: 1 }}>
              {t("Archived records")} · Read-only historical attendance.
            </AppText>
          </View>
        </SurfaceGroup>
      ) : null}

      {attendance.isLoading ? (
        <ListSkeleton rows={6} rowHeight={58} />
      ) : attendance.isError || !data ? (
        <ErrorState
          title={t("Attendance")}
          message={toConciseErrorMessage(attendance.error)}
          onRetry={() => void attendance.refetch()}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile
              label={t("Overall attendance")}
              value={data.overall.percentage !== null ? `${data.overall.percentage.toFixed(1)}%` : t("Not Marked")}
              hint={`${data.overall.recordedDays} recorded days`}
              tone={
                data.overall.percentage === null
                  ? "primary"
                  : data.overall.percentage >= 75
                    ? "success"
                    : "warning"
              }
            />
            <MetricTile
              label={t("Today")}
              value={t(data.todayStatus === "NOT_MARKED" ? "Not Marked" : data.todayStatus)}
              hint={formatDate(data.todayDate)}
              tone={
                data.todayStatus === "PRESENT"
                  ? "success"
                  : data.todayStatus === "ABSENT"
                    ? "error"
                    : "primary"
              }
            />
          </View>

          <SurfaceGroup style={{ padding: spacing.md }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: spacing.md }}>
              <View style={{ minWidth: 72 }}>
                <AppText variant="micro" tone="secondary">{t("Present")}</AppText>
                <AppText variant="rowTitle" color={colors.success} tabular>{data.overall.presentDays}</AppText>
              </View>
              <View style={{ minWidth: 72 }}>
                <AppText variant="micro" tone="secondary">{t("Absent")}</AppText>
                <AppText variant="rowTitle" color={colors.error} tabular>{data.overall.absentDays}</AppText>
              </View>
              <View style={{ minWidth: 72 }}>
                <AppText variant="micro" tone="secondary">{t("Leave")}</AppText>
                <AppText variant="rowTitle" color={colors.info} tabular>{data.overall.leaveDays}</AppText>
              </View>
              <View style={{ minWidth: 72 }}>
                <AppText variant="micro" tone="secondary">{t("Late")}</AppText>
                <AppText variant="rowTitle" color={colors.warningText} tabular>{data.overall.lateDays}</AppText>
              </View>
              <View style={{ minWidth: 72 }}>
                <AppText variant="micro" tone="secondary">{t("Not Marked")}</AppText>
                <AppText variant="rowTitle" tone="secondary" tabular>{data.overall.unmarkedDays}</AppText>
              </View>
            </View>
          </SurfaceGroup>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Monthly attendance")}
              rightSlot={
                data.monthly.percentage !== null ? (
                  <AppText variant="micro" color={colors.accent} tabular>
                    {`${data.monthly.percentage.toFixed(1)}%`}
                  </AppText>
                ) : undefined
              }
            />
            <StudentAttendanceCalendar
              yearMonth={data.yearMonth}
              days={data.monthly.calendarDays}
              selectedDate={activeDay?.date ?? null}
              onSelectDay={(day) => setSelectedDay(day)}
              onChangeMonth={(nextYm) => {
                setSelectedDay(null);
                setYearMonth(nextYm);
              }}
            />
          </View>

          {activeDay ? (
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Calendar size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                  <AppText variant="rowTitle">{formatDate(activeDay.date)}</AppText>
                </View>
                <StatusIndicator label={t(activeDay.status === "NOT_MARKED" ? "Not Marked" : activeDay.status.replaceAll("_", " "))} tone={statusTone(activeDay.status)} />
              </View>
              {activeDay.holidayTitle ? (
                <AppText variant="meta" tone="secondary">{activeDay.holidayTitle}</AppText>
              ) : null}
              {activeDay.isLate ? (
                <AppText variant="meta" tone="secondary">
                  {t("Late")} · {activeDay.lateMinutes} min
                </AppText>
              ) : null}
              {activeDay.remarks ? (
                <AppText variant="meta" tone="secondary">{activeDay.remarks}</AppText>
              ) : null}
              {activeDay.canRequestCorrection && !data.isArchivedSession ? (
                <SecondaryButton
                  compact
                  label={t("Request Attendance Correction")}
                  onPress={() => {
                    setCorrectionReason("");
                    setCorrectionStatus("PRESENT");
                    setCorrectionOpen(true);
                  }}
                />
              ) : null}
            </SurfaceGroup>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Correction requests")} />
            {data.corrections.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                title={t("No requests yet")}
                description={t("Tap a recorded date above to submit a correction enquiry.")}
              />
            ) : (
              <SurfaceGroup>
                {data.corrections.map((req, idx) => (
                  <ListRow
                    key={req.id}
                    title={`${formatDate(req.attendanceDate)} · ${t(req.requestedStatus.replaceAll("_", " "))}`}
                    subtitle={`${req.reason}${req.reviewNotes ? ` · ${req.reviewNotes}` : ""}`}
                    showDivider={idx < data.corrections.length - 1}
                    trailing={<StatusIndicator label={t(req.status)} tone={statusTone(req.status)} />}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Leave requests")}
              actionLabel={
                data.canStudentApplyLeave || caps.canApplyStudentLeave ? t("New request") : t("Support")
              }
              onActionPress={() =>
                router.push(
                  data.canStudentApplyLeave || caps.canApplyStudentLeave
                    ? "/(shared)/requests"
                    : "/(shared)/requests",
                )
              }
            />
            {!data.canStudentApplyLeave && !caps.canApplyStudentLeave ? (
              <SurfaceGroup style={{ padding: spacing.md }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <FileWarning size={16} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />
                  <AppText variant="meta" tone="secondary" style={{ flex: 1 }}>
                    Leave applications are submitted through a parent or guardian under school safeguarding policy.
                  </AppText>
                </View>
              </SurfaceGroup>
            ) : null}
            {data.leaves.length > 0 ? (
              <SurfaceGroup>
                {data.leaves.map((lv, idx) => (
                  <ListRow
                    key={lv.id}
                    title={`${lv.leaveTypeName} · ${formatDate(lv.startDate)}`}
                    subtitle={lv.reason ?? lv.unitDuration}
                    showDivider={idx < data.leaves.length - 1}
                    trailing={<StatusIndicator label={lv.status} tone={statusTone(lv.status)} />}
                  />
                ))}
              </SurfaceGroup>
            ) : null}
          </View>
        </View>
      )}

      <BottomSheet
        visible={correctionOpen}
        title={t("Request Attendance Correction")}
        onClose={() => setCorrectionOpen(false)}
      >
        <View style={{ gap: spacing.md }}>
          {activeDay ? (
            <AppText variant="meta" tone="secondary">
              {formatDate(activeDay.date)} · {t("Current")}: {activeDay.status.replaceAll("_", " ")}
            </AppText>
          ) : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {(["PRESENT", "LATE", "HALF_DAY", "EXCUSED_LEAVE"] as const).map((st) => (
              <FilterChip
                key={st}
                label={st.replaceAll("_", " ")}
                selected={correctionStatus === st}
                onPress={() => setCorrectionStatus(st)}
              />
            ))}
          </View>
          <TextInputField
            label={t("Reason")}
            required
            multiline
            numberOfLines={3}
            value={correctionReason}
            onChangeText={setCorrectionReason}
            placeholder={t("Explain why the attendance record needs review")}
          />
          <PrimaryButton
            label={t("Submit Request")}
            loading={submitCorrection.isPending}
            onPress={handleCorrectionSubmit}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
