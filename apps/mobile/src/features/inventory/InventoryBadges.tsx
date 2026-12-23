import React from "react";
import { Pressable, View } from "react-native";
import {
  AlertTriangle,
  Ban,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  XCircle,
} from "lucide-react-native";
import { mapStockStatusBadge } from "@arclivo/operations/inventory";
import { AppText, ICON_STROKE_WIDTH, useAppTheme } from "@/design-system";
import { useInventoryStrings } from "./inventory-locale";

export function StockStatusBadge({
  status,
  compact = false,
}: {
  status: string;
  compact?: boolean;
}) {
  const { colors } = useAppTheme();
  const strings = useInventoryStrings();
  const { tone, label } = mapStockStatusBadge(status, strings.language);

  const palette =
    tone === "success"
      ? { bg: colors.successSoft, fg: colors.success, border: colors.success }
      : tone === "info"
        ? { bg: colors.infoSoft, fg: colors.info, border: colors.info }
        : tone === "warning"
          ? { bg: colors.warningSoft, fg: colors.warningText, border: colors.warning }
          : tone === "error"
            ? { bg: colors.errorSoft, fg: colors.error, border: colors.error }
            : tone === "purple"
              ? { bg: "#F3E8FF", fg: "#6B21A8", border: "#9333EA" }
              : { bg: colors.surfaceMuted, fg: colors.textSecondary, border: colors.borderStrong };

  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "info"
        ? BookmarkCheck
        : tone === "warning"
          ? AlertTriangle
          : tone === "error"
            ? XCircle
            : tone === "purple"
              ? Clock
              : Ban;

  return (
    <View
      accessibilityLabel={`Stock status: ${label}`}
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

export function QuantityStepper({
  value,
  onChange,
  step = 1,
  min = 0,
}: {
  value: string;
  onChange: (next: string) => void;
  step?: number;
  min?: number;
}) {
  const { colors } = useAppTheme();
  const num = Number(value) || 0;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        onPress={() => onChange(String(Math.max(min, Number((num - step).toFixed(3)))))}
        style={{
          minWidth: 44,
          minHeight: 44,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: colors.borderStrong,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.surfaceMuted,
        }}
      >
        <Minus size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
      </Pressable>
      <AppText variant="rowTitle" style={{ minWidth: 44, textAlign: "center" }}>
        {value || "0"}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        onPress={() => onChange(String(Number((num + step).toFixed(3))))}
        style={{
          minWidth: 44,
          minHeight: 44,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: colors.borderStrong,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.surfaceMuted,
        }}
      >
        <Plus size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
      </Pressable>
    </View>
  );
}
