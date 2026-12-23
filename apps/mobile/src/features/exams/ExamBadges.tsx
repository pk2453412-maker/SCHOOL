import React from "react";
import { Pressable, View } from "react-native";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileEdit,
  XCircle,
} from "lucide-react-native";
import { mapExamStatusBadge } from "@arclivo/examinations/controller";
import { AppText, ICON_STROKE_WIDTH, useAppTheme } from "@/design-system";
import { useExamStrings } from "./exams-locale";

export function ExamStatusBadge({
  status,
  compact = false,
}: {
  status: string;
  compact?: boolean;
}) {
  const { colors } = useAppTheme();
  const strings = useExamStrings();
  const { tone, label } = mapExamStatusBadge(status, strings.language);

  const palette =
    tone === "success"
      ? { bg: colors.successSoft, fg: colors.success, border: colors.success }
      : tone === "info"
        ? { bg: colors.infoSoft, fg: colors.info, border: colors.info }
        : tone === "warning"
          ? { bg: colors.warningSoft, fg: colors.warningText, border: colors.warning }
          : tone === "error"
            ? { bg: colors.errorSoft, fg: colors.error, border: colors.error }
            : { bg: colors.surfaceMuted, fg: colors.textSecondary, border: colors.borderStrong };

  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "info"
        ? CalendarClock
        : tone === "warning"
          ? Clock
          : tone === "error"
            ? AlertTriangle
            : FileEdit;

  return (
    <View
      accessibilityLabel={`Status: ${label}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: compact ? 6 : 9,
        paddingVertical: compact ? 2 : 4,
        borderRadius: 999,
        backgroundColor: palette.bg,
        borderWidth: 1,
        borderColor: palette.border,
        alignSelf: "flex-start",
      }}
    >
      <Icon size={compact ? 11 : 13} color={palette.fg} strokeWidth={ICON_STROKE_WIDTH} />
      <AppText
        variant="micro"
        numberOfLines={1}
        style={{ color: palette.fg, fontSize: compact ? 10.5 : 11.5, fontWeight: "700" }}
      >
        {label}
      </AppText>
    </View>
  );
}

export interface HallSeatItem {
  id: string;
  seatCode: string;
  rowIndex: number;
  colIndex: number;
  isLocked?: boolean;
  candidate?: { examRollNumber?: string | null } | null;
  student?: { preferredDisplayName?: string | null } | null;
}

export function ExamSeatingGrid({
  rowsCount,
  columnsCount,
  seats,
  selectedSeatId,
  onSelectSeat,
}: {
  rowsCount: number;
  columnsCount: number;
  seats: HallSeatItem[];
  selectedSeatId?: string | null;
  onSelectSeat: (seat: HallSeatItem | null, row: number, col: number) => void;
}) {
  const { colors, spacing } = useAppTheme();
  const strings = useExamStrings();
  const byCoord = new Map<string, HallSeatItem>();
  for (const s of seats) {
    byCoord.set(`${s.rowIndex}:${s.colIndex}`, s);
  }

  return (
    <View style={{ gap: spacing.xs }}>
      <View
        style={{
          paddingVertical: 6,
          paddingHorizontal: 10,
          borderRadius: 8,
          backgroundColor: colors.infoSoft,
          borderWidth: 1,
          borderColor: colors.info,
          alignItems: "center",
        }}
      >
        <AppText variant="micro" style={{ color: colors.info, fontWeight: "700" }}>
          {strings.tr("Invigilator Desk / Front Entrance", "निरीक्षक मेज़ / मुख्य द्वार")}
        </AppText>
      </View>

      {Array.from({ length: Math.min(rowsCount, 12) }, (_, rIdx) => {
        const r = rIdx + 1;
        return (
          <View key={r} style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {Array.from({ length: Math.min(columnsCount, 8) }, (_, cIdx) => {
              const c = cIdx + 1;
              const seat = byCoord.get(`${r}:${c}`) ?? null;
              const selected = seat && seat.id === selectedSeatId;
              const bg = selected
                ? colors.warningSoft
                : seat
                  ? colors.infoSoft
                  : colors.successSoft;
              const border = selected
                ? colors.warning
                : seat
                  ? colors.info
                  : colors.success;
              return (
                <Pressable
                  key={`${r}-${c}`}
                  onPress={() => onSelectSeat(seat, r, c)}
                  accessibilityRole="button"
                  accessibilityLabel={`Row ${r} Column ${c} ${seat?.candidate?.examRollNumber ?? "Available"}`}
                  style={{
                    minWidth: 68,
                    minHeight: 46,
                    paddingHorizontal: 8,
                    paddingVertical: 6,
                    borderRadius: 10,
                    backgroundColor: bg,
                    borderWidth: selected ? 2 : 1,
                    borderColor: border,
                    flexGrow: 1,
                  }}
                >
                  <AppText variant="micro" style={{ fontWeight: "700" }}>
                    {seat?.seatCode ?? `R${r}C${c}`}
                  </AppText>
                  <AppText variant="micro" tone="secondary" numberOfLines={1}>
                    {seat
                      ? seat.candidate?.examRollNumber ?? seat.student?.preferredDisplayName ?? "Occupied"
                      : strings.tr("Open", "रिक्त")}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}
