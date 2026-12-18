import React from "react";
import { Text, type TextProps, type TextStyle } from "react-native";
import { useAppTheme } from "../themes/ThemeProvider";
import { TABULAR_NUMS_STYLE, type TypographyVariant } from "../tokens/typography";

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: string;
  tone?: "primary" | "secondary" | "muted" | "accent" | "success" | "warning" | "error";
  tabular?: boolean;
  align?: TextStyle["textAlign"];
}

export function AppText({
  variant = "body",
  color,
  tone = "primary",
  tabular = false,
  align,
  style,
  children,
  ...rest
}: AppTextProps) {
  const { colors, typography } = useAppTheme();

  const resolvedColor =
    color ??
    {
      primary: colors.textPrimary,
      secondary: colors.textSecondary,
      muted: colors.textMuted,
      accent: colors.accent,
      success: colors.success,
      warning: colors.warningText,
      error: colors.error,
    }[tone];

  return (
    <Text
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[
        typography[variant],
        { color: resolvedColor },
        tabular ? TABULAR_NUMS_STYLE : null,
        align ? { textAlign: align } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function ScreenTitle(props: Omit<AppTextProps, "variant">) {
  return <AppText variant="screenTitle" accessibilityRole="header" {...props} />;
}

export function SectionTitle(props: Omit<AppTextProps, "variant">) {
  return <AppText variant="sectionTitle" accessibilityRole="header" {...props} />;
}

export function RowTitle(props: Omit<AppTextProps, "variant">) {
  return <AppText variant="rowTitle" {...props} />;
}

export function BodyText(props: Omit<AppTextProps, "variant">) {
  return <AppText variant="body" {...props} />;
}

export function MetaText(props: Omit<AppTextProps, "variant">) {
  return <AppText variant="meta" tone="secondary" {...props} />;
}

export function MetricValue(props: Omit<AppTextProps, "variant">) {
  return <AppText variant="metricHero" tabular {...props} />;
}
