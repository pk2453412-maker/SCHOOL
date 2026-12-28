import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets, type Edge } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Svg, { Rect } from "react-native-svg";
import { ArrowLeft, ChevronRight, Sparkles } from "lucide-react-native";
import {
  AppText,
  FilterChip,
  ICON_STROKE_WIDTH,
  StatusIndicator,
  ThemeScope,
  type StatusTone,
} from "@/design-system";
import { usePrincipalScreenTheme, usePrincipalTheme } from "./PrincipalTheme";

const android = Platform.OS === "android";
const forest = "#063E35";
const lime = "#CAF786";

export type PrincipalTone = "primary" | "accent" | "success" | "warning" | "error";

export function PrincipalScreen({
  children,
  scrollable = true,
  refreshing = false,
  onRefresh,
  header,
  banner,
  footer,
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
  banner?: React.ReactNode;
  footer?: React.ReactNode;
  fab?: React.ReactNode;
  maxWidth?: number;
  edges?: readonly Edge[];
  contentStyle?: ViewStyle;
}) {
  const { colors, spacing, layout } = usePrincipalTheme();
  const screenTheme = usePrincipalScreenTheme();
  // Use the navigator's inset on the first Android frame, before a new tab measures itself.
  const insets = useSafeAreaInsets();
  const reserveTop = android && edges.includes("top");
  const resolvedMaxWidth = maxWidth ?? layout.tabletMaxContentWidth;

  const innerFrameStyle: ViewStyle = {
    width: "100%",
    maxWidth: resolvedMaxWidth,
    alignSelf: "center",
  };

  const screen = (
    <SafeAreaView
      edges={reserveTop ? edges.filter((edge) => edge !== "top") : edges}
      style={[styles.safeArea, { backgroundColor: colors.background }, reserveTop && { paddingTop: insets.top }]}
    >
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
                paddingBottom: fab ? spacing.xxxl + 60 : spacing.xxxl,
              },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={colors.primary}
                  colors={[colors.primary]}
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
            ]}
          >
            <View style={[styles.flex, innerFrameStyle, { gap: spacing.md }, contentStyle]}>
              {children}
            </View>
          </View>
        )}
        {footer}
        {fab ? (
          <View style={[styles.fabSlot, { right: spacing.lg, bottom: spacing.lg }]}>{fab}</View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
  return android ? <ThemeScope value={screenTheme}>{screen}</ThemeScope> : screen;
}

export function PrincipalHeader({
  title,
  subtitle,
  showBack = false,
  onBack,
  leftSlot,
  rightAction,
  badgeText,
}: {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  leftSlot?: React.ReactNode;
  rightAction?: React.ReactNode;
  badgeText?: string;
}) {
  const { colors, spacing } = usePrincipalTheme();
  const router = useRouter();

  return (
    <View
      style={[
        styles.header,
        {
          backgroundColor: android ? forest : colors.surface,
          borderBottomColor: android ? forest : colors.border,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm + 2,
          minHeight: android ? 66 : 58,
        },
      ]}
    >
      <View style={styles.headerLeft}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => (onBack ? onBack() : router.back())}
            hitSlop={4}
            style={({ pressed }) => [
              styles.backBtn,
              {
                backgroundColor: android ? (pressed ? "#ffffff30" : "#ffffff0f") : pressed ? colors.surfaceMuted : colors.background,
                borderColor: android ? "#ffffff45" : colors.border,
              },
            ]}
          >
            <ArrowLeft size={19} color={android ? "#F7FFF6" : colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
          </Pressable>
        ) : null}
        {leftSlot}
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <AppText
              variant="sectionTitle"
              color={android ? "#F7FFF6" : colors.textPrimary}
              numberOfLines={android ? 2 : 1}
              accessibilityRole="header"
              style={[{ flexShrink: 1 }, android && styles.moduleTitle]}
            >
              {title}
            </AppText>
            {badgeText ? (
              <View
                style={{
                  backgroundColor: android ? lime : colors.primarySoft,
                  borderColor: android ? lime : colors.primaryBorder,
                  borderWidth: 1,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 999,
                }}
              >
                <AppText variant="micro" color={android ? forest : colors.primary} style={{ fontWeight: "700" }}>
                  {badgeText}
                </AppText>
              </View>
            ) : null}
          </View>
          {subtitle ? (
            <AppText variant="micro" color={android ? "#C3D8D1" : colors.textMuted} numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      </View>
      {rightAction ? <View style={styles.headerRight}>{rightAction}</View> : null}
    </View>
  );
}

export function PrincipalCard({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  padded?: boolean;
}) {
  const { colors, radius, spacing, shadow } = usePrincipalTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.lg,
          overflow: "hidden",
          ...(padded ? { padding: spacing.md + 2 } : null),
          ...shadow.card,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function PrincipalSectionCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <PrincipalCard padded={false} style={style}>
      {children}
    </PrincipalCard>
  );
}

export function PrincipalSectionHeader({
  title,
  subtitle,
  actionLabel,
  onActionPress,
  rightSlot,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  rightSlot?: React.ReactNode;
}) {
  const { colors } = usePrincipalTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <AppText
          variant={android ? "sectionTitle" : "micro"}
          color={android ? colors.textPrimary : colors.textSecondary}
          style={android ? styles.sectionTitle : { fontWeight: "700", letterSpacing: 0.5, textTransform: "uppercase" }}
        >
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="micro" color={colors.textMuted} numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {actionLabel && onActionPress ? (
        <Pressable
          accessibilityRole="button"
          onPress={onActionPress}
          style={({ pressed }) => [
            {
              minHeight: 44,
              justifyContent: "center",
              paddingHorizontal: 8,
              borderRadius: 10,
              opacity: pressed ? 0.72 : 1,
            },
          ]}
        >
          <AppText variant="micro" color={colors.primary} style={{ fontWeight: "700" }}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : (
        rightSlot ?? null
      )}
    </View>
  );
}

export function PrincipalStatCard({
  label,
  value,
  hint,
  icon,
  tone = "primary",
  onPress,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: PrincipalTone;
  onPress?: () => void;
}) {
  const { colors, radius, spacing, shadow } = usePrincipalTheme();
  const palette =
    tone === "accent"
      ? { fg: colors.primary, bg: colors.primarySoft, border: colors.primaryBorder }
      : tone === "success"
        ? { fg: colors.success, bg: colors.successSoft, border: colors.successBorder }
        : tone === "warning"
          ? { fg: colors.warningText, bg: colors.warningSoft, border: colors.warningBorder }
          : tone === "error"
            ? { fg: colors.error, bg: colors.errorSoft, border: colors.errorBorder }
            : { fg: colors.textPrimary, bg: colors.surfaceMuted, border: colors.border };

  const body = (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.lg,
          padding: spacing.md,
          minHeight: 92,
          justifyContent: "space-between",
          gap: 6,
          ...shadow.card,
        },
      ]}
    >
      <View style={styles.statTopRow}>
        <AppText
          variant="micro"
          color={colors.textSecondary}
          numberOfLines={2}
          style={{ flex: 1, fontWeight: "600" }}
        >
          {label}
        </AppText>
        {icon ? (
          <View
            style={{
              width: 30,
              height: 30,
              borderRadius: 9,
              backgroundColor: palette.bg,
              borderWidth: 1,
              borderColor: palette.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {icon}
          </View>
        ) : null}
      </View>
      <View style={styles.statBottomRow}>
        <AppText
          variant="screenTitle"
          color={tone === "primary" ? colors.textPrimary : palette.fg}
          tabular
          numberOfLines={1}
          style={{ fontWeight: "700", flexShrink: 1 }}
        >
          {String(value)}
        </AppText>
        {onPress ? <ChevronRight size={15} color={colors.textMuted} /> : null}
      </View>
      {hint ? (
        <AppText variant="micro" color={colors.textMuted} numberOfLines={1}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );

  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      {body}
    </Pressable>
  );
}

export function PrincipalKpiStrip({
  items,
}: {
  items: Array<{
    label: string;
    value: string | number;
    hint?: string;
    icon?: React.ReactNode;
    tone?: PrincipalTone;
    onPress?: () => void;
  }>;
}) {
  const { spacing } = usePrincipalTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      {items.map((item) => (
        <View key={item.label} style={{ flexGrow: 1, flexBasis: "46%", minWidth: 145 }}>
          <PrincipalStatCard
            label={item.label}
            value={item.value}
            hint={item.hint}
            icon={item.icon}
            tone={item.tone}
            onPress={item.onPress}
          />
        </View>
      ))}
    </View>
  );
}

export function PrincipalPillTabs<T extends string>({
  tabs,
  selected,
  onSelect,
}: {
  tabs: Array<{ key: T; label: string; badge?: number | string }>;
  selected: T;
  onSelect: (key: T) => void;
}) {
  const { colors, spacing } = usePrincipalTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: android ? spacing.sm : spacing.xs, paddingVertical: 2, flexGrow: android ? 1 : 0 }}
    >
      {tabs.map((tab) => {
        const active = tab.key === selected;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(tab.key)}
            style={({ pressed }) => [
              styles.pillTab,
              android && styles.androidTab,
              {
                backgroundColor: active ? colors.primary : colors.surface,
                borderColor: active ? colors.primary : colors.border,
                opacity: pressed ? 0.86 : 1,
              },
            ]}
          >
            <AppText
              variant="meta"
              color={active ? colors.primaryForeground : colors.textSecondary}
              style={{ fontWeight: active ? "700" : "600" }}
            >
              {tab.label}
            </AppText>
            {tab.badge !== undefined && tab.badge !== "" ? (
              <View
                style={{
                  backgroundColor: active ? "rgba(255,255,255,0.2)" : colors.primarySoft,
                  paddingHorizontal: 6,
                  paddingVertical: 1,
                  borderRadius: 999,
                }}
              >
                <AppText
                  variant="micro"
                  color={active ? colors.primaryForeground : colors.primary}
                  tabular
                  style={{ fontWeight: "700" }}
                >
                  {String(tab.badge)}
                </AppText>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function PrincipalActionGrid({
  items,
}: {
  items: Array<{
    id?: string;
    title: string;
    subtitle?: string;
    icon: React.ReactNode;
    badge?: string | number;
    onPress: () => void;
  }>;
}) {
  const { colors, radius, spacing, shadow } = usePrincipalTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      {items.map((item) => (
        <Pressable
          key={item.id ?? item.title}
          accessibilityRole="button"
          accessibilityLabel={item.title}
          onPress={item.onPress}
          style={({ pressed }) => [
            {
              flexGrow: 1,
              flexBasis: "47%",
              minWidth: 150,
              minHeight: 74,
              backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: radius.lg,
              padding: spacing.md,
              justifyContent: "space-between",
              gap: 8,
              ...shadow.card,
            },
          ]}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: colors.primarySoft,
                borderWidth: 1,
                borderColor: colors.primaryBorder,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {item.icon}
            </View>
            {item.badge !== undefined && item.badge !== "" ? (
              <View
                style={{
                  backgroundColor: colors.primarySoft,
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 999,
                }}
              >
                <AppText variant="micro" color={colors.primary} tabular style={{ fontWeight: "700" }}>
                  {String(item.badge)}
                </AppText>
              </View>
            ) : (
              <ChevronRight size={15} color={colors.textMuted} />
            )}
          </View>
          <View style={{ gap: 2 }}>
            <AppText
              variant="bodyMedium"
              color={colors.textPrimary}
              numberOfLines={1}
              style={{ fontWeight: "600" }}
            >
              {item.title}
            </AppText>
            {item.subtitle ? (
              <AppText variant="micro" color={colors.textMuted} numberOfLines={1}>
                {item.subtitle}
              </AppText>
            ) : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function PrincipalProgressBar({
  label,
  valueLabel,
  percentage,
  tone = "primary",
}: {
  label: string;
  valueLabel?: string;
  percentage: number;
  tone?: PrincipalTone;
}) {
  const { colors } = usePrincipalTheme();
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const fill =
    tone === "success"
      ? colors.success
      : tone === "warning"
        ? colors.warning
        : tone === "error"
          ? colors.error
          : colors.primary;

  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <AppText variant="meta" color={colors.textPrimary} numberOfLines={1} style={{ flex: 1, fontWeight: "600" }}>
          {label}
        </AppText>
        <AppText variant="micro" color={colors.textSecondary} tabular style={{ fontWeight: "700" }}>
          {valueLabel ?? `${clamped}%`}
        </AppText>
      </View>
      <Svg width="100%" height={8} viewBox="0 0 100 8" preserveAspectRatio="none">
        <Rect x={0} y={0} width={100} height={8} rx={4} fill={colors.surfaceMuted} />
        <Rect x={0} y={0} width={Math.max(clamped > 0 ? 4 : 0, clamped)} height={8} rx={4} fill={fill} />
      </Svg>
    </View>
  );
}

export function PrincipalBarChart({
  title,
  subtitle,
  data,
  unit,
}: {
  title: string;
  subtitle?: string;
  data: Array<{ label: string; value: number; displayValue?: string }>;
  unit?: string;
}) {
  const { colors, spacing } = usePrincipalTheme();
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  return (
    <PrincipalCard>
      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <AppText variant="bodyMedium" color={colors.textPrimary} style={{ fontWeight: "700" }}>
              {title}
            </AppText>
            {subtitle || unit ? (
              <AppText variant="micro" color={colors.textMuted}>
                {[subtitle, unit].filter(Boolean).join(" • ")}
              </AppText>
            ) : null}
          </View>
          <View
            style={{
              backgroundColor: colors.primarySoft,
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 999,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Sparkles size={12} color={colors.primary} />
            <AppText variant="micro" color={colors.primary} style={{ fontWeight: "700" }}>
              {data.length}
            </AppText>
          </View>
        </View>

        {data.length === 0 ? (
          <AppText variant="meta" color={colors.textMuted}>
            No chart data available
          </AppText>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {data.map((d) => {
              const pct = Math.max(d.value > 0 ? 6 : 0, Math.round((d.value / maxVal) * 100));
              return (
                <PrincipalProgressBar
                  key={d.label}
                  label={d.label}
                  valueLabel={d.displayValue ?? String(d.value)}
                  percentage={pct}
                />
              );
            })}
          </View>
        )}
      </View>
    </PrincipalCard>
  );
}

export function PrincipalDataCard({
  title,
  subtitle,
  meta,
  statusLabel,
  statusTone = "neutral",
  leading,
  actions,
  onPress,
}: {
  title: string;
  subtitle?: string;
  meta?: string;
  statusLabel?: string;
  statusTone?: StatusTone;
  leading?: React.ReactNode;
  actions?: React.ReactNode;
  onPress?: () => void;
}) {
  const { colors, spacing } = usePrincipalTheme();
  const card = (
    <PrincipalCard>
      <View style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
          {leading ? <View style={{ paddingTop: 2 }}>{leading}</View> : null}
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <AppText variant="bodyMedium" color={colors.textPrimary} style={{ fontWeight: "600" }}>
              {title}
            </AppText>
            {subtitle ? (
              <AppText variant="meta" color={colors.textSecondary} numberOfLines={2}>
                {subtitle}
              </AppText>
            ) : null}
            {meta ? (
              <AppText variant="micro" color={colors.textMuted} numberOfLines={2}>
                {meta}
              </AppText>
            ) : null}
          </View>
          {statusLabel ? <StatusIndicator label={statusLabel} tone={statusTone} /> : null}
          {onPress && !statusLabel ? <ChevronRight size={16} color={colors.textMuted} /> : null}
        </View>
        {actions ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>{actions}</View> : null}
      </View>
    </PrincipalCard>
  );

  if (!onPress) return card;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      {card}
    </Pressable>
  );
}

export function PrincipalChipRow<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: Array<{ value: T; label: string }>;
  selected: T;
  onSelect: (value: T) => void;
}) {
  const { spacing } = usePrincipalTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: spacing.xs, paddingVertical: 2 }}
    >
      {options.map((opt) => (
        <FilterChip
          key={opt.value}
          label={opt.label}
          selected={selected === opt.value}
          onPress={() => onSelect(opt.value)}
        />
      ))}
    </ScrollView>
  );
}

export function PrincipalKeyValueList({
  rows,
}: {
  rows: Array<{ label: string; value: string | number | null | undefined }>;
}) {
  const { colors, radius, spacing } = usePrincipalTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radius.md,
        padding: spacing.md,
        gap: spacing.xs + 2,
      }}
    >
      {rows.map((r, idx) => (
        <View
          key={r.label}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.sm,
            paddingBottom: idx < rows.length - 1 ? 6 : 0,
            borderBottomWidth: idx < rows.length - 1 ? StyleSheet.hairlineWidth : 0,
            borderBottomColor: colors.divider,
          }}
        >
          <AppText variant="micro" color={colors.textSecondary} style={{ flex: 1 }}>
            {r.label}
          </AppText>
          <AppText variant="bodyMedium" color={colors.textPrimary} tabular style={{ textAlign: "right", fontWeight: "600" }}>
            {r.value === null || r.value === undefined || r.value === "" ? "—" : String(r.value)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export function csvFromObjects(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((k) => set.add(k));
      return set;
    }, new Set<string>()),
  );
  const escape = (val: unknown) => {
    const s = val === null || val === undefined ? "" : String(val);
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return [
    headers.map(escape).join(","),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(",")),
  ].join("\n");
}

export async function shareExportTextFile(
  fileName: string,
  content: string,
  mimeType = "text/csv",
): Promise<{ shared: boolean; fileUri?: string }> {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  if (Platform.OS !== "web") {
    const FileSystem = await import("expo-file-system/legacy");
    const Sharing = await import("expo-sharing");
    if (FileSystem.documentDirectory) {
      const fileUri = `${FileSystem.documentDirectory}${safeName}`;
      await FileSystem.writeAsStringAsync(fileUri, content, { encoding: FileSystem.EncodingType.UTF8 });
      const canShare = await Sharing.isAvailableAsync().catch(() => false);
      if (canShare) {
        await Sharing.shareAsync(fileUri, { mimeType, dialogTitle: safeName });
        return { shared: true, fileUri };
      }
    }
  }
  await Share.share({ title: safeName, message: content.slice(0, 8000) });
  return { shared: true };
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  moduleTitle: { fontSize: 21, lineHeight: 26, letterSpacing: -0.4, fontWeight: "700" },
  sectionTitle: { fontSize: 16, lineHeight: 22, fontWeight: "700", letterSpacing: -0.3 },
  androidTab: { flexGrow: 1, borderRadius: 13, paddingHorizontal: 12 },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  fabSlot: { position: "absolute" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    gap: 8,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  statTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  statBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  pillTab: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
});
