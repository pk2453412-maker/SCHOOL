import React, { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { AlertTriangle, CloudOff, Inbox, RefreshCw, WifiOff } from "lucide-react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { AppButton } from "@/components/ui/primitives";

export function AppSkeleton({ lines = 3, height = 18 }: { lines?: number; height?: number }) {
  const { colors, radius, spacing } = useAppTheme();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.9, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <View style={{ gap: spacing.sm }}>
      {Array.from({ length: lines }).map((_, idx) => (
        <Animated.View
          key={idx}
          style={{
            height,
            width: idx === lines - 1 ? "68%" : "100%",
            borderRadius: radius.sm,
            backgroundColor: colors.surfaceMuted,
            opacity: pulse,
          }}
        />
      ))}
    </View>
  );
}

export function AppEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.xl,
        },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
        <Inbox size={24} color={colors.accent} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.description, { color: colors.textSecondary }]}>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <AppButton label={actionLabel} onPress={onAction} variant="secondary" />
      ) : null}
    </View>
  );
}

export function AppErrorState({
  title = "Unable to load data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: colors.card,
          borderColor: colors.danger,
          borderRadius: radius.lg,
          padding: spacing.xl,
        },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: colors.dangerSoft }]}>
        <AlertTriangle size={24} color={colors.danger} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.description, { color: colors.textSecondary }]}>{message}</Text>
      {onRetry ? (
        <AppButton label="Retry" onPress={onRetry} variant="outline" />
      ) : null}
    </View>
  );
}

export function NetworkStatusBanner({
  isConnected,
  isMaintenance = false,
}: {
  isConnected: boolean;
  isMaintenance?: boolean;
}) {
  const { colors, spacing } = useAppTheme();
  if (isConnected && !isMaintenance) return null;

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: isMaintenance ? colors.dangerSoft : colors.warningSoft,
          borderBottomColor: isMaintenance ? colors.danger : colors.warning,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
        },
      ]}
    >
      {isMaintenance ? (
        <CloudOff size={16} color={colors.danger} />
      ) : (
        <WifiOff size={16} color={colors.warning} />
      )}
      <Text
        style={[
          styles.bannerText,
          { color: isMaintenance ? colors.danger : colors.warning },
        ]}
      >
        {isMaintenance
          ? "Server maintenance is active. Offline drafts remain safe."
          : "You are offline. Viewing permitted cached data and local drafts only."}
      </Text>
    </View>
  );
}

export function OfflineSyncIndicator({
  pendingCount,
  conflictCount,
  lastSyncedAt,
  isSyncing,
  onSyncNow,
  onOpenQueue,
}: {
  pendingCount: number;
  conflictCount: number;
  lastSyncedAt: string | null;
  isSyncing: boolean;
  onSyncNow?: () => void;
  onOpenQueue?: () => void;
}) {
  const { colors, radius, spacing } = useAppTheme();
  if (pendingCount === 0 && conflictCount === 0 && !isSyncing) return null;

  return (
    <Pressable
      onPress={onOpenQueue}
      style={[
        styles.syncPill,
        {
          backgroundColor: conflictCount > 0 ? colors.dangerSoft : colors.accentSoft,
          borderColor: conflictCount > 0 ? colors.danger : colors.accent,
          borderRadius: radius.md,
          padding: spacing.md,
        },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontSize: 13,
            fontWeight: "600",
            color: conflictCount > 0 ? colors.danger : colors.accent,
          }}
        >
          {isSyncing
            ? "Synchronizing offline drafts..."
            : conflictCount > 0
              ? `${conflictCount} sync conflict(s) require review`
              : `${pendingCount} offline draft(s) awaiting sync`}
        </Text>
        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
          {lastSyncedAt ? `Last synced: ${new Date(lastSyncedAt).toLocaleString()}` : "Not yet synced"}
        </Text>
      </View>
      {onSyncNow && !isSyncing ? (
        <Pressable
          accessibilityRole="button"
          onPress={onSyncNow}
          style={[styles.syncBtn, { backgroundColor: colors.accent }]}
        >
          <RefreshCw size={14} color={colors.accentForeground} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    alignItems: "center",
    gap: 10,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 16, fontWeight: "700", textAlign: "center" },
  description: { fontSize: 13, textAlign: "center", lineHeight: 19 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderBottomWidth: 1,
  },
  bannerText: { fontSize: 12, fontWeight: "600", flex: 1 },
  syncPill: {
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  syncBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
});
