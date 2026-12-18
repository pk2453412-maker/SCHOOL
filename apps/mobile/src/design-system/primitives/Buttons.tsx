import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { useAppTheme } from "../themes/ThemeProvider";
import { triggerSubtleFeedback } from "../tokens/motion";
import { AppText } from "../typography/AppText";

export type AppButtonVariant = "primary" | "secondary" | "outline" | "danger" | "ghost";

export function BaseButton({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
  icon,
  trailingIcon,
  compact = false,
  accessibilityLabel,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  compact?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();

  const palette = {
    primary: { bg: colors.accent, fg: colors.accentForeground, border: colors.accent },
    secondary: { bg: colors.surfaceMuted, fg: colors.textPrimary, border: colors.border },
    outline: { bg: colors.surface, fg: colors.accent, border: colors.borderStrong },
    danger: { bg: colors.error, fg: colors.errorForeground, border: colors.error },
    ghost: { bg: "transparent", fg: colors.accent, border: "transparent" },
  }[variant];

  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={() => {
        if (isDisabled) return;
        triggerSubtleFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: compact ? touchTargets.compactControlHeight : touchTargets.controlHeight,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderRadius: radius.md,
          paddingHorizontal: compact ? spacing.md : spacing.lg,
          opacity: isDisabled ? 0.48 : pressed ? 0.84 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : (
        <View style={styles.contentRow}>
          {icon}
          <AppText variant="buttonLabel" color={palette.fg} numberOfLines={1}>
            {label}
          </AppText>
          {trailingIcon}
        </View>
      )}
    </Pressable>
  );
}

export function PrimaryButton(props: Omit<Parameters<typeof BaseButton>[0], "variant">) {
  return <BaseButton {...props} variant="primary" />;
}

export function SecondaryButton(props: Omit<Parameters<typeof BaseButton>[0], "variant">) {
  return <BaseButton {...props} variant="secondary" />;
}

export function TextButton({
  label,
  onPress,
  tone = "accent",
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  tone?: "accent" | "secondary" | "error";
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors, touchTargets, spacing } = useAppTheme();
  const fg =
    tone === "error"
      ? colors.error
      : tone === "secondary"
        ? colors.textSecondary
        : colors.accent;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        if (disabled) return;
        onPress();
      }}
      style={({ pressed }) => [
        styles.textButton,
        {
          minHeight: touchTargets.compactControlHeight,
          paddingHorizontal: spacing.sm,
          opacity: disabled ? 0.45 : pressed ? 0.72 : 1,
        },
      ]}
    >
      <AppText variant="bodyMedium" color={fg} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  badgeCount,
  disabled = false,
  variant = "ghost",
}: {
  icon: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  badgeCount?: number;
  disabled?: boolean;
  variant?: "ghost" | "surface" | "muted";
}) {
  const { colors, touchTargets, radius } = useAppTheme();
  const bg =
    variant === "surface"
      ? colors.surface
      : variant === "muted"
        ? colors.surfaceMuted
        : "transparent";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        if (disabled) return;
        triggerSubtleFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.iconButton,
        {
          minWidth: touchTargets.iconButtonSize,
          minHeight: touchTargets.iconButtonSize,
          borderRadius: radius.md,
          backgroundColor: pressed ? colors.surfaceMuted : bg,
          borderWidth: variant === "surface" ? 1 : 0,
          borderColor: colors.border,
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      {icon}
      {typeof badgeCount === "number" && badgeCount > 0 ? (
        <View
          style={[
            styles.badge,
            { backgroundColor: colors.error, borderColor: colors.surface },
          ]}
        >
          <AppText variant="micro" color="#FFFFFF" tabular style={{ fontSize: 10, lineHeight: 12 }}>
            {badgeCount > 99 ? "99+" : String(badgeCount)}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

export const AppButton = BaseButton;

const styles = StyleSheet.create({
  button: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  textButton: {
    alignItems: "center",
    justifyContent: "center",
  },
  iconButton: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: 4,
    right: 4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.5,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
  },
});
