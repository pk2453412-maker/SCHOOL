export { AppScreen } from "@/design-system/layouts/AppScreen";
export { ScreenHeader as AppHeader } from "@/design-system/layouts/ScreenHeader";
export {
  AppButton,
  PrimaryButton,
  SecondaryButton,
  TextButton,
  IconButton,
} from "@/design-system/primitives/Buttons";
export {
  TextInputField as AppInput,
  PasswordInput,
  SearchInput,
  SelectInput,
  DatePickerField,
} from "@/design-system/primitives/Inputs";
export {
  BottomSheet as AppBottomSheet,
  ConfirmationDialog,
  ActionMenu,
  Toast,
} from "@/design-system/components/Overlays";
export {
  Avatar,
  StatusIndicator,
  FilterChip,
  SegmentedControl,
  ProgressIndicator,
  FloatingActionButton,
} from "@/design-system/primitives/Indicators";

import React from "react";
import { Modal, Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { X } from "lucide-react-native";
import { useAppTheme, AppText, ICON_STROKE_WIDTH } from "@/design-system";

export function AppCard({
  children,
  title,
  subtitle,
  right,
  style,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  style?: ViewStyle;
}) {
  const { colors, spacing, radius } = useAppTheme();
  return (
    <View
      style={[
        styles.surfaceCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.sm,
        },
        style,
      ]}
    >
      {title || subtitle || right ? (
        <View style={styles.cardHeader}>
          <View style={styles.flexShrink}>
            {title ? <AppText variant="rowTitle">{title}</AppText> : null}
            {subtitle ? (
              <AppText variant="micro" tone="secondary" style={{ marginTop: 2 }}>
                {subtitle}
              </AppText>
            ) : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function AppModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.modalBackdrop, { backgroundColor: colors.scrim, padding: spacing.xl }]}>
        <View
          style={[
            styles.modalBox,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              borderRadius: radius.lg,
              padding: spacing.lg,
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <AppText variant="sectionTitle" style={{ flex: 1 }}>
              {title}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
              onPress={onClose}
              style={{
                minWidth: touchTargets.iconButtonSize,
                minHeight: touchTargets.iconButtonSize,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={20} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
            </Pressable>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flexShrink: { flex: 1, minWidth: 0 },
  surfaceCard: { borderWidth: 1 },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    width: "100%",
    maxWidth: 420,
    borderWidth: 1,
    gap: 14,
  },
});
