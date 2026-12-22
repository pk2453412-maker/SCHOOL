import React from "react";
import { View } from "react-native";
import { WifiOff, RefreshCw, AlertTriangle } from "lucide-react-native";
import { AppText, BaseButton, useAppTheme } from "@/design-system";
import { useTransportLocale } from "./transport-locale";

export function TransportOfflineBanner({
  isOffline,
  lastSyncedAt,
  queuedDraftCount = 0,
  hasStaleGps = false,
  onSyncNow,
  syncing = false,
}: {
  isOffline: boolean;
  lastSyncedAt?: string | null;
  queuedDraftCount?: number;
  hasStaleGps?: boolean;
  onSyncNow?: () => void;
  syncing?: boolean;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useTransportLocale();

  if (!isOffline && queuedDraftCount === 0 && !hasStaleGps) {
    return null;
  }

  return (
    <View
      accessibilityRole="alert"
      style={{
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: isOffline ? colors.error : colors.warningText,
        backgroundColor: isOffline ? colors.errorSoft : colors.warningSoft,
        padding: spacing.md,
        gap: 6,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1, minWidth: 180 }}>
          {isOffline ? (
            <WifiOff size={16} color={colors.error} />
          ) : (
            <AlertTriangle size={16} color={colors.warningText} />
          )}
          <AppText variant="bodyMedium" color={colors.textPrimary} style={{ flexShrink: 1 }}>
            {isOffline
              ? t("Offline Draft Mode")
              : hasStaleGps
                ? t("GPS Telemetry Notice")
                : t("Queued offline drafts")}
          </AppText>
        </View>
        {onSyncNow && !isOffline && queuedDraftCount > 0 ? (
          <BaseButton
            label={syncing ? t("Saving") : `${t("Retry")} (${queuedDraftCount})`}
            onPress={onSyncNow}
            compact
            icon={<RefreshCw size={14} color="#FFFFFF" />}
          />
        ) : null}
      </View>

      <AppText variant="micro" tone="secondary">
        {[
          lastSyncedAt ? `${t("Last synced")}: ${new Date(lastSyncedAt).toLocaleString()}` : null,
          queuedDraftCount > 0 ? `${t("Queued offline drafts")}: ${queuedDraftCount}` : null,
          hasStaleGps
            ? t("Do not mark live tracking active or handover verified while GPS/network data is stale.")
            : null,
        ]
          .filter(Boolean)
          .join(" • ")}
      </AppText>
    </View>
  );
}
