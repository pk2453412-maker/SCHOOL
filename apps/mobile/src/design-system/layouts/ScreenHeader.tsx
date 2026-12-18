import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ArrowLeft, Search, X } from "lucide-react-native";
import { useRouter } from "expo-router";
import { useAppTheme } from "../themes/ThemeProvider";
import { ICON_STROKE_WIDTH } from "../icons/AppIcon";
import { AppText } from "../typography/AppText";

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  pattern?: "dashboard" | "standard" | "detail" | "modal" | "profile";
  showBack?: boolean;
  onBack?: () => void;
  leftSlot?: React.ReactNode;
  rightAction?: React.ReactNode;
  bordered?: boolean;
}

export function ScreenHeader({
  title,
  subtitle,
  pattern = "standard",
  showBack = false,
  onBack,
  leftSlot,
  rightAction,
  bordered = true,
}: ScreenHeaderProps) {
  const { colors, spacing, touchTargets } = useAppTheme();
  const router = useRouter();
  const isClose = pattern === "modal";

  return (
    <View
      style={[
        styles.header,
        {
          backgroundColor: colors.surface,
          borderWidth: 0,
          borderBottomColor: colors.divider,
          borderBottomWidth: bordered ? StyleSheet.hairlineWidth : 0,
          paddingHorizontal: spacing.lg,
          paddingVertical: pattern === "dashboard" ? spacing.md : spacing.sm + 2,
          minHeight: 56,
        },
      ]}
    >
      <View style={styles.left}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isClose ? "Close" : "Go back"}
            onPress={() => (onBack ? onBack() : router.back())}
            hitSlop={4}
            style={({ pressed }) => [
              styles.backTarget,
              {
                minWidth: touchTargets.compactControlHeight,
                minHeight: touchTargets.compactControlHeight,
                borderRadius: 10,
                backgroundColor: pressed ? colors.surfaceMuted : "transparent",
              },
            ]}
          >
            {isClose ? (
              <X size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
            ) : (
              <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
            )}
          </Pressable>
        ) : null}
        {leftSlot}
        <View style={styles.titleBlock}>
          <AppText
            variant={pattern === "dashboard" ? "sectionTitle" : "sectionTitle"}
            numberOfLines={1}
            accessibilityRole="header"
          >
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="micro" tone="secondary" numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      </View>
      {rightAction ? <View style={styles.right}>{rightAction}</View> : null}
    </View>
  );
}

export function DashboardHeader({
  title,
  contextLabel,
  leading,
  rightAction,
}: {
  title: string;
  contextLabel?: string;
  leading?: React.ReactNode;
  rightAction?: React.ReactNode;
}) {
  return (
    <ScreenHeader
      pattern="dashboard"
      title={title}
      subtitle={contextLabel}
      leftSlot={leading}
      rightAction={rightAction}
    />
  );
}

export const AppHeader = ScreenHeader;

export function DetailHeader({
  title,
  subtitle,
  onBack,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}) {
  return (
    <ScreenHeader
      pattern="detail"
      title={title}
      subtitle={subtitle}
      showBack
      onBack={onBack}
      rightAction={rightAction}
    />
  );
}

export function ModalHeader({
  title,
  subtitle,
  onClose,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  onClose?: () => void;
  rightAction?: React.ReactNode;
}) {
  return (
    <ScreenHeader
      pattern="modal"
      title={title}
      subtitle={subtitle}
      showBack={Boolean(onClose)}
      onBack={onClose}
      rightAction={rightAction}
    />
  );
}

export function SearchHeader({
  title,
  onSearchPress,
  rightAction,
}: {
  title: string;
  onSearchPress: () => void;
  rightAction?: React.ReactNode;
}) {
  const { colors, touchTargets } = useAppTheme();
  return (
    <ScreenHeader
      pattern="standard"
      title={title}
      rightAction={
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Search"
            onPress={onSearchPress}
            style={{
              minWidth: touchTargets.compactControlHeight,
              minHeight: touchTargets.compactControlHeight,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 10,
            }}
          >
            <Search size={19} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
          </Pressable>
          {rightAction}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  left: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
  },
  backTarget: {
    alignItems: "center",
    justifyContent: "center",
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
});
