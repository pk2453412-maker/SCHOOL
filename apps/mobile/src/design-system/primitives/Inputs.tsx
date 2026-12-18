import React, { useState } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { Calendar, Check, ChevronDown, Eye, EyeOff, Search, X } from "lucide-react-native";
import { useAppTheme } from "../themes/ThemeProvider";
import { ICON_STROKE_WIDTH } from "../icons/AppIcon";
import { AppText } from "../typography/AppText";
import { BottomSheet } from "../components/Overlays";

export interface FieldProps extends TextInputProps {
  label?: string;
  required?: boolean;
  error?: string;
  helperText?: string;
  rightElement?: React.ReactNode;
}

export function TextInputField({
  label,
  required = false,
  error,
  helperText,
  rightElement,
  style,
  ...inputProps
}: FieldProps) {
  const { colors, radius, spacing, touchTargets, typography } = useAppTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ gap: spacing.xs + 2 }}>
      {label ? (
        <View style={styles.labelRow}>
          <AppText variant="bodyMedium" color={colors.textPrimary}>
            {label}
          </AppText>
          {required ? (
            <AppText variant="bodyMedium" color={colors.error}>
              *
            </AppText>
          ) : null}
        </View>
      ) : null}
      <View
        style={[
          styles.fieldShell,
          {
            minHeight: touchTargets.controlHeight,
            backgroundColor: colors.surface,
            borderColor: error ? colors.error : focused ? colors.accent : colors.border,
            borderRadius: radius.md,
            paddingLeft: spacing.md,
            paddingRight: rightElement ? spacing.xs : spacing.md,
          },
        ]}
      >
        <TextInput
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={inputProps.accessibilityLabel ?? label}
          {...inputProps}
          onFocus={(e) => {
            setFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            inputProps.onBlur?.(e);
          }}
          style={[
            styles.input,
            typography.body,
            { color: colors.textPrimary },
            style,
          ]}
        />
        {rightElement}
      </View>
      {error ? (
        <AppText variant="micro" color={colors.error} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : helperText ? (
        <AppText variant="micro" tone="secondary">
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}

export function PasswordInput(props: Omit<FieldProps, "secureTextEntry" | "rightElement">) {
  const [visible, setVisible] = useState(false);
  const { colors, touchTargets } = useAppTheme();

  return (
    <TextInputField
      autoComplete="password"
      textContentType="password"
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!visible}
      rightElement={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? "Hide password" : "Show password"}
          onPress={() => setVisible((v) => !v)}
          style={{
            minWidth: touchTargets.iconButtonSize,
            minHeight: touchTargets.iconButtonSize,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {visible ? (
            <EyeOff size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
          ) : (
            <Eye size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
          )}
        </Pressable>
      }
    />
  );
}

export function SearchInput({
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
  const { colors, radius, spacing, touchTargets, typography } = useAppTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.searchShell,
        {
          minHeight: touchTargets.controlHeight,
          backgroundColor: colors.surface,
          borderColor: focused ? colors.accent : colors.border,
          borderRadius: radius.md,
          paddingLeft: spacing.md,
          paddingRight: spacing.xs,
        },
      ]}
    >
      <Search size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={accessibilityLabel ?? placeholder}
        returnKeyType="search"
        autoCorrect={false}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          typography.body,
          { color: colors.textPrimary, marginLeft: spacing.sm },
        ]}
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => {
            onChangeText("");
            onClear?.();
          }}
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

export function SelectInput({
  label,
  value,
  placeholder = "Select option",
  options,
  onSelect,
  error,
}: {
  label: string;
  value?: string | null;
  placeholder?: string;
  options: Array<{ label: string; value: string; subtitle?: string }>;
  onSelect: (value: string) => void;
  error?: string;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={{ gap: spacing.xs + 2 }}>
      <AppText variant="bodyMedium" color={colors.textPrimary}>
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
        onPress={() => setOpen(true)}
        style={[
          styles.selectTrigger,
          {
            minHeight: touchTargets.controlHeight,
            backgroundColor: colors.surface,
            borderColor: error ? colors.error : colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <AppText
          variant="body"
          color={selected ? colors.textPrimary : colors.textMuted}
          numberOfLines={1}
          style={{ flex: 1 }}
        >
          {selected?.label ?? placeholder}
        </AppText>
        <ChevronDown size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
      </Pressable>
      {error ? (
        <AppText variant="micro" color={colors.error}>
          {error}
        </AppText>
      ) : null}

      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider }}>
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <Pressable
                key={opt.value}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  onSelect(opt.value);
                  setOpen(false);
                }}
                style={[
                  styles.sheetOption,
                  {
                    minHeight: touchTargets.listRowMinHeight,
                    borderBottomColor: colors.divider,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <AppText variant="rowTitle" color={active ? colors.accent : colors.textPrimary}>
                    {opt.label}
                  </AppText>
                  {opt.subtitle ? <AppText variant="micro" tone="secondary">{opt.subtitle}</AppText> : null}
                </View>
                {active ? (
                  <Check size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}

export function DatePickerField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (isoDate: string) => void;
  error?: string;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const [open, setOpen] = useState(false);

  const shiftDays = (delta: number) => {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : new Date();
    base.setUTCDate(base.getUTCDate() + delta);
    onChange(base.toISOString().slice(0, 10));
  };

  return (
    <View style={{ gap: spacing.xs + 2 }}>
      <AppText variant="bodyMedium" color={colors.textPrimary}>
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        onPress={() => setOpen(true)}
        style={[
          styles.selectTrigger,
          {
            minHeight: touchTargets.controlHeight,
            backgroundColor: colors.surface,
            borderColor: error ? colors.error : colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
        <AppText variant="body" tabular style={{ flex: 1 }}>
          {value || "YYYY-MM-DD"}
        </AppText>
        <ChevronDown size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
      </Pressable>
      {error ? (
        <AppText variant="micro" color={colors.error}>
          {error}
        </AppText>
      ) : null}

      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField
            label="ISO Date (YYYY-MM-DD)"
            value={value}
            onChangeText={onChange}
            placeholder="2026-12-18"
            autoCapitalize="none"
          />
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            {[
              { label: "Today", offset: 0 },
              { label: "Tomorrow", offset: 1 },
              { label: "+7 days", offset: 7 },
            ].map((preset) => (
              <Pressable
                key={preset.label}
                accessibilityRole="button"
                onPress={() => {
                  const d = new Date();
                  d.setUTCDate(d.getUTCDate() + preset.offset);
                  onChange(d.toISOString().slice(0, 10));
                  setOpen(false);
                }}
                style={{
                  flex: 1,
                  minHeight: touchTargets.compactControlHeight,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: colors.surfaceMuted,
                }}
              >
                <AppText variant="micro">{preset.label}</AppText>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => shiftDays(-1)}
              style={{
                flex: 1,
                minHeight: touchTargets.compactControlHeight,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AppText variant="bodyMedium">-1 Day</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => shiftDays(1)}
              style={{
                flex: 1,
                minHeight: touchTargets.compactControlHeight,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AppText variant="bodyMedium">+1 Day</AppText>
            </Pressable>
          </View>
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  fieldShell: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },
  searchShell: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },
  selectTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
    minHeight: 44,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
  },
});
