import React from "react";
import { StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppTheme } from "../themes/ThemeProvider";
import { ICON_STROKE_WIDTH } from "../icons/AppIcon";

export function useMobileTabScreenOptions() {
  const { colors, touchTargets } = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(8, insets.bottom);

  return {
    headerShown: false,
    tabBarActiveTintColor: colors.accent,
    tabBarInactiveTintColor: colors.textSecondary,
    tabBarStyle: {
      backgroundColor: colors.surface,
      borderTopColor: colors.divider,
      borderTopWidth: StyleSheet.hairlineWidth,
      height: touchTargets.tabBarHeight - 8 + bottomInset,
      paddingTop: 6,
      paddingBottom: bottomInset,
    },
    tabBarItemStyle: {
      minHeight: touchTargets.compactControlHeight,
      justifyContent: "center" as const,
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

export const TAB_ICON_STROKE = ICON_STROKE_WIDTH;
