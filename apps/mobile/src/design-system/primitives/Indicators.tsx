import React from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";
import { AlertCircle, CheckCircle2, Clock, MinusCircle } from "lucide-react-native";
import { useAppTheme } from "../themes/ThemeProvider";
import { ICON_STROKE_WIDTH } from "../icons/AppIcon";
import { triggerSubtleFeedback } from "../tokens/motion";
import { AppText } from "../typography/AppText";

export function Avatar({
  name,
  uri,
  size = 40,
}: {
  name: string;
  uri?: string | null;
  size?: number;
}) {
  const { colors } = useAppTheme();
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  if (uri) {
    return (
      <Image
        source={{ uri }}
        accessibilityLabel={name}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.surfaceMuted,
        }}
      />
    );
  }

  return (
    <View
      accessibilityLabel={name}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.accentSoft,
        borderWidth: 1,
        borderColor: colors.accentBorder,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <AppText
        variant="micro"
        color={colors.accent}
        style={{ fontSize: Math.max(11, Math.round(size * 0.34)), fontWeight: "600" }}
      >
        {initials || "SC"}
      </AppText>
    </View>
  );
}

export type StatusTone = "success" | "warning" | "error" | "info" | "neutral" | "accent";

export function StatusIndicator({
  label,
  tone = "neutral",
  showIcon = true,
}: {
  label: string;
  tone?: StatusTone;
  showIcon?: boolean;
}) {
  const { colors, radius } = useAppTheme();

  const cfg = {
    success: { bg: colors.successSoft, fg: colors.success, Icon: CheckCircle2 },
    warning: { bg: colors.warningSoft, fg: colors.warningText, Icon: Clock },
    error: { bg: colors.errorSoft, fg: colors.error, Icon: AlertCircle },
    info: { bg: colors.infoSoft, fg: colors.info, Icon: AlertCircle },
    accent: { bg: colors.accentSoft, fg: colors.accent, Icon: CheckCircle2 },
    neutral: { bg: colors.surfaceMuted, fg: colors.textSecondary, Icon: MinusCircle },
  }[tone];

  const IconComp = cfg.Icon;

  return (
    <View
      accessibilityLabel={label}
      style={[
        styles.statusPill,
        { backgroundColor: cfg.bg, borderRadius: radius.pill },
      ]}
    >
      {showIcon ? <IconComp size={12} color={cfg.fg} strokeWidth={2} /> : null}
      <AppText variant="micro" color={cfg.fg} numberOfLines={1} style={{ fontSize: 11, lineHeight: 14 }}>
        {label}
      </AppText>
    </View>
  );
}

export function FilterChip({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        triggerSubtleFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.chip,
        {
          minHeight: touchTargets.compactControlHeight,
          borderRadius: radius.pill,
          borderColor: selected ? colors.accent : colors.border,
          backgroundColor: selected ? colors.accentSoft : colors.surface,
          paddingHorizontal: spacing.md + 2,
          opacity: pressed ? 0.84 : 1,
        },
      ]}
    >
      {icon}
      <AppText
        variant="micro"
        color={selected ? colors.accent : colors.textPrimary}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.segmentedWrap,
        {
          backgroundColor: colors.surfaceMuted,
          borderRadius: radius.md,
          borderColor: colors.border,
          padding: 3,
        },
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) {
                triggerSubtleFeedback();
                onChange(opt.value);
              }
            }}
            style={[
              styles.segmentTab,
              {
                minHeight: touchTargets.compactControlHeight,
                borderRadius: radius.sm,
                backgroundColor: active ? colors.surface : "transparent",
                paddingHorizontal: spacing.sm,
              },
            ]}
          >
            <AppText
              variant="bodyMedium"
              color={active ? colors.textPrimary : colors.textSecondary}
              numberOfLines={1}
              style={{ fontWeight: active ? "600" : "500" }}
            >
              {opt.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ProgressIndicator({
  value,
  label,
}: {
  value?: number;
  label?: string;
}) {
  const { colors, radius, spacing } = useAppTheme();
  if (typeof value !== "number") {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <ActivityIndicator size="small" color={colors.accent} />
        {label ? <AppText variant="meta" tone="secondary">{label}</AppText> : null}
      </View>
    );
  }
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <AppText variant="micro" tone="secondary">{label}</AppText>
          <AppText variant="micro" tabular>{Math.round(pct)}%</AppText>
        </View>
      ) : null}
      <View style={[styles.track, { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill }]}>
        <View
          style={[
            styles.fill,
            { backgroundColor: colors.accent, borderRadius: radius.pill, width: `${pct}%` },
          ]}
        />
      </View>
    </View>
  );
}

export function FloatingActionButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        triggerSubtleFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.fab,
        {
          minHeight: touchTargets.androidMinDp + 4,
          backgroundColor: colors.accent,
          borderRadius: radius.pill,
          paddingHorizontal: spacing.lg,
          opacity: pressed ? 0.88 : 1,
        },
      ]}
    >
      {icon}
      <AppText variant="buttonLabel" color={colors.accentForeground} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

export { ICON_STROKE_WIDTH };

const styles = StyleSheet.create({
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
  },
  segmentedWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },
  segmentTab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  track: {
    height: 6,
    width: "100%",
    overflow: "hidden",
  },
  fill: {
    height: 6,
  },
  fab: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
});
