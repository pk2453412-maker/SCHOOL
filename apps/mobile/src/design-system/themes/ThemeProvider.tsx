import React, { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";
import {
  DARK_BASELINE_PALETTE,
  LIGHT_BASELINE_PALETTE,
  resolveAccessibleBrandAccent,
  validateHexColor,
  type SemanticPalette,
} from "../tokens/palette";
import { layoutConstraints, radiusScale, spacingScale, touchTargetScale } from "../tokens/spacing";
import { typographyScale } from "../tokens/typography";

export interface AppThemeColors extends SemanticPalette {
  // Aliases preserved so shared modules keep uniform semantic access without a second theme system
  card: string;
  text: string;
  danger: string;
  dangerForeground: string;
  dangerSoft: string;
}

export interface AppThemeValue {
  scheme: "light" | "dark";
  colors: AppThemeColors;
  spacing: typeof spacingScale;
  radius: typeof radiusScale;
  touchTargets: typeof touchTargetScale;
  typography: typeof typographyScale;
  layout: typeof layoutConstraints;
}

function toThemeColors(
  base: SemanticPalette,
  accentOverride?: {
    accent: string;
    accentForeground: string;
    accentSoft: string;
    accentBorder: string;
  },
): AppThemeColors {
  const merged: SemanticPalette = accentOverride ? { ...base, ...accentOverride } : base;
  return {
    ...merged,
    card: merged.surface,
    text: merged.textPrimary,
    danger: merged.error,
    dangerForeground: merged.errorForeground,
    dangerSoft: merged.errorSoft,
  };
}

const DEFAULT_THEME: AppThemeValue = {
  scheme: "light",
  colors: toThemeColors(LIGHT_BASELINE_PALETTE),
  spacing: spacingScale,
  radius: radiusScale,
  touchTargets: touchTargetScale,
  typography: typographyScale,
  layout: layoutConstraints,
};

const ThemeContext = createContext<AppThemeValue>(DEFAULT_THEME);

// A workspace can override its descendants' colors without changing the app theme.
export const ThemeScope = ThemeContext.Provider;

export const validateThemeAccentHex = validateHexColor;

export function AppThemeProvider({
  children,
  preference = "system",
  schoolAccentHex,
  schoolDarkAccentHex,
}: {
  children: React.ReactNode;
  preference?: "system" | "light" | "dark";
  schoolAccentHex?: string | null;
  schoolDarkAccentHex?: string | null;
}) {
  const systemScheme = useColorScheme();
  const effectiveScheme: "light" | "dark" =
    preference === "system" ? (systemScheme === "dark" ? "dark" : "light") : preference;

  const value = useMemo<AppThemeValue>(() => {
    const base = effectiveScheme === "dark" ? DARK_BASELINE_PALETTE : LIGHT_BASELINE_PALETTE;
    const rawBrandAccent = effectiveScheme === "dark" ? schoolDarkAccentHex : schoolAccentHex;
    const accessibleBrand = resolveAccessibleBrandAccent(rawBrandAccent, effectiveScheme);

    return {
      scheme: effectiveScheme,
      colors: toThemeColors(base, accessibleBrand),
      spacing: spacingScale,
      radius: radiusScale,
      touchTargets: touchTargetScale,
      typography: typographyScale,
      layout: layoutConstraints,
    };
  }, [effectiveScheme, schoolAccentHex, schoolDarkAccentHex]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): AppThemeValue {
  return useContext(ThemeContext);
}
