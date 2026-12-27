import { attendanceHoliday } from "@arclivo/portal-core";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import {
  Calendar,
  CheckCircle2,
  Clock,
  MinusCircle,
  ShieldCheck,
  XCircle,
} from "lucide-react-native";
import {
  AppText,
  ICON_STROKE_WIDTH,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import type { AttendanceDayStatus } from "@/components/forms/learning-attendance-widgets";
import { useAppLocale } from "@/localization/i18n";

export function formatMinorCurrency(
  minor: string | number | null | undefined,
  currency: string | undefined,
  formatCurrency: (amount: number, currencyCode?: string) => string,
): string {
  if (minor == null || !/^-?\d+$/.test(String(minor))) return "—";
  const n = Number(minor);
  if (!Number.isSafeInteger(n)) return "—";
  return formatCurrency(n / 100, currency);
}

export function formatMinuteClock(totalMinutes: number): string {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function attendanceToneMeta(
  status: string,
  t: (k: string) => string,
): {
  label: string;
  shortCode: string;
  tone: "success" | "error" | "warning" | "info" | "neutral";
} {
  switch (status) {
    case "PRESENT":
      return { label: t("Present"), shortCode: "P", tone: "success" };
    case "ABSENT":
      return { label: t("Absent"), shortCode: "A", tone: "error" };
    case "LATE":
      return { label: t("Late"), shortCode: "L", tone: "warning" };
    case "HALF_DAY":
      return { label: t("Half Day"), shortCode: "½", tone: "warning" };
    case "APPROVED_LEAVE":
    case "LEAVE":
      return { label: t("Approved Leave"), shortCode: "LV", tone: "info" };
    case "ON_DUTY":
      return { label: t("On Duty"), shortCode: "OD", tone: "info" };
    case "EXCUSED_ABSENCE":
      return { label: t("Excused"), shortCode: "E", tone: "info" };
    case "NOT_REQUIRED":
    case "HOLIDAY":
      return { label: t("Holiday / Closed"), shortCode: "H", tone: "neutral" };
    default:
      return { label: t("Not marked"), shortCode: "–", tone: "neutral" };
  }
}

export function InteractiveAttendanceCalendar({
  month,
  days,
  holidays = [],
  onSelectDay,
}: {
  month: string;
  days: Array<{
    date: string;
    status: AttendanceDayStatus | string;
    isLate?: boolean;
    lateMinutes?: number | null;
    remarks?: string | null;
  }>;
  holidays?: Array<{
    title: string;
    startDate: string;
    endDate: string;
    isWorkingOverride: boolean;
  }>;
  onSelectDay?: (day: {
    date: string;
    status: string;
    isLate?: boolean;
    lateMinutes?: number | null;
    remarks?: string | null;
    holidayTitle?: string | null;
  }) => void;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { t } = useAppLocale();

  const [yStr, mStr] = month.split("-");
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const leadingBlanks = Array.from({ length: firstDow }, (_, idx) => idx);
  const byDate = new Map(days.map((d) => [d.date, d]));

  const cells: Array<{
    date: string;
    dayNum: string;
    status: string;
    isLate?: boolean;
    lateMinutes?: number | null;
    remarks?: string | null;
    holidayTitle?: string | null;
  }> = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const rec = byDate.get(iso);
    const hol = attendanceHoliday(holidays, iso);
    const status = rec?.status ?? (hol ? "HOLIDAY" : "NOT_MARKED");
    cells.push({
      date: iso,
      dayNum: String(d).padStart(2, "0"),
      status,
      isLate: rec?.isLate,
      lateMinutes: rec?.lateMinutes,
      remarks: rec?.remarks,
      holidayTitle: hol?.title ?? null,
    });
  }

  const tonePalette = (tone: "success" | "error" | "warning" | "info" | "neutral") => {
    switch (tone) {
      case "success":
        return { bg: colors.successSoft, fg: colors.success };
      case "error":
        return { bg: colors.errorSoft, fg: colors.error };
      case "warning":
        return { bg: colors.warningSoft, fg: colors.warningText };
      case "info":
        return { bg: colors.infoSoft, fg: colors.info };
      default:
        return { bg: colors.surfaceMuted, fg: colors.textSecondary };
    }
  };

  const weekdayLabels = ["S", "M", "T", "W", "T", "F", "S"];

  return (
    <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
      <View style={styles.weekHeaderRow}>
        {weekdayLabels.map((lbl, idx) => (
          <View key={idx} style={styles.weekHeaderCell}>
            <AppText variant="micro" tone="secondary" style={{ fontWeight: "600" }}>
              {lbl}
            </AppText>
          </View>
        ))}
      </View>

      <View style={styles.gridWrap}>
        {leadingBlanks.map((blank) => (
          <View key={`b-${blank}`} style={styles.dayCellSpacer} />
        ))}
        {cells.map((cell) => {
          const meta = attendanceToneMeta(
            cell.isLate && cell.status === "PRESENT" ? "LATE" : cell.status,
            t,
          );
          const pal = tonePalette(meta.tone);
          return (
            <Pressable
              key={cell.date}
              accessibilityRole="button"
              accessibilityLabel={`${cell.date}: ${meta.label}`}
              onPress={() => onSelectDay?.(cell)}
              style={[
                styles.dayCell,
                {
                  minHeight: Math.max(44, touchTargets.compactControlHeight),
                  backgroundColor: pal.bg,
                  borderRadius: radius.sm,
                },
              ]}
            >
              <AppText variant="micro" color={pal.fg} tabular style={{ fontWeight: "600" }}>
                {cell.dayNum}
              </AppText>
              <AppText variant="micro" color={pal.fg} style={{ fontSize: 10 }}>
                {cell.isLate && meta.shortCode === "P" ? "L" : meta.shortCode}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingTop: 4 }}>
        <StatusIconLegend Icon={CheckCircle2} color={colors.success} label={`P ${t("Present")}`} />
        <StatusIconLegend Icon={XCircle} color={colors.error} label={`A ${t("Absent")}`} />
        <StatusIconLegend Icon={Clock} color={colors.warningText} label={`L ${t("Late")}`} />
        <StatusIconLegend Icon={Calendar} color={colors.info} label={`LV ${t("Leave")}`} />
        <StatusIconLegend
          Icon={MinusCircle}
          color={colors.textSecondary}
          label={`– ${t("Unmarked")}`}
        />
      </View>
    </SurfaceGroup>
  );
}

function StatusIconLegend({
  Icon,
  color,
  label,
}: {
  Icon: typeof CheckCircle2;
  color: string;
  label: string;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Icon size={12} color={color} strokeWidth={2} />
      <AppText variant="micro" tone="secondary" style={{ fontSize: 11 }}>
        {label}
      </AppText>
    </View>
  );
}

export function SubjectPerformanceBars({
  title,
  items,
}: {
  title: string;
  items: Array<{ label: string; percentage: number; suffix?: string }>;
}) {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();

  return (
    <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
      <AppText variant="bodyMedium">{title}</AppText>
      {items.length === 0 ? (
        <AppText variant="meta" tone="secondary">
          {t("No published results yet")}
        </AppText>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {items.map((item) => {
            const clamped = Math.max(2, Math.min(100, Math.round(item.percentage)));
            return (
              <View key={item.label} style={{ gap: 4 }}>
                <View style={styles.barHeaderRow}>
                  <AppText variant="micro" numberOfLines={1} style={{ flex: 1 }}>
                    {item.label}
                  </AppText>
                  <AppText variant="micro" tone="secondary" tabular>
                    {item.percentage.toFixed(1)}% {item.suffix ? `(${item.suffix})` : ""}
                  </AppText>
                </View>
                <Svg width="100%" height={8} viewBox="0 0 100 8" preserveAspectRatio="none">
                  <Rect x={0} y={0} width={100} height={8} rx={4} fill={colors.surfaceMuted} />
                  <Rect x={0} y={0} width={clamped} height={8} rx={4} fill={colors.accent} />
                </Svg>
              </View>
            );
          })}
        </View>
      )}
    </SurfaceGroup>
  );
}

export function ParentIdCardPanel({
  schoolName,
  studentName,
  admissionNumber,
  className,
  sectionName,
  rollNumber,
  cardNumber,
  status,
  issuedAt,
}: {
  schoolName: string;
  studentName: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  rollNumber: string | null;
  cardNumber: string;
  status: string;
  issuedAt: string;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.accentBorder,
        borderWidth: 1,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.md,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          gap: spacing.sm,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText
            variant="micro"
            color={colors.accent}
            style={{ letterSpacing: 0.4, textTransform: "uppercase" }}
          >
            {schoolName}
          </AppText>
          <AppText variant="rowTitle" numberOfLines={1}>
            {studentName}
          </AppText>
        </View>
        <StatusIndicator label={status} tone={status === "ACTIVE" ? "success" : "neutral"} />
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.lg }}>
        <View>
          <AppText variant="micro" tone="secondary">
            {t("Admission No.")}
          </AppText>
          <AppText variant="bodyMedium" tabular>
            {admissionNumber}
          </AppText>
        </View>
        <View>
          <AppText variant="micro" tone="secondary">
            {t("Class")}
          </AppText>
          <AppText variant="bodyMedium">
            {[className, sectionName].filter(Boolean).join(" · ") || "—"}
          </AppText>
        </View>
        {rollNumber ? (
          <View>
            <AppText variant="micro" tone="secondary">
              {t("Roll No.")}
            </AppText>
            <AppText variant="bodyMedium" tabular>
              {rollNumber}
            </AppText>
          </View>
        ) : null}
      </View>

      <View
        style={{
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.divider,
          paddingTop: spacing.sm,
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <ShieldCheck size={14} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
          <AppText variant="micro" tone="secondary" tabular>
            {cardNumber}
          </AppText>
        </View>
        <AppText variant="micro" tone="secondary" tabular>
          {t("Issued")}: {issuedAt}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  weekHeaderRow: {
    flexDirection: "row",
  },
  weekHeaderCell: {
    width: "14.28%",
    alignItems: "center",
    paddingVertical: 2,
  },
  gridWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  dayCellSpacer: {
    width: "14.28%",
    padding: 2,
  },
  dayCell: {
    width: "13.28%",
    margin: "0.5%",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  barHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
});
