import React, { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";

export interface AppThemeColors {
  background: string;
  card: string;
  surfaceMuted: string;
  text: string;
  textSecondary: string;
  border: string;
  accent: string;
  accentForeground: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
}

export interface AppThemeValue {
  scheme: "light" | "dark";
  colors: AppThemeColors;
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
  };
  radius: {
    sm: number;
    md: number;
    lg: number;
    pill: number;
  };
}

const LIGHT_COLORS: AppThemeColors = {
  background: "#F8FAFC",
  card: "#FFFFFF",
  surfaceMuted: "#F1F5F9",
  text: "#101828",
  textSecondary: "#64748B",
  border: "#E4E7EC",
  accent: "#4F46E5",
  accentForeground: "#FFFFFF",
  accentSoft: "#EEF2FF",
  success: "#15803D",
  successSoft: "#DCFCE7",
  warning: "#B45309",
  warningSoft: "#FEF3C7",
  danger: "#B91C1C",
  dangerSoft: "#FEE2E2",
  info: "#0369A1",
  infoSoft: "#E0F2FE",
};

const DARK_COLORS: AppThemeColors = {
  background: "#09090B",
  card: "#18181B",
  surfaceMuted: "#27272A",
  text: "#FAFAFA",
  textSecondary: "#A1A1AA",
  border: "#27272A",
  accent: "#818CF8",
  accentForeground: "#09090B",
  accentSoft: "#1E1B4B",
  success: "#4ADE80",
  successSoft: "#052E16",
  warning: "#FBBF24",
  warningSoft: "#451A03",
  danger: "#F87171",
  dangerSoft: "#450A0A",
  info: "#38BDF8",
  infoSoft: "#082F49",
};

const DEFAULT_THEME: AppThemeValue = {
  scheme: "light",
  colors: LIGHT_COLORS,
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 },
  radius: { sm: 8, md: 12, lg: 16, pill: 999 },
};

const ThemeContext = createContext<AppThemeValue>(DEFAULT_THEME);

export function validateThemeAccentHex(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(trimmed) ? trimmed : null;
}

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
    const base = effectiveScheme === "dark" ? DARK_COLORS : LIGHT_COLORS;
    const customAccent =
      effectiveScheme === "dark"
        ? validateThemeAccentHex(schoolDarkAccentHex)
        : validateThemeAccentHex(schoolAccentHex);

    return {
      scheme: effectiveScheme,
      colors: customAccent ? { ...base, accent: customAccent } : base,
      spacing: DEFAULT_THEME.spacing,
      radius: DEFAULT_THEME.radius,
    };
  }, [effectiveScheme, schoolAccentHex, schoolDarkAccentHex]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): AppThemeValue {
  return useContext(ThemeContext);
}
