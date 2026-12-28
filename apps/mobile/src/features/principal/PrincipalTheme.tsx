import { useMemo } from "react";
import { Platform, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ICON_STROKE_WIDTH, useAppTheme, validateThemeAccentHex, type AppThemeValue } from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

export interface PrincipalPalette {
  scheme: "light" | "dark";
  background: string;
  surface: string;
  surfaceMuted: string;
  surfaceElevated: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  primaryBorder: string;
  primaryForeground: string;
  schoolBrandAccent: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  divider: string;
  success: string;
  successSoft: string;
  successBorder: string;
  warning: string;
  warningText: string;
  warningSoft: string;
  warningBorder: string;
  error: string;
  errorSoft: string;
  errorBorder: string;
  shadowColor: string;
}

const light: PrincipalPalette = {
  scheme: "light",
  background: "#F8FAFC",
  surface: "#FFFFFF",
  surfaceMuted: "#F1F5F9",
  surfaceElevated: "#FFFFFF",
  primary: "#2563EB",
  primaryPressed: "#1D4ED8",
  primarySoft: "#EFF6FF",
  primaryBorder: "#BFDBFE",
  primaryForeground: "#FFFFFF",
  schoolBrandAccent: "#2563EB",
  textPrimary: "#0F172A",
  textSecondary: "#475569",
  textMuted: "#64748B",
  border: "#E2E8F0",
  divider: "#E2E8F0",
  success: "#15803D",
  successSoft: "#F0FDF4",
  successBorder: "#BBF7D0",
  warning: "#D97706",
  warningText: "#B45309",
  warningSoft: "#FFFBEB",
  warningBorder: "#FDE68A",
  error: "#DC2626",
  errorSoft: "#FEF2F2",
  errorBorder: "#FECACA",
  shadowColor: "#0F172A",
};

const dark: PrincipalPalette = {
  scheme: "dark",
  background: "#0F172A",
  surface: "#1E293B",
  surfaceMuted: "#334155",
  surfaceElevated: "#1E293B",
  primary: "#3B82F6",
  primaryPressed: "#2563EB",
  primarySoft: "#172554",
  primaryBorder: "#1D4ED8",
  primaryForeground: "#FFFFFF",
  schoolBrandAccent: "#60A5FA",
  textPrimary: "#F8FAFC",
  textSecondary: "#CBD5E1",
  textMuted: "#94A3B8",
  border: "#334155",
  divider: "#334155",
  success: "#4ADE80",
  successSoft: "#052E16",
  successBorder: "#166534",
  warning: "#FBBF24",
  warningText: "#FCD34D",
  warningSoft: "#451A03",
  warningBorder: "#92400E",
  error: "#F87171",
  errorSoft: "#450A0A",
  errorBorder: "#991B1B",
  shadowColor: "#000000",
};

export const PRINCIPAL_LIGHT_PALETTE: PrincipalPalette = Platform.OS === "android" ? {
  ...light,
  background: "#F6F7F2",
  surfaceMuted: "#EEF4ED",
  primary: "#12634F",
  primaryPressed: "#063E35",
  primarySoft: "#E5F0EA",
  primaryBorder: "#BCD9CA",
  schoolBrandAccent: "#12634F",
  textPrimary: "#152D26",
  textSecondary: "#486057",
  textMuted: "#586D64",
  border: "#DFE6DD",
  divider: "#DFE6DD",
  shadowColor: "#063E35",
} : light;

export const PRINCIPAL_DARK_PALETTE: PrincipalPalette = Platform.OS === "android" ? {
  ...dark,
  background: "#0E1815",
  surface: "#182723",
  surfaceMuted: "#20362F",
  surfaceElevated: "#20362F",
  primary: "#91DEC0",
  primaryPressed: "#6EC5A4",
  primarySoft: "#213E34",
  primaryBorder: "#396754",
  primaryForeground: "#063E35",
  schoolBrandAccent: "#91DEC0",
  textPrimary: "#EEF6ED",
  textSecondary: "#C4DAD0",
  textMuted: "#AFC4BB",
  border: "#30433C",
  divider: "#30433C",
} : dark;

export const PRINCIPAL_RADIUS = {
  xs: 8,
  sm: 10,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export function usePrincipalScreenTheme(): AppThemeValue {
  const app = useAppTheme();
  return useMemo(() => {
    if (Platform.OS !== "android") return app;
    const palette = app.scheme === "dark" ? PRINCIPAL_DARK_PALETTE : PRINCIPAL_LIGHT_PALETTE;
    return {
      ...app,
      colors: {
        ...app.colors,
        ...palette,
        text: palette.textPrimary,
        card: palette.surface,
        accent: palette.primary,
        accentBorder: palette.primaryBorder,
        accentForeground: palette.primaryForeground,
        accentSoft: palette.primarySoft,
        borderStrong: palette.primaryBorder,
        danger: palette.error,
        dangerSoft: palette.errorSoft,
      },
    };
  }, [app]);
}

export const PRINCIPAL_SHADOW = {
  card: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  elevated: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 2,
  },
} as const;

export function usePrincipalTheme() {
  const baseTheme = useAppTheme();
  const school = useAuthStore((s) => s.bootstrap?.school);

  return useMemo(() => {
    const paletteBase =
      baseTheme.scheme === "dark" ? PRINCIPAL_DARK_PALETTE : PRINCIPAL_LIGHT_PALETTE;
    const rawBrand =
      baseTheme.scheme === "dark"
        ? school?.darkAccentColorHex
        : school?.accentColorHex;
    const validBrand = validateThemeAccentHex(rawBrand);

    const colors: PrincipalPalette = {
      ...paletteBase,
      schoolBrandAccent: validBrand ?? paletteBase.primary,
    };

    return {
      scheme: baseTheme.scheme,
      colors,
      spacing: baseTheme.spacing,
      radius: PRINCIPAL_RADIUS,
      touchTargets: {
        ...baseTheme.touchTargets,
        minTouch: 44,
        comfortableTouch: 48,
      },
      typography: baseTheme.typography,
      layout: baseTheme.layout,
      shadow: PRINCIPAL_SHADOW,
      school,
    };
  }, [baseTheme, school]);
}

export function usePrincipalTabScreenOptions() {
  const { colors } = usePrincipalTheme();
  const { touchTargets } = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(8, insets.bottom);

  return {
    headerShown: false,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.textMuted,
    tabBarStyle: {
      backgroundColor: colors.surface,
      borderTopColor: colors.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      height: (Platform.OS === "android" ? 56 : Math.max(60, touchTargets.tabBarHeight - 6)) + bottomInset,
      paddingTop: 6,
      paddingBottom: bottomInset,
      elevation: 6,
      shadowColor: colors.shadowColor,
      shadowOffset: { width: 0, height: -2 },
      shadowOpacity: 0.04,
      shadowRadius: 8,
    },
    tabBarItemStyle: {
      minHeight: 44,
      justifyContent: "center" as const,
      paddingVertical: 2,
    },
    tabBarLabelStyle: {
      fontSize: 11,
      lineHeight: 14,
      fontWeight: "600" as const,
    },
    sceneStyle: {
      backgroundColor: colors.background,
    },
  };
}

export const PRINCIPAL_TAB_ICON_STROKE = ICON_STROKE_WIDTH;
