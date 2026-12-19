import React from "react";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { Bell, ChevronRight, FileText } from "lucide-react-native";
import { useAppTheme } from "../themes/ThemeProvider";
import { ICON_STROKE_WIDTH } from "../icons/AppIcon";
import { triggerSubtleFeedback } from "../tokens/motion";
import { AppText } from "../typography/AppText";
import { Avatar, StatusIndicator, type StatusTone } from "../primitives/Indicators";

export function SectionHeader({
  title,
  actionLabel,
  onActionPress,
  rightSlot,
}: {
  title: string;
  actionLabel?: string;
  onActionPress?: () => void;
  rightSlot?: React.ReactNode;
}) {
  const { colors, touchTargets } = useAppTheme();
  return (
    <View style={styles.sectionHeader}>
      <AppText variant="micro" tone="secondary" style={{ letterSpacing: 0.4, textTransform: "uppercase" }}>
        {title}
      </AppText>
      {actionLabel && onActionPress ? (
        <Pressable
          accessibilityRole="button"
          onPress={onActionPress}
          style={{
            minHeight: touchTargets.compactControlHeight,
            justifyContent: "center",
            paddingHorizontal: 4,
          }}
        >
          <AppText variant="micro" color={colors.accent}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : (
        rightSlot ?? null
      )}
    </View>
  );
}

export function SurfaceGroup({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const { colors, radius } = useAppTheme();
  return (
    <View
      style={[
        styles.surfaceGroup,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function MetricTile({
  label,
  value,
  hint,
  tone = "primary",
  onPress,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "primary" | "accent" | "success" | "warning" | "error";
  onPress?: () => void;
}) {
  const { colors, spacing, radius, touchTargets } = useAppTheme();
  const valueColor =
    tone === "accent"
      ? colors.accent
      : tone === "success"
        ? colors.success
        : tone === "warning"
          ? colors.warningText
          : tone === "error"
            ? colors.error
            : colors.textPrimary;

  const content = (
    <View
      style={[
        styles.metricTile,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.md + 2,
          minHeight: touchTargets.controlHeight + 36,
        },
      ]}
    >
      <AppText variant="micro" tone="secondary" numberOfLines={1}>
        {label}
      </AppText>
      <AppText variant="metricHero" color={valueColor} tabular numberOfLines={1} style={{ marginTop: 4 }}>
        {String(value)}
      </AppText>
      {hint ? (
        <AppText variant="micro" tone="secondary" numberOfLines={1} style={{ marginTop: 2 }}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          triggerSubtleFeedback();
          onPress();
        }}
        style={({ pressed }) => ({
          flex: 1,
          minWidth: "46%",
          opacity: pressed ? 0.85 : 1,
        })}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={{ flex: 1, minWidth: "46%" }}>{content}</View>;
}

export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  showChevron = false,
  showDivider = true,
  onPress,
  destructive = false,
}: {
  title: string;
  subtitle?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  showDivider?: boolean;
  onPress?: () => void;
  destructive?: boolean;
}) {
  const { colors, spacing, touchTargets } = useAppTheme();

  const inner = (
    <View
      style={[
        styles.listRow,
        {
          minHeight: touchTargets.listRowMinHeight,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          borderWidth: 0,
          borderBottomWidth: showDivider ? StyleSheet.hairlineWidth : 0,
          borderBottomColor: colors.divider,
        },
      ]}
    >
      {leading ? <View style={styles.rowLeading}>{leading}</View> : null}
      <View style={styles.rowCenter}>
        <AppText
          variant="rowTitle"
          color={destructive ? colors.error : colors.textPrimary}
          numberOfLines={2}
        >
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="micro" tone="secondary" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
      {showChevron ? (
        <ChevronRight size={17} color={colors.textMuted} strokeWidth={ICON_STROKE_WIDTH} />
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          triggerSubtleFeedback();
          onPress();
        }}
        style={({ pressed }) => ({
          minHeight: touchTargets.listRowMinHeight,
          backgroundColor: pressed ? colors.surfaceMuted : "transparent",
        })}
      >
        {inner}
      </Pressable>
    );
  }

  return inner;
}

export function PersonRow({
  name,
  meta,
  statusLabel,
  statusTone = "neutral",
  showDivider = true,
  onPress,
}: {
  name: string;
  meta: string;
  statusLabel?: string;
  statusTone?: StatusTone;
  showDivider?: boolean;
  onPress?: () => void;
}) {
  return (
    <ListRow
      title={name}
      subtitle={meta}
      leading={<Avatar name={name} size={38} />}
      trailing={statusLabel ? <StatusIndicator label={statusLabel} tone={statusTone} showIcon={false} /> : undefined}
      showChevron={Boolean(onPress)}
      showDivider={showDivider}
      onPress={onPress}
    />
  );
}

export function DocumentRow({
  title,
  subtitle,
  actionLabel,
  showDivider = true,
  onPress,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  showDivider?: boolean;
  onPress?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <ListRow
      title={title}
      subtitle={subtitle}
      leading={
        <View style={[styles.docIcon, { backgroundColor: colors.accentSoft }]}>
          <FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
        </View>
      }
      trailing={
        actionLabel ? (
          <AppText variant="micro" color={colors.accent}>
            {actionLabel}
          </AppText>
        ) : undefined
      }
      showChevron
      showDivider={showDivider}
      onPress={onPress}
    />
  );
}

export function NotificationRow({
  title,
  body,
  timestamp,
  unread,
  showDivider = true,
  onPress,
}: {
  title: string;
  body: string;
  timestamp: string;
  unread: boolean;
  showDivider?: boolean;
  onPress: () => void;
}) {
  const { colors, spacing, touchTargets } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        triggerSubtleFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.notifRow,
        {
          minHeight: touchTargets.listRowMinHeight + 12,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          borderBottomWidth: showDivider ? StyleSheet.hairlineWidth : 0,
          borderBottomColor: colors.divider,
          backgroundColor: pressed ? colors.surfaceMuted : unread ? colors.accentSoft : colors.surface,
        },
      ]}
    >
      <View
        style={[
          styles.notifIcon,
          { backgroundColor: unread ? colors.surface : colors.surfaceMuted },
        ]}
      >
        <Bell size={16} color={unread ? colors.accent : colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
      </View>
      <View style={styles.rowCenter}>
        <View style={styles.notifTop}>
          <AppText
            variant="rowTitle"
            numberOfLines={1}
            style={{ flex: 1, fontWeight: unread ? "600" : "500" }}
          >
            {title}
          </AppText>
          <AppText variant="micro" tone="secondary" tabular>
            {timestamp}
          </AppText>
        </View>
        <AppText variant="meta" tone="secondary" numberOfLines={2}>
          {body}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 28,
    paddingHorizontal: 2,
  },
  surfaceGroup: {
    borderWidth: 1,
    overflow: "hidden",
  },
  metricTile: {
    borderWidth: 1,
    justifyContent: "center",
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowLeading: {
    alignItems: "center",
    justifyContent: "center",
  },
  rowCenter: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  docIcon: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  notifRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  notifIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  notifTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
});
