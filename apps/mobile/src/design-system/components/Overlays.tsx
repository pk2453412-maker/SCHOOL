import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { X } from "lucide-react-native";
import { useAppTheme } from "../themes/ThemeProvider";
import { ICON_STROKE_WIDTH } from "../icons/AppIcon";
import { AppText } from "../typography/AppText";
import { BaseButton } from "../primitives/Buttons";

export function BottomSheet({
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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.sheetBackdrop, { backgroundColor: colors.scrim }]}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Dismiss sheet" onPress={onClose} />
        <View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: colors.surfaceElevated,
              borderTopColor: colors.border,
              borderTopLeftRadius: radius.sheet,
              borderTopRightRadius: radius.sheet,
              paddingHorizontal: spacing.lg,
              paddingBottom: spacing.xxl + 10,
            },
          ]}
        >
          <View style={styles.dragHandleTarget}>
            <View style={[styles.dragBar, { backgroundColor: colors.borderStrong }]} />
          </View>
          <View style={styles.sheetHeader}>
            <AppText variant="sectionTitle" numberOfLines={1} style={{ flex: 1 }}>
              {title}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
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
          <ScrollView style={{ maxHeight: 480 }} contentContainerStyle={{ gap: spacing.md }}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function ConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.dialogBackdrop, { backgroundColor: colors.scrim, padding: spacing.xl }]}>
        <View
          style={[
            styles.dialogBox,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              borderRadius: radius.lg,
              padding: spacing.lg,
              gap: spacing.md,
            },
          ]}
        >
          <View style={styles.sheetHeader}>
            <AppText variant="sectionTitle" style={{ flex: 1 }}>
              {title}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onCancel}
              style={{
                minWidth: touchTargets.iconButtonSize,
                minHeight: touchTargets.iconButtonSize,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
            </Pressable>
          </View>
          <AppText variant="body" tone="secondary">
            {message}
          </AppText>
          <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs }}>
            <View style={{ flex: 1 }}>
              <BaseButton label={cancelLabel} variant="outline" onPress={onCancel} disabled={busy} />
            </View>
            <View style={{ flex: 1 }}>
              <BaseButton
                label={confirmLabel}
                variant={destructive ? "danger" : "primary"}
                loading={busy}
                onPress={onConfirm}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function ActionMenu({
  visible,
  title,
  actions,
  onClose,
}: {
  visible: boolean;
  title: string;
  actions: Array<{ label: string; onPress: () => void; destructive?: boolean; icon?: React.ReactNode }>;
  onClose: () => void;
}) {
  const { colors, touchTargets } = useAppTheme();
  return (
    <BottomSheet visible={visible} title={title} onClose={onClose}>
      <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider }}>
        {actions.map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              item.onPress();
            }}
            style={({ pressed }) => [
              styles.menuItem,
              {
                minHeight: touchTargets.listRowMinHeight,
                borderBottomColor: colors.divider,
                backgroundColor: pressed ? colors.surfaceMuted : "transparent",
              },
            ]}
          >
            {item.icon}
            <AppText
              variant="rowTitle"
              color={item.destructive ? colors.error : colors.textPrimary}
              style={{ flex: 1 }}
            >
              {item.label}
            </AppText>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

export function Toast({
  message,
  tone = "info",
  actionLabel,
  onAction,
  onDismiss,
}: {
  message: string | null;
  tone?: "info" | "success" | "warning" | "error";
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  if (!message) return null;

  const toneColors = {
    info: { bg: colors.surfaceElevated, border: colors.borderStrong, text: colors.textPrimary },
    success: { bg: colors.successSoft, border: colors.success, text: colors.textPrimary },
    warning: { bg: colors.warningSoft, border: colors.warning, text: colors.textPrimary },
    error: { bg: colors.errorSoft, border: colors.error, text: colors.textPrimary },
  }[tone];

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          backgroundColor: toneColors.bg,
          borderColor: toneColors.border,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
        },
      ]}
    >
      <AppText variant="bodyMedium" color={toneColors.text} style={{ flex: 1 }}>
        {message}
      </AppText>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={{ minHeight: touchTargets.compactControlHeight, justifyContent: "center", paddingHorizontal: 8 }}
        >
          <AppText variant="micro" color={colors.accent}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : onDismiss ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          onPress={onDismiss}
          style={{
            minWidth: touchTargets.iconButtonSize,
            minHeight: touchTargets.iconButtonSize,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <X size={16} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheetBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheetContainer: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    borderTopWidth: 1,
    gap: 10,
  },
  dragHandleTarget: {
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  dragBar: {
    width: 38,
    height: 4,
    borderRadius: 999,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  dialogBackdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  dialogBox: {
    width: "100%",
    maxWidth: 420,
    borderWidth: 1,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toast: {
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
