import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { AlertTriangle, CloudOff, Inbox, Lock, RefreshCw, Search, ShieldAlert, WifiOff } from "lucide-react-native";
import { isPermissionDeniedError, isSessionAuthError, MobileApiError, toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useAppTheme } from "../themes/ThemeProvider";
import { ICON_STROKE_WIDTH } from "../icons/AppIcon";
import { AppText } from "../typography/AppText";
import { BaseButton } from "../primitives/Buttons";

export function Skeleton({
  width = "100%",
  height = 16,
  radius: customRadius,
}: {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
}) {
  const { colors, radius } = useAppTheme();
  return (
    <View
      style={{
        width,
        height,
        borderRadius: customRadius ?? radius.sm,
        backgroundColor: colors.skeletonBase,
      }}
    />
  );
}

export function ListSkeleton({ rows = 5, rowHeight = 52 }: { rows?: number; rowHeight?: number }) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radius.lg,
        overflow: "hidden",
      }}
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <View
          key={idx}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
            paddingHorizontal: spacing.lg,
            minHeight: rowHeight,
            borderBottomWidth: idx < rows - 1 ? StyleSheet.hairlineWidth : 0,
            borderBottomColor: colors.divider,
          }}
        >
          <Skeleton width={36} height={36} radius={18} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton width="62%" height={13} />
            <Skeleton width="40%" height={11} />
          </View>
        </View>
      ))}
    </View>
  );
}

export const DirectorySkeleton = ListSkeleton;

export function DashboardSkeleton() {
  const { spacing } = useAppTheme();
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <View key={i} style={{ flex: 1, minWidth: "46%" }}>
            <Skeleton height={86} radius={12} />
          </View>
        ))}
      </View>
      <ListSkeleton rows={3} rowHeight={56} />
    </View>
  );
}

export const ScreenSkeleton = DashboardSkeleton;

export function ProfileSkeleton() {
  const { spacing } = useAppTheme();
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <Skeleton width={56} height={56} radius={28} />
        <View style={{ flex: 1, gap: 8 }}>
          <Skeleton width="55%" height={18} />
          <Skeleton width="35%" height={13} />
        </View>
      </View>
      <ListSkeleton rows={4} rowHeight={48} />
    </View>
  );
}

export function ReportSkeleton() {
  const { spacing } = useAppTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <Skeleton height={136} radius={12} />
      <ListSkeleton rows={4} rowHeight={54} />
    </View>
  );
}

export function TimetableSkeleton() {
  return <ListSkeleton rows={5} rowHeight={58} />;
}

export function NotificationSkeleton() {
  return <ListSkeleton rows={5} rowHeight={64} />;
}

export function DocumentSkeleton() {
  return <ListSkeleton rows={4} rowHeight={54} />;
}

export function AppSkeleton({ lines = 4, height = 18 }: { lines?: number; height?: number }) {
  return <ListSkeleton rows={lines} rowHeight={Math.max(44, height + 18)} />;
}

export function InlineLoader({ label }: { label?: string }) {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xs }}>
      <ActivityIndicator size="small" color={colors.accent} />
      <AppText variant="meta" tone="secondary">
        {label ?? t("Loading")}
      </AppText>
    </View>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View
      style={[
        styles.compactBox,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.xl,
          gap: spacing.sm,
        },
      ]}
    >
      <View style={[styles.iconBadge, { backgroundColor: colors.surfaceMuted }]}>
        {icon ?? <Inbox size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
      </View>
      <AppText variant="rowTitle" align="center">
        {title}
      </AppText>
      {description ? (
        <AppText variant="meta" tone="secondary" align="center">
          {description}
        </AppText>
      ) : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: spacing.xs }}>
          <BaseButton label={actionLabel} onPress={onAction} variant="secondary" compact />
        </View>
      ) : null}
    </View>
  );
}

export const AppEmptyState = EmptyState;

export function SearchEmptyState({
  query,
  entityLabel,
  onClear,
}: {
  query: string;
  entityLabel: string;
  onClear?: () => void;
}) {
  const { t } = useAppLocale();
  const { colors } = useAppTheme();
  return (
    <EmptyState
      icon={<Search size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
      title={`${t("No matching")} ${t(entityLabel)}`}
      description={query.trim() ? `"${query.trim()}"` : undefined}
      actionLabel={onClear ? t("Clear") : undefined}
      onAction={onClear}
    />
  );
}

export function ErrorState({
  title,
  message,
  onRetry,
  actionLabel,
  tone = "error",
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  actionLabel?: string;
  tone?: "error" | "warning" | "neutral" | "danger";
}) {
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();

  const resolvedTone = tone === "danger" ? "error" : tone;
  const fg =
    resolvedTone === "neutral"
      ? colors.textSecondary
      : resolvedTone === "warning"
        ? colors.warningText
        : colors.error;
  const softBg =
    resolvedTone === "neutral"
      ? colors.surfaceMuted
      : resolvedTone === "warning"
        ? colors.warningSoft
        : colors.errorSoft;

  const heading = title ?? t("Something went wrong.");

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.compactBox,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.xl,
          gap: spacing.sm,
        },
      ]}
    >
      <View style={[styles.iconBadge, { backgroundColor: softBg }]}>
        {resolvedTone === "neutral" ? (
          <ShieldAlert size={18} color={fg} strokeWidth={ICON_STROKE_WIDTH} />
        ) : resolvedTone === "warning" ? (
          <WifiOff size={18} color={fg} strokeWidth={ICON_STROKE_WIDTH} />
        ) : (
          <AlertTriangle size={18} color={fg} strokeWidth={ICON_STROKE_WIDTH} />
        )}
      </View>
      <AppText variant="rowTitle" align="center">
        {heading}
      </AppText>
      {message && message !== heading ? (
        <AppText variant="meta" tone="secondary" align="center">
          {message}
        </AppText>
      ) : null}
      {onRetry ? (
        <View style={{ marginTop: spacing.xs }}>
          <BaseButton
            label={actionLabel ?? t("Retry")}
            onPress={onRetry}
            variant="secondary"
            compact
            icon={<RefreshCw size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
      ) : null}
    </View>
  );
}

export const AppErrorState = ErrorState;

export function NetworkErrorState({ onRetry, offline = false }: { onRetry?: () => void; offline?: boolean }) {
  const { t } = useAppLocale();
  return (
    <ErrorState
      tone="warning"
      title={offline ? t("No internet connection.") : t("Couldn't connect. Try again.")}
      message={offline ? t("Offline") : t("Unable to reach Arclivo School Cloud. Check your connection and retry.")}
      onRetry={onRetry}
      actionLabel={t("Retry")}
    />
  );
}

export function ServerErrorState({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  const { t } = useAppLocale();
  const title = t("Something went wrong.");
  return (
    <ErrorState
      tone="error"
      title={title}
      message={message && message !== title ? message : undefined}
      onRetry={onRetry}
    />
  );
}

export function PermissionDeniedState({ message }: { message?: string }) {
  const { t } = useAppLocale();
  const title = t("You don't have access.");
  return (
    <ErrorState
      tone="neutral"
      title={title}
      message={message && message !== title ? message : undefined}
    />
  );
}

export function SessionRecoveryState({ onSignIn }: { onSignIn?: () => void }) {
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.compactBox,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.xl,
          gap: spacing.sm,
        },
      ]}
    >
      <View style={[styles.iconBadge, { backgroundColor: colors.warningSoft }]}>
        <Lock size={18} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />
      </View>
      <AppText variant="rowTitle" align="center">
        {t("Session expired. Sign in again.")}
      </AppText>
      {onSignIn ? (
        <View style={{ marginTop: spacing.xs }}>
          <BaseButton label={t("Sign in")} onPress={onSignIn} variant="primary" compact />
        </View>
      ) : null}
    </View>
  );
}

export function ApiQueryErrorState({
  error,
  onRetry,
  onSignIn,
}: {
  error: unknown;
  onRetry?: () => void;
  onSignIn?: () => void;
}) {
  const { t } = useAppLocale();
  if (isSessionAuthError(error)) {
    return <SessionRecoveryState onSignIn={onSignIn} />;
  }
  if (isPermissionDeniedError(error)) {
    return <PermissionDeniedState message={t("You don't have access.")} />;
  }
  if (error instanceof MobileApiError) {
    if (error.category === "offline") {
      return <NetworkErrorState offline onRetry={onRetry} />;
    }
    if (error.category === "unreachable" || error.category === "timeout") {
      return <NetworkErrorState onRetry={onRetry} />;
    }
    if (error.category === "server") {
      return <ServerErrorState onRetry={onRetry} message={t(toConciseErrorMessage(error))} />;
    }
  }
  return <ErrorState message={t(toConciseErrorMessage(error))} onRetry={onRetry} />;
}

export function OfflineBanner({
  isConnected = true,
  isMaintenance = false,
}: {
  isConnected?: boolean;
  isMaintenance?: boolean;
}) {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  if (isConnected && !isMaintenance) return null;

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: isMaintenance ? colors.errorSoft : colors.warningSoft,
          borderBottomColor: isMaintenance ? colors.error : colors.warning,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
        },
      ]}
    >
      {isMaintenance ? (
        <CloudOff size={15} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />
      ) : (
        <WifiOff size={15} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />
      )}
      <AppText
        variant="micro"
        color={isMaintenance ? colors.error : colors.warningText}
        style={{ flex: 1 }}
      >
        {isMaintenance ? t("Maintenance in progress") : t("No internet connection.")}
      </AppText>
    </View>
  );
}

export const NetworkStatusBanner = OfflineBanner;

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
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  if (pendingCount === 0 && conflictCount === 0 && !isSyncing) return null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpenQueue}
      style={[
        styles.syncRow,
        {
          backgroundColor: conflictCount > 0 ? colors.errorSoft : colors.accentSoft,
          borderColor: conflictCount > 0 ? colors.error : colors.accentBorder,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          minHeight: touchTargets.listRowMinHeight,
        },
      ]}
    >
      <View style={{ flex: 1 }}>
        <AppText variant="bodyMedium" color={conflictCount > 0 ? colors.error : colors.accent}>
          {isSyncing
            ? "Synchronizing drafts..."
            : conflictCount > 0
              ? `${conflictCount} conflict(s) require review`
              : `${pendingCount} draft(s) queued offline`}
        </AppText>
        <AppText variant="micro" tone="secondary" tabular>
          {lastSyncedAt ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}` : "Awaiting connection"}
        </AppText>
      </View>
      {onSyncNow && !isSyncing ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sync now"
          onPress={onSyncNow}
          style={[
            styles.syncButton,
            {
              minWidth: touchTargets.compactControlHeight,
              minHeight: touchTargets.compactControlHeight,
              backgroundColor: colors.accent,
              borderRadius: radius.md,
            },
          ]}
        >
          <RefreshCw size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  compactBox: {
    borderWidth: 1,
    alignItems: "center",
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  syncRow: {
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  syncButton: {
    alignItems: "center",
    justifyContent: "center",
  },
});
