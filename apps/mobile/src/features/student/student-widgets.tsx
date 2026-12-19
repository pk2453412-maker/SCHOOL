import React from "react";
import { Image, Linking, Pressable, StyleSheet, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import {
  CheckCircle2,
  Clock,
  Coffee,
  ExternalLink,
  FileText,
  MapPin,
  MinusCircle,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  UserCheck,
  Video,
  XCircle,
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
 * Deterministic compact visual barcode/QR matrix encoding only the safe
 * verification token (no sensitive PII). Always renders light high-contrast cells.
 */
function VerificationQrMatrix({ referenceCode, size = 74 }: { referenceCode: string; size?: number }) {
  const cells = 11;
  const cellSize = size / cells;
  let hash = 2166136261;
  for (let i = 0; i < referenceCode.length; i += 1) {
    hash ^= referenceCode.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const rects: React.ReactNode[] = [];
  for (let r = 0; r < cells; r += 1) {
    for (let c = 0; c < cells; c += 1) {
      const inTopLeftFinder = r < 3 && c < 3;
      const inTopRightFinder = r < 3 && c >= cells - 3;
      const inBottomLeftFinder = r >= cells - 3 && c < 3;
      const isFinderBorder =
        (inTopLeftFinder && (r === 0 || r === 2 || c === 0 || c === 2 || (r === 1 && c === 1))) ||
        (inTopRightFinder && (r === 0 || r === 2 || c === cells - 1 || c === cells - 3 || (r === 1 && c === cells - 2))) ||
        (inBottomLeftFinder && (r === cells - 1 || r === cells - 3 || c === 0 || c === 2 || (r === cells - 2 && c === 1)));
      const inFinder = inTopLeftFinder || inTopRightFinder || inBottomLeftFinder;
      const bit = (((hash >>> ((r * 5 + c * 3) % 24)) ^ (r * 7 + c * 11)) & 1) === 1;
      if (isFinderBorder || (!inFinder && bit)) {
        rects.push(
          <Rect
            key={`${r}-${c}`}
            x={c * cellSize}
            y={r * cellSize}
            width={cellSize}
            height={cellSize}
            fill="#0F172A"
          />,
        );
      }
    }
  }

  return (
    <View
      style={{
        backgroundColor: "#FFFFFF",
        padding: 4,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: "#E2E8F0",
      }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Rect x={0} y={0} width={size} height={size} fill="#FFFFFF" />
        {rects}
      </Svg>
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
          <VerificationQrMatrix referenceCode={card.qrReferenceCode} size={82} />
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
  yearMonth,
  days,
  selectedDate,
  onSelectDay,
  onChangeMonth,
}: {
  yearMonth: string;
  days: StudentAttendanceResponse["monthly"]["calendarDays"];
  selectedDate?: string | null;
  onSelectDay: (day: StudentAttendanceResponse["monthly"]["calendarDays"][number]) => void;
  onChangeMonth: (nextYearMonth: string) => void;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();

  const shiftMonth = (delta: number) => {
    const [yr, mo] = yearMonth.split("-").map(Number);
    const dt = new Date(Date.UTC(yr, mo - 1 + delta, 1));
    const next = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
    onChangeMonth(next);
  };

  const firstWeekday = days[0]?.weekday ?? 0;
  const leadingBlanks = Array.from({ length: firstWeekday });

  const statusMeta = (status: string) => {
    switch (status) {
      case "PRESENT":
        return { code: "P", bg: colors.successSoft, fg: colors.success, Icon: CheckCircle2 };
      case "ABSENT":
        return { code: "A", bg: colors.errorSoft, fg: colors.error, Icon: XCircle };
      case "LATE":
        return { code: "LT", bg: colors.warningSoft, fg: colors.warningText, Icon: Clock };
      case "EXCUSED_LEAVE":
        return { code: "L", bg: colors.infoSoft, fg: colors.info, Icon: FileText };
      case "HALF_DAY":
        return { code: "HD", bg: colors.warningSoft, fg: colors.warningText, Icon: UserCheck };
      case "HOLIDAY":
        return { code: "H", bg: colors.accentSoft, fg: colors.accent, Icon: RefreshCw };
      case "WEEKEND":
        return { code: "W", bg: colors.surfaceMuted, fg: colors.textMuted, Icon: MinusCircle };
      default:
        return { code: "—", bg: "transparent", fg: colors.textMuted, Icon: MinusCircle };
    }
  };

  const weekLabels = ["S", "M", "T", "W", "T", "F", "S"];

  return (
    <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <BaseButton label="<" variant="outline" compact onPress={() => shiftMonth(-1)} accessibilityLabel="Previous month" />
        <AppText variant="rowTitle" tabular>
          {yearMonth}
        </AppText>
        <BaseButton label=">" variant="outline" compact onPress={() => shiftMonth(1)} accessibilityLabel="Next month" />
      </View>

      <View style={{ flexDirection: "row" }}>
        {weekLabels.map((lbl, i) => (
          <View key={i} style={{ flex: 1, alignItems: "center" }}>
            <AppText variant="micro" tone="muted" style={{ fontWeight: "600" }}>
              {lbl}
            </AppText>
          </View>
        ))}
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {leadingBlanks.map((_, i) => (
          <View key={`blank-${i}`} style={{ width: "14.285%", aspectRatio: 1, padding: 2 }} />
        ))}
        {days.map((day) => {
          const dayNum = Number(day.date.slice(8, 10));
          const meta = statusMeta(day.status);
          const isSelected = selectedDate === day.date;
          return (
            <Pressable
              key={day.date}
              accessibilityRole="button"
              accessibilityLabel={`${day.date} ${day.status}`}
              onPress={() => onSelectDay(day)}
              style={{
                width: "14.285%",
                padding: 2,
              }}
            >
              <View
                style={{
                  minHeight: 44,
                  borderRadius: radius.sm,
                  backgroundColor: meta.bg,
                  borderWidth: isSelected ? 2 : 1,
                  borderColor: isSelected ? colors.accent : colors.border,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 1,
                }}
              >
                <AppText variant="micro" color={colors.textPrimary} tabular style={{ fontWeight: "600" }}>
                  {dayNum}
                </AppText>
                <AppText variant="micro" color={meta.fg} style={{ fontSize: 10, fontWeight: "700" }}>
                  {meta.code}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 10,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.divider,
          paddingTop: spacing.sm,
        }}
      >
        {[
          { code: "P", label: t("Present"), color: colors.success },
          { code: "A", label: t("Absent"), color: colors.error },
          { code: "L", label: t("Leave"), color: colors.info },
          { code: "LT", label: t("Late"), color: colors.warningText },
          { code: "H", label: t("Holiday"), color: colors.accent },
          { code: "W", label: t("Weekend"), color: colors.textMuted },
        ].map((item) => (
          <View key={item.code} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <AppText variant="micro" color={item.color} style={{ fontWeight: "700" }}>
              [{item.code}]
            </AppText>
            <AppText variant="micro" tone="secondary">
              {item.label}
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
