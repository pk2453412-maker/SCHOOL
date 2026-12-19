import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Check, Clock, X } from "lucide-react-native";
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

const STATUS_BUTTONS: Array<{
  status: MarkAttendanceStatus;
  shortLabel: string;
  a11y: string;
}> = [
  { status: "PRESENT", shortLabel: "P", a11y: "Present" },
  { status: "ABSENT", shortLabel: "A", a11y: "Absent" },
  { status: "LATE", shortLabel: "L", a11y: "Late" },
  { status: "HALF_DAY", shortLabel: "HD", a11y: "Half Day" },
  { status: "APPROVED_LEAVE", shortLabel: "LV", a11y: "Approved Leave" },
  { status: "EXCUSED_ABSENCE", shortLabel: "E", a11y: "Excused" },
];

export function FastAttendanceRosterRow({
  studentName,
  admissionNumber,
  rollNumber,
  status,
  isLast,
  locked,
  onSelectStatus,
  onOpenRemark,
}: {
  studentName: string;
  admissionNumber: string;
  rollNumber?: string | null;
  status: MarkAttendanceStatus;
  isLast: boolean;
  locked?: boolean;
  onSelectStatus: (status: MarkAttendanceStatus) => void;
  onOpenRemark?: () => void;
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

  return (
    <View
      style={[
        styles.rosterRow,
        {
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm + 2,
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
          <AppText variant="micro" tone="secondary" tabular>
            {admissionNumber}
          </AppText>
        </View>
        {onOpenRemark ? (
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
            <AppText variant="micro" color={colors.accent}>
              Note
            </AppText>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.pillsRow}>
        {STATUS_BUTTONS.map((btn) => {
          const active = status === btn.status;
          const pal = colorsFor(btn.status, active);
          return (
            <Pressable
              key={btn.status}
              disabled={locked}
              accessibilityRole="button"
              accessibilityLabel={`${studentName}: ${btn.a11y}`}
              accessibilityState={{ selected: active, disabled: Boolean(locked) }}
              onPress={() => onSelectStatus(btn.status)}
              style={[
                styles.statusBtn,
                {
                  minHeight: Math.max(40, touchTargets.compactControlHeight),
                  backgroundColor: pal.bg,
                  borderColor: pal.border,
                  borderRadius: radius.sm,
                },
              ]}
            >
              {btn.status === "PRESENT" && active ? (
                <Check size={12} color={pal.fg} strokeWidth={2.5} />
              ) : btn.status === "ABSENT" && active ? (
                <X size={12} color={pal.fg} strokeWidth={2.5} />
              ) : btn.status === "LATE" && active ? (
                <Clock size={12} color={pal.fg} strokeWidth={2.5} />
              ) : null}
              <AppText
                variant="micro"
                color={pal.fg}
                style={{ fontWeight: active ? "700" : "500" }}
              >
                {btn.shortLabel}
              </AppText>
            </Pressable>
          );
        })}
      </View>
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
    flexWrap: "wrap",
    gap: 6,
  },
  statusBtn: {
    flexGrow: 1,
    minWidth: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    borderWidth: 1,
    paddingHorizontal: 6,
  },
});

export { ICON_STROKE_WIDTH };
