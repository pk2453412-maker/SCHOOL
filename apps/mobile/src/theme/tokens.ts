import {
  DARK_BASELINE_PALETTE,
  LIGHT_BASELINE_PALETTE,
  spacingScale,
  typographyScale,
} from "@/design-system";

export const mobileTheme = {
  light: {
    background: LIGHT_BASELINE_PALETTE.background,
    card: LIGHT_BASELINE_PALETTE.surface,
    text: LIGHT_BASELINE_PALETTE.textPrimary,
    secondaryText: LIGHT_BASELINE_PALETTE.textSecondary,
    border: LIGHT_BASELINE_PALETTE.border,
    accent: LIGHT_BASELINE_PALETTE.accent,
    danger: LIGHT_BASELINE_PALETTE.error,
  },
  dark: {
    background: DARK_BASELINE_PALETTE.background,
    card: DARK_BASELINE_PALETTE.surface,
    text: DARK_BASELINE_PALETTE.textPrimary,
    secondaryText: DARK_BASELINE_PALETTE.textSecondary,
    border: DARK_BASELINE_PALETTE.border,
    accent: DARK_BASELINE_PALETTE.accent,
    danger: DARK_BASELINE_PALETTE.error,
  },
} as const;

export const spacingTokens = spacingScale;
export const typographyTokens = typographyScale;
