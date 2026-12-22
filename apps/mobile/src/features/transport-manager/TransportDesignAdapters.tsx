import React from "react";
import { View } from "react-native";
import {
  AppText,
  ErrorState,
  ListRow,
  ListSkeleton,
  SearchInput,
  TextInputField,
  useAppTheme,
  type FieldProps,
} from "@/design-system";

export function AppInput(props: FieldProps) {
  return <TextInputField {...props} />;
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <ErrorState message={message} onRetry={onRetry} />;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  onClear,
  accessibilityLabel,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  onClear?: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <SearchInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      onClear={onClear}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

export function SkeletonList({ count = 4 }: { count?: number }) {
  return <ListSkeleton rows={count} />;
}

export function ActionListRow({
  title,
  subtitle,
  leftIcon,
  trailing,
  showDivider = true,
  onPress,
}: {
  title: string;
  subtitle?: string;
  leftIcon?: React.ReactNode;
  trailing?: React.ReactNode;
  showDivider?: boolean;
  onPress?: () => void;
}) {
  return (
    <ListRow
      title={title}
      subtitle={subtitle}
      leading={leftIcon}
      trailing={trailing}
      showChevron={Boolean(onPress)}
      showDivider={showDivider}
      onPress={onPress}
    />
  );
}

export function TimelineRow({
  title,
  subtitle,
  timeLabel,
  tone = "accent",
}: {
  title: string;
  subtitle?: string;
  timeLabel?: string;
  tone?: "accent" | "success" | "warning" | "error" | "neutral";
}) {
  const { colors, spacing } = useAppTheme();
  const dotColor =
    tone === "success"
      ? colors.success
      : tone === "warning"
        ? colors.warningText
        : tone === "error"
          ? colors.error
          : tone === "neutral"
            ? colors.textMuted
            : colors.accent;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: spacing.sm + 2,
        borderBottomWidth: 1,
        borderBottomColor: colors.divider,
      }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dotColor }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="bodyMedium" color={colors.textPrimary} numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="micro" tone="secondary" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {timeLabel ? (
        <AppText variant="micro" tone="secondary" tabular>
          {timeLabel}
        </AppText>
      ) : null}
    </View>
  );
}
