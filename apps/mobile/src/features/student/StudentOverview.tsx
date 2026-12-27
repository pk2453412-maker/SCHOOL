import React from "react";
import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useRouter } from "expo-router";
import {
  CalendarCheck,
  Clock,
  FileText,
  GraduationCap,
  MapPin,
  ArrowUpRight,
} from "lucide-react-native";
import { studentCampusPath, isTeachingPeriod } from "@arclivo/portal-core";
import { AppText, SurfaceGroup, useAppTheme } from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { formatMinutesAsClock } from "./student-widgets";
import type { StudentDashboardData } from "./student-types";

export function StudentOverview({ data }: { data: StudentDashboardData }) {
  const { colors, spacing, radius } = useAppTheme();
  const { t } = useAppLocale();
  const router = useRouter();
  const caps = useMobileCapabilities();
  const { profile, scheduleState, unavailableSections } = data;
  const holiday = scheduleState === "HOLIDAY";
  const closed = holiday || scheduleState === "WEEKEND";
  const slots = closed ? [] : data.todayClasses;
  const slot =
    !closed && data.nextClass && isTeachingPeriod(data.nextClass) ? data.nextClass : null;
  const [hours, minutes] = data.currentTime.split(":").map(Number);
  const now = Number(hours) * 60 + Number(minutes);
  const exam =
    caps.canViewOwnExaminations && scheduleState === "EXAM_PERIOD"
      ? data.todayExamSchedules.find((paper) => paper.endMinute > now)
      : null;
  const active = exam ?? slot;
  const room = exam ? exam.roomName || exam.roomCode : slot?.roomName || slot?.roomCode;
  const title =
    active?.subjectName ??
    (holiday
      ? data.todayHolidayName || t("Holiday")
      : scheduleState === "AFTER_SCHOOL"
        ? t("Classes finished for today")
        : t("No classes scheduled"));
  const label = exam
    ? "Examination period"
    : slot?.isCurrentPeriod
      ? "In session"
      : slot
        ? "Next Class"
        : holiday
          ? "Holiday"
          : scheduleState === "WEEKEND"
            ? "Weekend"
            : "Today's Schedule";
  const openCalendar = () => router.push("/(student)/calendar");
  const openExams = () => router.push("/(student)/examinations");
  const pct = data.attendanceSummary.percentage;
  const metrics = [
    {
      icon: CalendarCheck,
      label: "Attendance",
      value:
        unavailableSections?.includes("attendance") || pct == null
          ? "—"
          : Number(pct.toFixed(1)) + "%",
      open: () => router.push("/(student)/attendance"),
    },
    ...(caps.canViewOwnHomework
      ? [
          {
            icon: FileText,
            label: "Pending",
            value: unavailableSections?.includes("homework")
              ? "—"
              : String(data.pendingHomeworkCount).padStart(2, "0"),
            open: () => router.push("/(student)/homework"),
          },
        ]
      : []),
    ...(caps.canViewOwnExaminations
      ? [
          {
            icon: GraduationCap,
            label: "Exams",
            value: unavailableSections?.includes("examinations")
              ? "—"
              : String(data.upcomingExaminationsCount ?? data.upcomingExaminations.length).padStart(
                  2,
                  "0",
                ),
            open: openExams,
          },
        ]
      : []),
  ];
  const first = slots.findIndex((period) => period.isCurrentPeriod || period.startMinute > now);
  const start = first < 0 ? Math.max(0, slots.length - 4) : first;

  return (
    <View style={{ gap: spacing.md }}>
      <View>
        <AppText variant="screenTitle" style={{ fontWeight: "700" }}>
          {t("Overview")}
        </AppText>
        <AppText variant="meta" tone="secondary">
          {[profile.name, [profile.className, profile.sectionName].filter(Boolean).join(" ")]
            .filter(Boolean)
            .join(" · ")}
        </AppText>
      </View>
      <View
        style={{
          position: "relative",
          backgroundColor: "#044C3C",
          borderRadius: radius.md,
          padding: spacing.md,
          overflow: "hidden",
          minHeight: 154,
          justifyContent: "center",
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: 0,
            right: "-27%",
            width: "82%",
            aspectRatio: 480 / 190,
            opacity: 0.83,
          }}
        >
          <Svg width="100%" height="100%" viewBox="0 0 480 190">
            <Path d={studentCampusPath} stroke="#CEEFD8" strokeWidth={1.5} fill="none" />
          </Svg>
        </View>
        <View style={{ width: "68%", gap: 5, alignItems: "flex-start" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: slot?.isCurrentPeriod && !exam ? "#64F49A" : "#C6F9DE",
              }}
            />
            <AppText
              variant="micro"
              color="#FFFFFF"
              style={{ letterSpacing: 1, fontWeight: "700", textTransform: "uppercase" }}
            >
              {t(label)}
            </AppText>
          </View>
          <AppText variant="screenTitle" color="#FFFFFF" style={{ fontWeight: "700" }}>
            {title}
          </AppText>
          {active && (
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              <Clock size={15} color="#FFFFFF" />
              <AppText variant="meta" color="#FFFFFF" tabular>
                {formatMinutesAsClock(active.startMinute)} –{" "}
                {formatMinutesAsClock(active.endMinute)}
              </AppText>
            </View>
          )}
          {room && (
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              <MapPin size={15} color="#FFFFFF" />
              <AppText variant="meta" color="#FFFFFF" style={{ flexShrink: 1 }}>
                {room}
              </AppText>
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={exam ? openExams : openCalendar}
            hitSlop={4}
            style={{
              marginTop: 4,
              backgroundColor: "#FFFFFF",
              flexDirection: "row",
              gap: 5,
              alignItems: "center",
              borderRadius: 6,
              minHeight: 36,
              paddingHorizontal: 10,
            }}
          >
            <AppText variant="meta" color="#064C3C" style={{ fontWeight: "700", flexShrink: 1 }}>
              {t(exam ? "Exams" : "View timetable")}
            </AppText>
            <ArrowUpRight size={16} color="#064C3C" />
          </Pressable>
        </View>
      </View>
      <SurfaceGroup style={{ flexDirection: "row", paddingVertical: spacing.sm }}>
        {metrics.map(({ icon: Icon, label: key, value, open }, idx) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            onPress={open}
            style={{
              flex: 1,
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              gap: 5,
              minHeight: 44,
              borderLeftWidth: idx ? 1 : 0,
              borderLeftColor: colors.border,
            }}
          >
            <Icon size={18} color={colors.textPrimary} strokeWidth={1.6} />
            <View style={{ flexShrink: 1 }}>
              <AppText variant="sectionTitle" tabular style={{ fontWeight: "700" }}>
                {value}
              </AppText>
              <AppText variant="micro" tone="secondary">
                {t(key)}
              </AppText>
            </View>
          </Pressable>
        ))}
      </SurfaceGroup>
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
            onPress={openCalendar}
            style={{ flexDirection: "row", alignItems: "center", minHeight: 46, gap: 3 }}
          >
            <AppText variant="meta" tone="accent" style={{ fontWeight: "600" }}>
              {t("View all")}
            </AppText>
            <ArrowUpRight size={15} color={colors.accent} />
          </Pressable>
        </View>
        {slots.length === 0 && (
          <AppText variant="meta" tone="secondary" style={{ padding: spacing.sm }}>
            {holiday ? title : t("No classes scheduled")}
          </AppText>
        )}
        {slots.slice(start, start + 4).map((period, index) => {
          const cancelled = period.activeOverride?.overrideType === "CANCELLED";
          const live = period.isCurrentPeriod && !cancelled;
          const subject = isTeachingPeriod(period) && period.subjectId;
          return (
            <Pressable
              key={period.id}
              accessibilityRole="button"
              onPress={() =>
                subject ? router.push(`/(student)/subjects/${subject}`) : openCalendar()
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                minHeight: 44,
                paddingHorizontal: 8,
                borderTopColor: colors.divider,
                borderTopWidth: index && !live ? 1 : 0,
                backgroundColor: live ? colors.accentSoft : undefined,
                borderRadius: live ? 6 : 0,
              }}
            >
              <AppText
                variant="meta"
                tabular
                style={{ minWidth: 48, fontWeight: live ? "700" : "500" }}
              >
                {formatMinutesAsClock(period.startMinute)}
              </AppText>
              <AppText
                variant="bodyMedium"
                style={{
                  flex: 1,
                  textDecorationLine: cancelled ? "line-through" : "none",
                  fontWeight: period.isBreak ? "400" : "600",
                }}
              >
                {period.subjectName}
              </AppText>
              <AppText variant="meta" tone="secondary" style={{ maxWidth: "33%" }}>
                {cancelled ? t("Cancelled") : period.roomName || period.roomCode || "—"}
              </AppText>
            </Pressable>
          );
        })}
      </SurfaceGroup>
    </View>
  );
}
