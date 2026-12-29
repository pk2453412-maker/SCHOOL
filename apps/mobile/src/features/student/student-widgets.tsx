import {attendanceLegend,attendanceStatus,attendanceWeekdays,attendanceMonthLabel,attendancePercent,shiftAttendanceMonth} from "@arclivo/portal-core";
import React from "react";
import { Image, Linking, Pressable, StyleSheet, View } from "react-native";
import { VerificationCode } from "@/components/forms/VerificationCode";
import {
  ChevronLeft, ChevronRight,
  Coffee,
  ExternalLink,
  MapPin,
  PlayCircle,
  RotateCcw,
  Video,
} from "lucide-react-native";
import {
  AppText,
  Avatar,
  BaseButton,
  ICON_STROKE_WIDTH,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthorizedBinaryUri } from "./student-storage";
import type {
  StudentAttendanceResponse,
  StudentIdCardAndCertsResponse,
  StudentLessonDetail,
  StudentTimetableSlot,
} from "./student-types";

export function formatMinutesAsClock(totalMinutes: number): string {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function formatBytesCompact(sizeBytes: number | null | undefined): string {
  if (!sizeBytes || sizeBytes <= 0) return "";
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${Math.round(sizeBytes / 1024)} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function TimetableAgendaList({
  slots,
  onSelectSlot,
}: {
  slots: StudentTimetableSlot[];
  onSelectSlot?: (slot: StudentTimetableSlot) => void;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();

  return (
    <SurfaceGroup>
      {slots.map((slot, index) => {
        const isCancelled = slot.activeOverride?.overrideType === "CANCELLED";
        const isLast = index === slots.length - 1;

        if (slot.isBreak) {
          return (
            <View
              key={slot.id}
              style={[
                styles.agendaRow,
                {
                  backgroundColor: colors.surfaceMuted,
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.sm + 2,
                  borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
                  borderBottomColor: colors.divider,
                },
              ]}
            >
              <View style={styles.timeCol}>
                <AppText variant="micro" tone="secondary" tabular>
                  {slot.startTime}
                </AppText>
                <AppText variant="micro" tone="muted" tabular>
                  {slot.endTime}
                </AppText>
              </View>
              <View style={[styles.markerDot, { backgroundColor: colors.borderStrong }]} />
              <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Coffee size={15} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="meta" tone="secondary" style={{ fontWeight: "500" }}>
                  {slot.subjectName || slot.periodLabel}
                </AppText>
              </View>
            </View>
          );
        }

        const inner = (
          <View
            style={[
              styles.agendaRow,
              {
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.md,
                backgroundColor: slot.isCurrentPeriod ? colors.accentSoft : "transparent",
                borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
                borderBottomColor: colors.divider,
              },
            ]}
          >
            <View style={styles.timeCol}>
              <AppText
                variant="bodyMedium"
                color={slot.isCurrentPeriod ? colors.accent : colors.textPrimary}
                tabular
              >
                {slot.startTime}
              </AppText>
              <AppText variant="micro" tone="secondary" tabular>
                {slot.endTime}
              </AppText>
            </View>

            <View
              style={[
                styles.accentBar,
                {
                  backgroundColor: isCancelled
                    ? colors.error
                    : slot.isCurrentPeriod
                      ? colors.accent
                      : slot.colorHex || colors.borderStrong,
                  borderRadius: radius.pill,
                },
              ]}
            />

            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <AppText
                  variant="rowTitle"
                  color={isCancelled ? colors.textMuted : colors.textPrimary}
                  numberOfLines={1}
                  style={isCancelled ? { textDecorationLine: "line-through", flex: 1 } : { flex: 1 }}
                >
                  {slot.subjectName}
                </AppText>
                {slot.isCurrentPeriod && !isCancelled ? (
                  <StatusIndicator label={t("Live")} tone="accent" />
                ) : slot.activeOverride ? (
                  <StatusIndicator
                    label={
                      isCancelled
                        ? t("Cancelled")
                        : slot.activeOverride.overrideType === "SUBSTITUTE"
                          ? t("Substitutes")
                          : t("Updated")
                    }
                    tone={isCancelled ? "error" : "warning"}
                  />
                ) : null}
              </View>

              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                {slot.teacherName ? (
                  <AppText variant="micro" tone="secondary" numberOfLines={1}>
                    {slot.teacherName}
                  </AppText>
                ) : null}
                {slot.roomCode ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                    <MapPin size={12} color={colors.textMuted} strokeWidth={ICON_STROKE_WIDTH} />
                    <AppText variant="micro" tone="secondary" tabular>
                      {slot.roomCode}
                    </AppText>
                  </View>
                ) : null}
                {slot.periodLabel ? (
                  <AppText variant="micro" tone="muted">
                    {slot.periodLabel}
                  </AppText>
                ) : null}
              </View>
            </View>
          </View>
        );

        if (!onSelectSlot) return <View key={slot.id}>{inner}</View>;

        return (
          <Pressable
            key={slot.id}
            accessibilityRole="button"
            accessibilityLabel={`${slot.subjectName} at ${slot.startTime}`}
            onPress={() => onSelectSlot(slot)}
            style={({ pressed }) => ({
              opacity: pressed ? 0.8 : 1,
            })}
          >
            {inner}
          </Pressable>
        );
      })}
    </SurfaceGroup>
  );
}

export function LessonBlocksRenderer({
  blocks,
}: {
  blocks: StudentLessonDetail["blocks"];
}) {
  const { colors, radius, spacing } = useAppTheme();

  if (!blocks || blocks.length === 0) {
    return null;
  }

  return (
    <View style={{ gap: spacing.md }}>
      {blocks.map((block, idx) => {
        const kind = (block.type || block.blockType || "PARAGRAPH").toUpperCase();
        const textVal = block.text ?? block.body ?? block.content ?? "";

        if (kind === "HEADING") {
          return (
            <AppText key={block.id ?? idx} variant="sectionTitle" style={{ marginTop: idx > 0 ? spacing.xs : 0 }}>
              {block.title ?? textVal}
            </AppText>
          );
        }

        if (kind === "CALLOUT" || kind === "KEY_POINT") {
          return (
            <View
              key={block.id ?? idx}
              style={{
                backgroundColor: colors.infoSoft,
                borderLeftWidth: 3,
                borderLeftColor: colors.info,
                borderRadius: radius.md,
                padding: spacing.md,
                gap: 4,
              }}
            >
              {block.title ? (
                <AppText variant="bodyMedium" color={colors.info}>
                  {block.title}
                </AppText>
              ) : null}
              <AppText variant="body">{textVal}</AppText>
            </View>
          );
        }

        if (kind === "VIDEO" && block.url) {
          return (
            <SurfaceGroup key={block.id ?? idx} style={{ padding: spacing.md, gap: spacing.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Video size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="rowTitle" style={{ flex: 1 }}>
                  {block.title ?? block.caption ?? "Lesson Video"}
                </AppText>
              </View>
              <AppText variant="micro" tone="secondary">
                Tap play to open video manually (autoplay disabled).
              </AppText>
              <BaseButton
                label="Play video resource"
                variant="outline"
                compact
                icon={<PlayCircle size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => {
                  if (block.url && /^https?:\/\//i.test(block.url)) {
                    void Linking.openURL(block.url);
                  }
                }}
              />
            </SurfaceGroup>
          );
        }

        if ((kind === "EXTERNAL_LINK" || kind === "LINK") && block.url) {
          return (
            <Pressable
              key={block.id ?? idx}
              accessibilityRole="link"
              onPress={() => {
                if (block.url && /^https?:\/\//i.test(block.url)) {
                  void Linking.openURL(block.url);
                }
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                padding: spacing.md,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: radius.md,
              }}
            >
              <ExternalLink size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
              <AppText variant="bodyMedium" color={colors.accent} style={{ flex: 1 }}>
                {block.title ?? textVal ?? block.url}
              </AppText>
            </Pressable>
          );
        }

        return (
          <View key={block.id ?? idx} style={{ gap: 4 }}>
            {block.title ? <AppText variant="bodyMedium">{block.title}</AppText> : null}
            <AppText variant="body" style={{ lineHeight: 22 }}>
              {textVal}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Official Student Digital ID Card. Preserves official light appearance even when dark theme is active.
 */
export function StudentDigitalIdCard({
  card,
  showBack,
  onToggleSide,
}: {
  card: NonNullable<StudentIdCardAndCertsResponse["idCard"]>;
  showBack: boolean;
  onToggleSide?: () => void;
}) {
  const { radius } = useAppTheme();
  const { t } = useAppLocale();
  const photoUri = useAuthorizedBinaryUri(card.photoUrl, Boolean(card.photoUrl));
  const logoUri = useAuthorizedBinaryUri(card.schoolLogoUrl, Boolean(card.schoolLogoUrl));
  const headerColor = card.primaryColorHex || "#1E3A8A";
  const accentColor = card.accentColorHex || "#0F172A";

  return (
    <View
      style={{
        backgroundColor: "#FFFFFF",
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: "#CBD5E1",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          backgroundColor: headerColor,
          paddingHorizontal: 16,
          paddingVertical: 12,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        {logoUri ? (
          <Image source={{ uri: logoUri }} style={{ width: 32, height: 32, borderRadius: 6 }} />
        ) : (
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 6,
              backgroundColor: "rgba(255,255,255,0.2)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AppText variant="micro" color="#FFFFFF" style={{ fontWeight: "700" }}>
              {card.schoolName.slice(0, 2).toUpperCase()}
            </AppText>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <AppText variant="bodyMedium" color="#FFFFFF" numberOfLines={1} style={{ fontWeight: "700" }}>
            {card.schoolName}
          </AppText>
          <AppText variant="micro" color="rgba(255,255,255,0.9)" numberOfLines={1}>
            {card.headerText}
          </AppText>
        </View>
        <View
          style={{
            backgroundColor: "rgba(255,255,255,0.18)",
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 4,
          }}
        >
          <AppText variant="micro" color="#FFFFFF" style={{ fontSize: 10, fontWeight: "600" }}>
            {card.status}
          </AppText>
        </View>
      </View>

      {!showBack ? (
        <View style={{ padding: 16, gap: 14 }}>
          <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
            <View
              style={{
                width: 72,
                height: 86,
                borderRadius: 8,
                overflow: "hidden",
                borderWidth: 1,
                borderColor: "#E2E8F0",
                backgroundColor: "#F8FAFC",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={{ width: 72, height: 86 }} />
              ) : (
                <Avatar name={card.studentName} size={52} />
              )}
            </View>

            <View style={{ flex: 1, gap: 5 }}>
              <AppText variant="sectionTitle" color="#0F172A" numberOfLines={2}>
                {card.studentName}
              </AppText>
              <AppText variant="bodyMedium" color="#334155">
                {card.className ?? "-"}
                {card.sectionName ? ` · ${card.sectionName}` : ""}
              </AppText>
              <View style={{ flexDirection: "row", gap: 16, marginTop: 2 }}>
                <View>
                  <AppText variant="micro" color="#64748B">
                    {t("Admission No.")}
                  </AppText>
                  <AppText variant="micro" color="#0F172A" tabular style={{ fontWeight: "600" }}>
                    {card.admissionNumber}
                  </AppText>
                </View>
                <View>
                  <AppText variant="micro" color="#64748B">
                    {t("Roll No.")}
                  </AppText>
                  <AppText variant="micro" color="#0F172A" tabular style={{ fontWeight: "600" }}>
                    {card.rollNumber ?? "-"}
                  </AppText>
                </View>
              </View>
            </View>
          </View>

          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 10,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: "#E2E8F0",
              paddingTop: 10,
            }}
          >
            <View style={{ minWidth: 80 }}>
              <AppText variant="micro" color="#64748B">
                {t("Academic Session")}
              </AppText>
              <AppText variant="micro" color="#0F172A" style={{ fontWeight: "600" }}>
                {card.academicSession ?? "-"}
              </AppText>
            </View>
            <View style={{ minWidth: 96 }}>
              <AppText variant="micro" color="#64748B">
                ID
              </AppText>
              <AppText variant="micro" color="#0F172A" tabular numberOfLines={1} style={{ fontWeight: "600" }}>
                {card.cardNumber}
              </AppText>
            </View>
            <View style={{ alignItems: "flex-end", minWidth: 82 }}>
              <AppText variant="micro" color="#64748B">
                {t("Valid")}
              </AppText>
              <AppText variant="micro" color="#0F172A" tabular numberOfLines={1} style={{ fontWeight: "600" }}>
                {(card.expiresAt ?? card.issuedAt).slice(0, 10)}
              </AppText>
            </View>
          </View>
        </View>
      ) : (
        <View style={{ padding: 16, gap: 12, flexDirection: "row", alignItems: "center" }}>
          <VerificationCode value={`STUDENT:${card.qrReferenceCode}`} size={116} />
          <View style={{ flex: 1, gap: 4 }}>
            <AppText variant="bodyMedium" color="#0F172A">
              {t("Official Verification")}
            </AppText>
            <AppText variant="micro" color="#475569" tabular>
              Ref: {card.qrReferenceCode}
            </AppText>
            {card.branchName ? (
              <AppText variant="micro" color="#475569">
                Branch: {card.branchName}
              </AppText>
            ) : null}
            <AppText variant="micro" color="#64748B" style={{ marginTop: 2 }}>
              {card.footerText}
            </AppText>
          </View>
        </View>
      )}

      <View
        style={{
          backgroundColor: accentColor,
          paddingHorizontal: 16,
          paddingVertical: 8,
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <AppText variant="micro" color="rgba(255,255,255,0.9)" numberOfLines={1} style={{ flex: 1 }}>
          {card.footerText}
        </AppText>
        {onToggleSide ? (
          <Pressable
            accessibilityRole="button"
            onPress={onToggleSide}
            style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 10 }}
          >
            <RotateCcw size={13} color="#FFFFFF" strokeWidth={2} />
            <AppText variant="micro" color="#FFFFFF" style={{ fontWeight: "600" }}>
              {showBack ? "Front" : "Back"}
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function StudentAttendanceCalendar({
  data,
  selectedDate,
  onChangeMonth,
  onSelectDay,
}: {
  data: StudentAttendanceResponse;
  selectedDate?: string;
  onChangeMonth: (month: string) => void;
  onSelectDay: (date: string) => void;
}) {
  const { colors, spacing, radius } = useAppTheme();
  const { t, language } = useAppLocale();
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  const { yearMonth, monthly } = data;
  const days = monthly.calendarDays;
  const palette = {
    success: [colors.successSoft, colors.success],
    error: [colors.errorSoft, colors.error],
    warning: [colors.warningSoft, colors.warningText],
    info: [colors.infoSoft, colors.info],
    neutral: [colors.surfaceMuted, colors.textSecondary],
  } as const;
  const nav = (direction: -1 | 1) => {
    const disabled = direction < 0 ? yearMonth <= data.firstMonth : yearMonth >= data.lastMonth;
    const Icon = direction < 0 ? ChevronLeft : ChevronRight;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(direction < 0 ? "Previous month" : "Next month")}
        disabled={disabled}
        accessibilityState={{ disabled }}
        onPress={() => onChangeMonth(shiftAttendanceMonth(yearMonth, direction))}
        style={{
          height: 44,
          width: 44,
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled ? 0.3 : 1,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <Icon color={colors.accent} size={18} />
      </Pressable>
    );
  };
  return (
    <SurfaceGroup style={{ padding: spacing.sm, gap: spacing.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
        {nav(-1)}
        <View style={{ flex: 1, alignItems: "center" }}>
          <AppText variant="rowTitle">{attendanceMonthLabel(yearMonth, locale)}</AppText>
          <AppText variant="micro" tone="secondary" tabular>
            {t("Monthly attendance")} · {attendancePercent(monthly.percentage)}
          </AppText>
        </View>
        {nav(1)}
      </View>
      <View style={{ flexDirection: "row" }}>
        {attendanceWeekdays(locale).map((label) => (
          <View key={label} style={{ flex: 1, alignItems: "center" }}>
            <AppText variant="micro" tone="secondary">
              {label}
            </AppText>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {Array.from({ length: days[0]?.weekday ?? 0 }, (_, i) => (
          <View key={i} style={{ width: "14.285%" }} />
        ))}
        {days.map((day) => {
          const info = attendanceStatus(day.status, day.isLate);
          const [bg, fg] = palette[info.tone];
          const selected = day.date === selectedDate;
          return (
            <Pressable
              key={day.date}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={[day.date, t(info.label), day.holidayTitle]
                .filter(Boolean)
                .join(", ")}
              onPress={() => onSelectDay(day.date)}
              style={{ width: "14.285%", padding: 2 }}
            >
              <View
                style={{
                  minHeight: 42,
                  borderWidth: 2,
                  borderColor: selected ? colors.accent : "transparent",
                  borderRadius: radius.sm,
                  backgroundColor: bg,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AppText variant="micro" style={{ fontWeight: "600" }} tabular>
                  {Number(day.date.slice(-2))}
                </AppText>
                <AppText variant="micro" color={fg} style={{ fontWeight: "700", fontSize: 10 }}>
                  {info.code}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View
        style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, padding: spacing.xs }}
      >
        {attendanceLegend(days).map((info) => (
          <View key={info.label} style={{ flexDirection: "row", gap: 4, alignItems: "center" }}>
            <AppText color={palette[info.tone][1]} variant="micro" style={{ fontWeight: "700" }}>
              {info.code}
            </AppText>
            <AppText variant="micro" tone="secondary">
              {t(info.label)}
            </AppText>
          </View>
        ))}
      </View>
    </SurfaceGroup>
  );
}

const styles = StyleSheet.create({
  agendaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  timeCol: {
    width: 48,
    alignItems: "flex-end",
  },
  markerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  accentBar: {
    width: 4,
    alignSelf: "stretch",
    minHeight: 28,
  },
});
