import React from "react";
import { Pressable, View } from "react-native";
import {
  AlertCircle,
  Ban,
  BedDouble,
  CalendarClock,
  CheckCircle2,
  Clock,
  LogOut,
  MinusCircle,
  UserCheck,
  Wrench,
} from "lucide-react-native";
import type { HostelStudentPresenceState, HostelWorkspaceData } from "@arclivo/operations/hostel";
import { AppText, ICON_STROKE_WIDTH, useAppTheme } from "@/design-system";
import { useHostelStrings } from "./hostel-locale";

type SemanticPillColors = {
  bg: string;
  fg: string;
  border: string;
};

function useStatusPalette(
  code: "GREEN" | "BLUE" | "ORANGE" | "RED" | "GREY",
): SemanticPillColors {
  const { colors } = useAppTheme();
  switch (code) {
    case "GREEN":
      return { bg: colors.successSoft, fg: colors.success, border: colors.success };
    case "BLUE":
      return { bg: colors.infoSoft, fg: colors.info, border: colors.info };
    case "ORANGE":
      return { bg: colors.warningSoft, fg: colors.warningText, border: colors.warning };
    case "RED":
      return { bg: colors.errorSoft, fg: colors.error, border: colors.error };
    case "GREY":
    default:
      return { bg: colors.surfaceMuted, fg: colors.textSecondary, border: colors.borderStrong };
  }
}

export function BedStatusBadge({
  status,
  compact = false,
}: {
  status: string;
  compact?: boolean;
}) {
  const strings = useHostelStrings();
  const normalized = status.toUpperCase();
  const paletteKey =
    normalized === "AVAILABLE"
      ? "GREEN"
      : normalized === "OCCUPIED"
        ? "BLUE"
        : normalized === "RESERVED"
          ? "ORANGE"
          : normalized === "MAINTENANCE" ||
              normalized === "UNDER_MAINTENANCE" ||
              normalized === "BLOCKED"
            ? "RED"
            : "GREY";
  const palette = useStatusPalette(paletteKey);
  const label =
    strings.bedStatus[normalized as keyof typeof strings.bedStatus] ??
    normalized.replace(/_/g, " ");
  const Icon =
    normalized === "AVAILABLE"
      ? CheckCircle2
      : normalized === "OCCUPIED"
        ? UserCheck
        : normalized === "RESERVED"
          ? Clock
          : normalized === "MAINTENANCE" || normalized === "UNDER_MAINTENANCE"
            ? Wrench
            : normalized === "BLOCKED"
              ? Ban
              : MinusCircle;

  return (
    <View
      accessibilityLabel={`Bed status: ${label}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: compact ? 6 : 8,
        paddingVertical: compact ? 2 : 4,
        borderRadius: 999,
        backgroundColor: palette.bg,
        borderWidth: 1,
        borderColor: palette.border,
      }}
    >
      <Icon size={12} color={palette.fg} strokeWidth={ICON_STROKE_WIDTH} />
      <AppText
        variant="micro"
        color={palette.fg}
        numberOfLines={1}
        style={{ fontSize: 11, fontWeight: "600" }}
      >
        {label}
      </AppText>
    </View>
  );
}

export function StudentPresenceBadge({
  presence,
}: {
  presence: HostelStudentPresenceState;
}) {
  const strings = useHostelStrings();
  const colorMap: Record<HostelStudentPresenceState, "GREEN" | "BLUE" | "ORANGE" | "RED" | "GREY"> = {
    PRESENT: "GREEN",
    ON_LEAVE: "BLUE",
    OUTPASS_ACTIVE: "ORANGE",
    EXCEPTION: "RED",
    PENDING: "GREY",
  };
  const palette = useStatusPalette(colorMap[presence]);
  const label =
    strings.presenceStatus[presence] ?? presence.replace(/_/g, " ");
  const Icon =
    presence === "PRESENT"
      ? CheckCircle2
      : presence === "ON_LEAVE"
        ? CalendarClock
        : presence === "OUTPASS_ACTIVE"
          ? LogOut
          : presence === "EXCEPTION"
            ? AlertCircle
            : Clock;

  return (
    <View
      accessibilityLabel={label}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: palette.bg,
        borderWidth: 1,
        borderColor: palette.border,
      }}
    >
      <Icon size={12} color={palette.fg} strokeWidth={ICON_STROKE_WIDTH} />
      <AppText
        variant="micro"
        color={palette.fg}
        numberOfLines={1}
        style={{ fontSize: 11, fontWeight: "600" }}
      >
        {label}
      </AppText>
    </View>
  );
}

export interface BedGridItem {
  bed: HostelWorkspaceData["beds"][number];
  residentName?: string | null;
  allocationDate?: string | null;
  expectedCheckout?: string | null;
}

export function HostelVisualBedGrid({
  items,
  onSelectBed,
}: {
  items: BedGridItem[];
  onSelectBed: (item: BedGridItem) => void;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const strings = useHostelStrings();

  if (items.length === 0) {
    return (
      <View
        style={{
          padding: spacing.lg,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surfaceMuted,
          alignItems: "center",
        }}
      >
        <AppText variant="meta" tone="secondary">
          {strings.tr("No beds configured in this room.", "इस कमरे में कोई बिस्तर दर्ज नहीं है।")}
        </AppText>
      </View>
    );
  }

  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      {items.map((item) => {
        const s = item.bed.status.toUpperCase();
        const borderTint =
          s === "AVAILABLE"
            ? colors.success
            : s === "OCCUPIED"
              ? colors.info
              : s === "RESERVED"
                ? colors.warning
                : s === "MAINTENANCE" ||
                    s === "UNDER_MAINTENANCE" ||
                    s === "BLOCKED"
                  ? colors.error
                  : colors.border;

        return (
          <Pressable
            key={item.bed.id}
            accessibilityRole="button"
            accessibilityLabel={`${strings.tr("Bed", "बिस्तर")} ${item.bed.code} ${s}`}
            onPress={() => onSelectBed(item)}
            style={({ pressed }) => ({
              minWidth: 144,
              flexGrow: 1,
              flexBasis: "46%",
              padding: spacing.md,
              borderRadius: radius.md,
              borderWidth: 1.5,
              borderColor: borderTint,
              backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
              gap: 6,
            })}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <BedDouble size={15} color={borderTint} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="bodyMedium" tabular>
                  {item.bed.code}
                </AppText>
              </View>
              <BedStatusBadge status={item.bed.status} compact />
            </View>
            {item.residentName ? (
              <AppText variant="meta" numberOfLines={1}>
                {item.residentName}
              </AppText>
            ) : (
              <AppText variant="micro" tone="secondary" numberOfLines={1}>
                {s === "AVAILABLE"
                  ? strings.tr("Tap to allocate", "आवंटन हेतु टैप करें")
                  : s === "RESERVED"
                    ? strings.tr("Reserved bed", "आरक्षित बिस्तर")
                    : s === "MAINTENANCE" || s === "UNDER_MAINTENANCE"
                      ? strings.tr("Needs repair", "मरम्मत आवश्यक")
                      : s === "OUT_OF_SERVICE" || s === "INACTIVE"
                        ? strings.tr("Out of service", "सेवा से बाहर")
                        : strings.tr("Tap for actions", "विकल्प देखें")}
              </AppText>
            )}
            {item.allocationDate ? (
              <AppText variant="micro" tone="secondary" tabular numberOfLines={1}>
                {strings.tr("Since", "प्रारंभ")}: {item.allocationDate.slice(0, 10)}
              </AppText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
