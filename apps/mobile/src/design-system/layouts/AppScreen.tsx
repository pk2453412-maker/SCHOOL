import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { useAppTheme } from "../themes/ThemeProvider";

export function AppScreen({
  children,
  scrollable = true,
  refreshing = false,
  onRefresh,
  header,
  footer,
  banner,
  fab,
  maxWidth,
  edges = ["top", "left", "right"],
  contentStyle,
}: {
  children: React.ReactNode;
  scrollable?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  banner?: React.ReactNode;
  fab?: React.ReactNode;
  maxWidth?: number;
  edges?: readonly Edge[];
  contentStyle?: ViewStyle;
}) {
  const { colors, spacing, layout } = useAppTheme();
  const resolvedMaxWidth = maxWidth ?? layout.tabletMaxContentWidth;

  const innerFrameStyle: ViewStyle = {
    width: "100%",
    maxWidth: resolvedMaxWidth,
    alignSelf: "center",
  };

  return (
    <SafeAreaView edges={edges} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {header}
        {banner}
        {scrollable ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingHorizontal: spacing.lg,
                paddingTop: spacing.md,
                paddingBottom: fab ? spacing.xxxl + 56 : spacing.xxxl,
              },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={colors.accent}
                  colors={[colors.accent]}
                />
              ) : undefined
            }
          >
            <View style={[innerFrameStyle, { gap: spacing.lg }, contentStyle]}>{children}</View>
          </ScrollView>
        ) : (
          <View
            style={[
              styles.flex,
              {
                paddingHorizontal: spacing.lg,
                paddingTop: spacing.md,
                paddingBottom: spacing.lg,
              },
              innerFrameStyle,
              contentStyle,
            ]}
          >
            {children}
          </View>
        )}
        {fab ? <View style={styles.fabSlot}>{fab}</View> : null}
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  fabSlot: {
    position: "absolute",
    right: 16,
    bottom: 20,
    zIndex: 20,
  },
});
