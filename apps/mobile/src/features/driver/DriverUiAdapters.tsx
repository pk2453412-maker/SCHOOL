import React from "react";
import type { TextStyle, ViewStyle } from "react-native";
import {
  AppButton,
  AppText as DesignAppText,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
  type AppButtonVariant,
  type StatusTone,
  type TypographyVariant,
} from "@/design-system";

type SemanticTextVariant =
  | TypographyVariant
  | "headlineMedium"
  | "titleMedium"
  | "titleSmall"
  | "bodySmall"
  | "labelSmall"
  | "labelMedium";

const TEXT_VARIANT_MAP: Record<SemanticTextVariant, TypographyVariant> = {
  metricHero: "metricHero",
  screenTitle: "screenTitle",
  sectionTitle: "sectionTitle",
  rowTitle: "rowTitle",
  body: "body",
  bodyMedium: "bodyMedium",
  buttonLabel: "buttonLabel",
  meta: "meta",
  micro: "micro",
  headlineMedium: "metricHero",
  titleMedium: "sectionTitle",
  titleSmall: "rowTitle",
  bodySmall: "meta",
  labelSmall: "micro",
  labelMedium: "bodyMedium",
};

export function AppText({
  variant = "body",
  weight,
  color,
  style,
  children,
  ...rest
}: {
  variant?: SemanticTextVariant;
  weight?: "400" | "500" | "600" | "700";
  color?: string;
  style?: TextStyle;
  numberOfLines?: number;
  children: React.ReactNode;
}) {
  const mappedVariant = TEXT_VARIANT_MAP[variant] ?? "body";
  return (
    <DesignAppText
      variant={mappedVariant}
      color={color}
      style={weight ? [{ fontWeight: weight }, style] : style}
      {...rest}
    >
      {children}
    </DesignAppText>
  );
}

export function Card({
  variant = "outlined",
  padded = true,
  children,
  style,
}: {
  variant?: "elevated" | "outlined" | "subtle";
  padded?: boolean;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const { colors } = useAppTheme();
  return (
    <SurfaceGroup
      style={{
        ...(variant === "subtle" ? { backgroundColor: colors.surfaceMuted } : {}),
        ...(!padded ? { padding: 0 } : {}),
        ...(style ?? {}),
      }}
    >
      {children}
    </SurfaceGroup>
  );
}

export function Badge({ label, tone = "neutral" }: { label: string; tone?: StatusTone }) {
  return <StatusIndicator label={label} tone={tone} showIcon={false} />;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  disabled = false,
  loading = false,
}: {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <AppButton
      label={label}
      onPress={onPress}
      variant={variant}
      compact={size === "sm"}
      disabled={disabled}
      loading={loading}
    />
  );
}
