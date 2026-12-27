import React from "react";
import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useRouter } from "expo-router";
import {
  ArrowUpRight,
  CalendarCheck,
  Clock,
  CreditCard,
  FileText,
  MapPin,
} from "lucide-react-native";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import { parentSchedule, studentCampusPath } from "@arclivo/portal-core";
import { AppText, SurfaceGroup, useAppTheme } from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import type { ParentDashboardPayload } from "./parent-types";
import { attendanceToneMeta, formatMinorCurrency } from "./parent-widgets";

type Child = MobileBootstrapPayload["workspaces"]["identities"]["children"][number];

export function ParentOverview({
  child,
  data,
  currency,
}: {
  child: Child;
  data: ParentDashboardPayload;
  currency: string;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const router = useRouter();
  const missing = new Set(data.unavailableSections);
  const hasSchedule = child.can_access_academics && !missing.has("timetable");
  const closed = data.isHoliday || data.isWeekend;
  const schedule = parentSchedule(
    hasSchedule && !closed ? (data.todayTimetable ?? []) : [],
    data.currentMinutes,
  );
  const lesson = schedule.focus;
  const attendance =
    child.can_access_attendance && !missing.has("attendance") ? data.todayAttendance : null;
  const status =
    attendance &&
    attendanceToneMeta(
      attendance.isLate && attendance.status === "PRESENT" ? "LATE" : attendance.status,
      t,
    );
  const title = !hasSchedule
    ? status?.label
    : data.isHoliday
      ? data.holidayTitle || t("Holiday")
      : data.isWeekend
        ? t("Weekend")
        : (lesson?.subjectName ??
          t(schedule.periods ? schedule.label : "No classes scheduled today"));
  const balance = data.feeSummary?.totals?.totalOutstandingMinor;
  const pct = attendance?.overallPercentage;
  const metrics = [
    child.can_access_attendance && {
      Icon: CalendarCheck,
      label: t("Attendance"),
      value: pct != null ? Number(pct.toFixed(1)) + "%" : (status?.label ?? "—"),
      open: () => router.push("/(parent)/attendance"),
    },
    child.can_access_academics && {
      Icon: FileText,
      label: t("Pending Homework"),
      value:
        missing.has("homework") || data.homeworkCount == null
          ? "—"
          : String(data.homeworkCount).padStart(2, "0"),
      open: () => router.push("/(parent)/homework"),
    },
    child.can_access_fees && {
      Icon: CreditCard,
      label: t("Outstanding Fees"),
      value:
        missing.has("fees") || balance == null
          ? "—"
          : formatMinorCurrency(balance, currency, formatCurrency),
      open: () => router.push("/(parent)/fees"),
    },
  ].filter((item): item is NonNullable<Exclude<typeof item, false>> => Boolean(item));
  const openSchedule = () => router.push("/(parent)/timetable");

  return (
    <View style={{ gap: spacing.md }}>
      {title ? (
        <View
          style={{
            backgroundColor: "#044C3C",
            minHeight: 154,
            justifyContent: "center",
            borderRadius: radius.md,
            overflow: "hidden",
            padding: spacing.md,
          }}
        >
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              right: "-27%",
              bottom: 0,
              width: "82%",
              aspectRatio: 480 / 190,
              opacity: 0.83,
            }}
          >
            <Svg width="100%" height="100%" viewBox="0 0 480 190">
              <Path d={studentCampusPath} stroke="#CEEFD8" strokeWidth={1.5} fill="none" />
            </Svg>
          </View>
          <View style={{ width: "70%", gap: 6, alignItems: "flex-start" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: status?.tone === "error" ? "#FFB4AC" : "#93F5C3",
                }}
              />
              <AppText
                variant="micro"
                color="#FFFFFF"
                style={{
                  flexShrink: 1,
                  fontWeight: "700",
                  letterSpacing: 0.9,
                  textTransform: "uppercase",
                }}
              >
                {lesson ? t(schedule.label) : status ? t("Today's Attendance") : t("Today")}
              </AppText>
            </View>
            {hasSchedule && status && (
              <AppText variant="meta" color="#D8F9E8">
                {status.label}
              </AppText>
            )}
            <AppText variant="screenTitle" color="#FFFFFF" style={{ fontWeight: "700" }}>
              {title}
            </AppText>
            {lesson && (
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                <Clock size={15} color="#FFFFFF" />
                <AppText variant="meta" color="#FFFFFF" tabular>
                  {lesson.startTime} – {lesson.endTime}
                </AppText>
              </View>
            )}
            {lesson?.roomName && (
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                <MapPin size={15} color="#FFFFFF" />
                <AppText variant="meta" color="#FFFFFF" style={{ flexShrink: 1 }}>
                  {lesson.roomName}
                </AppText>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              hitSlop={4}
              onPress={hasSchedule ? openSchedule : () => router.push("/(parent)/attendance")}
              style={{
                backgroundColor: "#FFFFFF",
                borderRadius: 6,
                minHeight: 36,
                marginTop: 4,
                paddingHorizontal: 11,
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
              }}
            >
              <AppText variant="meta" color="#064C3C" style={{ fontWeight: "700", flexShrink: 1 }}>
                {t(hasSchedule ? "View timetable" : "Attendance")}
              </AppText>
              <ArrowUpRight size={16} color="#064C3C" />
            </Pressable>
          </View>
        </View>
      ) : null}
      {metrics.length > 0 && (
        <SurfaceGroup style={{ flexDirection: "row", paddingVertical: spacing.sm }}>
          {metrics.map(({ Icon, label, value, open }, index) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              onPress={open}
              style={{
                flex: 1,
                gap: 4,
                minHeight: 44,
                paddingHorizontal: 4,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                borderLeftWidth: index ? 1 : 0,
                borderLeftColor: colors.border,
              }}
            >
              <Icon size={17} color={colors.textPrimary} strokeWidth={1.6} />
              <View style={{ flexShrink: 1 }}>
                <AppText variant="sectionTitle" tabular style={{ fontWeight: "700" }}>
                  {value}
                </AppText>
                <AppText variant="micro" tone="secondary">
                  {label}
                </AppText>
              </View>
            </Pressable>
          ))}
        </SurfaceGroup>
      )}
      {schedule.visible.length > 0 && (
        <SurfaceGroup style={{ paddingHorizontal: spacing.sm, paddingBottom: spacing.sm }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 4,
            }}
          >
            <AppText variant="sectionTitle" style={{ flexShrink: 1, fontWeight: "700" }}>
              {t("Today's Schedule")}
            </AppText>
            <Pressable
              accessibilityRole="button"
              onPress={openSchedule}
              style={{ flexDirection: "row", alignItems: "center", minHeight: 46, gap: 3 }}
            >
              <AppText variant="meta" tone="accent">
                {t("See all")}
              </AppText>
              <ArrowUpRight size={15} color={colors.accent} />
            </Pressable>
          </View>
          {schedule.visible.map((period, index) => (
            <Pressable
              key={period.id}
              accessibilityRole="button"
              onPress={openSchedule}
              style={{
                flexDirection: "row",
                alignItems: "center",
                minHeight: 44,
                gap: 8,
                paddingHorizontal: 8,
                borderTopWidth: index && !period.isCurrentPeriod ? 1 : 0,
                borderTopColor: colors.divider,
                borderRadius: period.isCurrentPeriod ? 6 : 0,
                backgroundColor: period.isCurrentPeriod ? colors.accentSoft : undefined,
              }}
            >
              <AppText variant="meta" tabular style={{ minWidth: 46 }}>
                {period.startTime}
              </AppText>
              <AppText variant="bodyMedium" style={{ flex: 1 }}>
                {[period.subjectName, period.teacherName].filter(Boolean).join(" · ")}
              </AppText>
              <AppText variant="meta" tone="secondary" style={{ maxWidth: "33%" }}>
                {period.roomName}
              </AppText>
            </Pressable>
          ))}
        </SurfaceGroup>
      )}
    </View>
  );
}
