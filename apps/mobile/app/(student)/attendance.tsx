import React, { useState } from "react";
import { View, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import {
  attendanceBreakdown,
  attendancePercent,
  attendanceStatus,
  correctionStatuses,
  type StudentCorrectionStatus,
  type StudentAttendanceResponse,
} from "@arclivo/portal-core";
import {
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ErrorState,
  FilterChip,
  ListSkeleton,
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
  useSubmitAttendanceCorrection,
} from "@/features/student/student-queries";
import { StudentAttendanceCalendar } from "@/features/student/student-widgets";

export default function StudentAttendanceScreen() {
  const { t } = useAppLocale();
  const { spacing } = useAppTheme();
  const [session, setSession] = useState<string | null>(null);
  const [month, setMonth] = useState<string>();
  const attendance = useStudentAttendance(month, session);
  const data = attendance.data;
  const selectSession = (id: string | null) => {
    setMonth(undefined);
    setSession(id);
  };
  return (
    <AppScreen
      header={<ScreenHeader title={t("Attendance")} showBack subtitle={data?.policyName} />}
      refreshing={attendance.isRefetching}
      onRefresh={() => void attendance.refetch()}
    >
      {attendance.isLoading ? (
        <ListSkeleton rows={6} rowHeight={52} />
      ) : attendance.isError || !data ? (
        <View style={{ gap: spacing.md }}>
          <ErrorState
            message={toConciseErrorMessage(attendance.error)}
            onRetry={() => void attendance.refetch()}
          />
          {!!(month || session) && (
            <SecondaryButton label={t("Current session")} onPress={() => selectSession(null)} />
          )}
        </View>
      ) : !data.academicSessionId ? (
        <EmptyState
          title={t("No attendance recorded yet")}
          description={t("No academic session available.")}
        />
      ) : (
        <>
          {data.availableSessions.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.xs }}
            >
              {data.availableSessions.map((s) => (
                <FilterChip
                  key={s.id}
                  label={s.name}
                  selected={s.id === data.academicSessionId}
                  onPress={() => selectSession(s.id)}
                />
              ))}
            </ScrollView>
          )}
          {data.isArchivedSession && (
            <AppText variant="meta" tone="secondary">
              {t("Archived Session (Read-only)")}
            </AppText>
          )}
          <AttendanceDetails
            key={data.academicSessionId + data.yearMonth}
            data={data}
            onChangeMonth={setMonth}
          />
        </>
      )}
    </AppScreen>
  );
}

function AttendanceDetails({
  data,
  onChangeMonth,
}: {
  data: StudentAttendanceResponse;
  onChangeMonth: (month: string) => void;
}) {
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();
  const router = useRouter();
  const [selected, setSelected] = useState("");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [requested, setRequested] = useState<StudentCorrectionStatus>("PRESENT");
  const [notice, setNotice] = useState(false);
  const [tab, setTab] = useState<"Recent" | "Corrections" | "Leave">("Recent");
  const correction = useSubmitAttendanceCorrection();
  const { overall } = data;
  const days = data.monthly.calendarDays;
  const day =
    days.find((d) => d.date === selected) ??
    days.find((d) => d.date === data.todayDate) ??
    days.filter((d) => d.recordId).at(-1) ??
    days[0];
  const info = day && attendanceStatus(day.status, day.isLate);
  const options = correctionStatuses.filter(
    (s) => s !== (day?.isLate && day.status === "PRESENT" ? "LATE" : day?.status),
  );
  const eligible = day?.canRequestCorrection && !data.isArchivedSession && !day.correctionPending;
  const send = () => {
    if (
      !day ||
      !eligible ||
      !data.academicSessionId ||
      reason.trim().length < 5 ||
      correction.isPending
    )
      return;
    correction.mutate(
      {
        attendanceDate: day.date,
        academicSessionId: data.academicSessionId,
        requestedStatus: requested,
        reason: reason.trim(),
      },
      {
        onSuccess: () => {
          setOpen(false);
          setNotice(true);
          setTab("Corrections");
        },
      },
    );
  };
  return (
    <View style={{ gap: spacing.md }}>
      <Toast
        message={notice ? t("Attendance correction submitted for approval.") : null}
        tone="success"
        onDismiss={() => setNotice(false)}
      />
      <SurfaceGroup>
        <View
          style={{
            padding: spacing.md,
            backgroundColor: "#064d3b",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.sm,
            flexWrap: "wrap",
          }}
        >
          <View>
            <AppText variant="meta" color="#b6edcf">
              {t("Overall attendance")}
            </AppText>
            <AppText
              variant="sectionTitle"
              color="#ffffff"
              style={{ fontSize: 26, lineHeight: 33 }}
              tabular
            >
              {attendancePercent(overall.percentage)}
            </AppText>
          </View>
          <AppText variant="micro" color="#d2f3e2">
            {overall.recordedDays}{" "}
            {t(overall.recordedDays === 1 ? "recorded day" : "recorded days")}
          </AppText>
        </View>
        <View
          style={{
            padding: spacing.md,
            flexDirection: "row",
            flexWrap: "wrap",
            rowGap: spacing.sm,
          }}
        >
          {attendanceBreakdown(overall).map(([label, count]) => (
            <View key={label} style={{ width: "33.33%" }}>
              <AppText variant="micro" tone="secondary">
                {t(label)}
              </AppText>
              <AppText variant="sectionTitle" tabular>
                {count}
              </AppText>
            </View>
          ))}
        </View>
      </SurfaceGroup>
      <StudentAttendanceCalendar
        data={data}
        selectedDate={day?.date}
        onSelectDay={setSelected}
        onChangeMonth={onChangeMonth}
      />
      {day && info && (
        <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: spacing.xs,
            }}
          >
            <AppText variant="bodyMedium">
              {formatDate(day.date)}
              {day.date === data.todayDate ? " · " + t("Today") : ""}
            </AppText>
            <StatusIndicator label={t(info.label)} tone={info.tone} />
          </View>
          {day.holidayTitle ? <AppText variant="meta">{day.holidayTitle}</AppText> : null}
          {day.isLate && day.lateMinutes > 0 ? (
            <AppText variant="meta">
              {day.lateMinutes} {t("minutes late")}
            </AppText>
          ) : null}
          {day.remarks ? (
            <AppText variant="meta" tone="secondary">
              {day.remarks}
            </AppText>
          ) : null}
          {day.correctionPending && (
            <AppText variant="meta" color={colors.accent}>
              {t("Correction pending")}
            </AppText>
          )}
          {eligible && (
            <SecondaryButton
              compact
              label={t("Request Correction")}
              onPress={() => {
                correction.reset();
                setReason("");
                setRequested(options[0]!);
                setOpen(true);
              }}
            />
          )}
        </SurfaceGroup>
      )}
      <AppText variant="micro" tone="secondary">
        {t("Unmarked days do not count as absences.")}
      </AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        {(["Recent", "Corrections", "Leave"] as const).map((k) => (
          <FilterChip key={k} label={t(k)} selected={tab === k} onPress={() => setTab(k)} />
        ))}
      </View>
      {tab === "Recent" ? (
        data.recent.length ? (
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
            {data.recent.slice(0, 10).map((row) => {
              const status = attendanceStatus(row.status, row.isLate);
              return (
                <View key={row.id} style={{ gap: spacing.xs }}>
                  <View
                    style={{
                      flexDirection: "row",
                      flexWrap: "wrap",
                      gap: spacing.xs,
                      justifyContent: "space-between",
                    }}
                  >
                    <AppText variant="bodyMedium">{formatDate(row.date)}</AppText>
                    <StatusIndicator label={t(status.label)} tone={status.tone} />
                  </View>
                  {row.remarks ? (
                    <AppText variant="meta" tone="secondary">
                      {row.remarks}
                    </AppText>
                  ) : null}
                </View>
              );
            })}
          </SurfaceGroup>
        ) : (
          <AppText variant="meta" tone="secondary">
            {t("No attendance recorded yet")}
          </AppText>
        )
      ) : (
        <>
          {tab === "Leave" && (
            <SectionHeader
              title={t("Leave Requests")}
              actionLabel={data.isArchivedSession ? undefined : t("My Requests")}
              onActionPress={() => router.push("/(shared)/requests")}
            />
          )}
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
            {(tab === "Corrections" ? data.corrections : data.leaves).length === 0 && (
              <AppText variant="meta" tone="secondary">
                {t("No requests yet")}
              </AppText>
            )}
            {(tab === "Corrections" ? data.corrections : data.leaves).map((row) => (
              <View key={row.id} style={{ gap: spacing.xs }}>
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    gap: spacing.xs,
                  }}
                >
                  <AppText variant="bodyMedium">
                    {"attendanceDate" in row ? formatDate(row.attendanceDate) : row.leaveTypeName}
                  </AppText>
                  <StatusIndicator
                    label={t(row.status)}
                    tone={
                      row.status === "APPROVED"
                        ? "success"
                        : row.status === "REJECTED"
                          ? "error"
                          : "neutral"
                    }
                  />
                </View>
                <AppText variant="meta">
                  {"attendanceDate" in row
                    ? t(attendanceStatus(row.previousStatus).label) +
                      " → " +
                      t(attendanceStatus(row.requestedStatus).label)
                    : [...new Set([row.startDate, row.endDate])]
                        .map((d) => formatDate(d))
                        .join(" – ")}
                </AppText>
                {row.reason ? (
                  <AppText variant="meta" tone="secondary">
                    {row.reason}
                  </AppText>
                ) : null}
                {"reviewNotes" in row && row.reviewNotes ? (
                  <AppText variant="meta">{row.reviewNotes}</AppText>
                ) : null}
              </View>
            ))}
          </SurfaceGroup>
        </>
      )}
      <BottomSheet
        visible={open}
        title={t("Request Attendance Correction")}
        onClose={() => {
          if (!correction.isPending) setOpen(false);
        }}
      >
        <View style={{ gap: spacing.md }}>
          {day && info && (
            <AppText variant="meta">
              {formatDate(day.date)} · {t(info.label)}
            </AppText>
          )}
          <AppText variant="bodyMedium">{t("Requested status")}</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {options.map((s) => (
              <FilterChip
                key={s}
                label={t(attendanceStatus(s).label)}
                selected={requested === s}
                onPress={() => {
                  if (!correction.isPending) setRequested(s);
                }}
              />
            ))}
          </View>
          <TextInputField
            label={t("Reason (5–500 characters)")}
            required
            editable={!correction.isPending}
            multiline
            numberOfLines={3}
            maxLength={500}
            value={reason}
            onChangeText={setReason}
          />
          {correction.isError && (
            <AppText variant="meta" color={colors.error}>
              {toConciseErrorMessage(correction.error)}
            </AppText>
          )}
          <PrimaryButton
            label={t("Submit Request")}
            disabled={!eligible || reason.trim().length < 5}
            loading={correction.isPending}
            onPress={send}
          />
        </View>
      </BottomSheet>
    </View>
  );
}
