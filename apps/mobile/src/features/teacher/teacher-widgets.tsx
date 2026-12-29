import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Check, Clock, Lock, Minus, X } from "lucide-react-native";
import { AppText, ICON_STROKE_WIDTH, useAppTheme } from "@/design-system";

export type MarkAttendanceStatus =
  | "NOT_MARKED"
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "HALF_DAY"
  | "APPROVED_LEAVE"
  | "EXCUSED_ABSENCE"
  | "NOT_REQUIRED";

const FAST_PRIMARY_BUTTONS: Array<{
  status: MarkAttendanceStatus;
  shortLabel: string;
  a11y: string;
}> = [
  { status: "PRESENT", shortLabel: "Present", a11y: "Present" },
  { status: "ABSENT", shortLabel: "Absent", a11y: "Absent" },
  { status: "LATE", shortLabel: "Late", a11y: "Late" },
  { status: "HALF_DAY", shortLabel: "Half", a11y: "Half Day" },
];

export function FastAttendanceRosterRow({
  studentName,
  admissionNumber,
  rollNumber,
  status,
  lateMinutes = 0,
  remarks,
  leaveTypeName,
  hasLeaveConflict,
  canRequestCorrection,
  isLast,
  locked,
  onSelectStatus,
  onOpenRemark,
  onOpenLateMinutes,
  onOpenCorrection,
}: {
  studentName: string;
  admissionNumber: string;
  rollNumber?: string | null;
  status: MarkAttendanceStatus;
  lateMinutes?: number;
  remarks?: string | null;
  leaveTypeName?: string | null;
  hasLeaveConflict?: boolean;
  canRequestCorrection?: boolean;
  isLast: boolean;
  locked?: boolean;
  onSelectStatus: (status: MarkAttendanceStatus) => void;
  onOpenRemark?: () => void;
  onOpenLateMinutes?: () => void;
  onOpenCorrection?: () => void;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();

  const colorsFor = (st: MarkAttendanceStatus, active: boolean) => {
    if (!active) {
      return { bg: colors.surfaceMuted, fg: colors.textSecondary, border: colors.border };
    }
    switch (st) {
      case "PRESENT":
        return { bg: colors.successSoft, fg: colors.success, border: colors.success };
      case "ABSENT":
        return { bg: colors.errorSoft, fg: colors.error, border: colors.error };
      case "LATE":
      case "HALF_DAY":
        return { bg: colors.warningSoft, fg: colors.warningText, border: colors.warning };
      default:
        return { bg: colors.infoSoft, fg: colors.info, border: colors.info };
    }
  };

  const isRowProtected =
    Boolean(locked) || status === "APPROVED_LEAVE" || status === "NOT_REQUIRED";

  return (
    <View
      style={[
        styles.rosterRow,
        {
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm + 3,
          borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
          borderBottomColor: colors.divider,
        },
      ]}
    >
      <View style={styles.rosterHeader}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="bodyMedium" numberOfLines={1}>
            {rollNumber ? `${rollNumber}. ` : ""}
            {studentName}
          </AppText>
          <AppText variant="micro" tone="secondary" tabular numberOfLines={1}>
            {admissionNumber}
            {status === "LATE" && lateMinutes > 0 ? ` · +${lateMinutes}m late` : ""}
            {hasLeaveConflict && leaveTypeName ? ` · Approved leave: ${leaveTypeName}` : ""}
          </AppText>
        </View>
        {canRequestCorrection && onOpenCorrection ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Request correction for ${studentName}`}
            onPress={onOpenCorrection}
            style={{
              minHeight: Math.max(36, touchTargets.compactControlHeight - 4),
              justifyContent: "center",
              paddingHorizontal: spacing.xs,
            }}
          >
            <AppText variant="micro" color={colors.accent} style={{ fontWeight: "600" }}>
              Correct
            </AppText>
          </Pressable>
        ) : onOpenRemark && !isRowProtected ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add remark for ${studentName}`}
            onPress={onOpenRemark}
            style={{
              minHeight: Math.max(36, touchTargets.compactControlHeight - 4),
              justifyContent: "center",
              paddingHorizontal: spacing.xs,
            }}
          >
            <AppText variant="micro" color={colors.accent} style={{ fontWeight: "600" }}>
              {remarks ? "Note*" : "Note"}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {status === "APPROVED_LEAVE" || status === "NOT_REQUIRED" ? (
        <Pressable
          disabled
          accessibilityRole="button"
          accessibilityLabel={
            status === "APPROVED_LEAVE"
              ? `${studentName}: Approved Leave`
              : `${studentName}: Not Required`
          }
          accessibilityState={{ selected: true, disabled: true }}
          style={[
            styles.protectedBadge,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              borderRadius: radius.sm,
            },
          ]}
        >
          <Lock size={13} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
          <AppText variant="micro" color={colors.textPrimary} style={{ fontWeight: "600" }}>
            {status === "APPROVED_LEAVE"
              ? `Approved Leave${leaveTypeName ? ` · ${leaveTypeName}` : ""} (Locked)`
              : "Not Required · Holiday"}
          </AppText>
        </Pressable>
      ) : (
        <View style={styles.pillsRow}>
          {FAST_PRIMARY_BUTTONS.map((btn) => {
            const active = status === btn.status;
            const pal = colorsFor(btn.status, active);
            return (
              <Pressable
                key={btn.status}
                disabled={isRowProtected}
                accessibilityRole="button"
                accessibilityLabel={`${studentName}: ${btn.a11y}`}
                accessibilityState={{ selected: active, disabled: isRowProtected }}
                onPress={() => onSelectStatus(btn.status)}
                style={[
                  styles.statusBtn,
                  {
                    minHeight: Math.max(42, touchTargets.compactControlHeight),
                    backgroundColor: pal.bg,
                    borderColor: pal.border,
                    borderRadius: radius.sm,
                    opacity: isRowProtected && !active ? 0.55 : 1,
                  },
                ]}
              >
                {btn.status === "PRESENT" ? (
                  <Check size={12} color={pal.fg} strokeWidth={active ? 2.5 : ICON_STROKE_WIDTH} />
                ) : btn.status === "ABSENT" ? (
                  <X size={12} color={pal.fg} strokeWidth={active ? 2.5 : ICON_STROKE_WIDTH} />
                ) : btn.status === "LATE" ? (
                  <Clock size={12} color={pal.fg} strokeWidth={active ? 2.5 : ICON_STROKE_WIDTH} />
                ) : (
                  <Minus size={12} color={pal.fg} strokeWidth={active ? 2.5 : ICON_STROKE_WIDTH} />
                )}
                <AppText
                  variant="micro"
                  color={pal.fg}
                  numberOfLines={1}
                  style={{ fontWeight: active ? "700" : "500" }}
                >
                  {btn.shortLabel}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      )}

      {status === "LATE" && !isRowProtected && onOpenLateMinutes ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Set late minutes for ${studentName}`}
          onPress={onOpenLateMinutes}
          style={{ alignSelf: "flex-start", paddingVertical: 2 }}
        >
          <AppText variant="micro" color={colors.warningText} tabular>
            Late arrival: {lateMinutes > 0 ? `${lateMinutes} mins` : "Tap to enter minutes"}
          </AppText>
        </Pressable>
      ) : null}

      {remarks ? (
        <AppText variant="micro" tone="secondary" numberOfLines={2}>
          Note: {remarks}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rosterRow: {
    gap: 8,
  },
  rosterHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  pillsRow: {
    flexDirection: "row",
    gap: 6,
  },
  statusBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 6,
  },
  protectedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});

export { ICON_STROKE_WIDTH };
