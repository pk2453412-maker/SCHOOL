import React from "react";
import type { LucideIcon } from "lucide-react-native";
import { useAppTheme } from "../themes/ThemeProvider";

export const iconSizes = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 20,
  xl: 22,
} as const;

export const ICON_STROKE_WIDTH = 1.75;

export function AppIcon({
  icon: IconComponent,
  size = "md",
  color,
  strokeWidth = ICON_STROKE_WIDTH,
  active = false,
  disabled = false,
}: {
  icon: LucideIcon;
  size?: keyof typeof iconSizes | number;
  color?: string;
  strokeWidth?: number;
  active?: boolean;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  const resolvedSize = typeof size === "number" ? size : iconSizes[size];
  const resolvedColor =
    color ??
    (disabled
      ? colors.textMuted
      : active
        ? colors.accent
        : colors.textSecondary);

  return <IconComponent size={resolvedSize} color={resolvedColor} strokeWidth={strokeWidth} />;
}
