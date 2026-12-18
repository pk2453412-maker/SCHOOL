import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Wrench } from "lucide-react-native";
import { MOBILE_ENDPOINTS, type MobilePublicConfig } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
  ICON_STROKE_WIDTH,
  useAppTheme,
} from "@/design-system";
import { useOfflineQueueStore } from "@/stores/offline.store";

export default function MaintenanceScreen() {
  const router = useRouter();
  const { colors, spacing, radius } = useAppTheme();
  const { message } = useLocalSearchParams<{ message?: string }>();
  const pendingCount = useOfflineQueueStore(
    (s) => s.operations.filter((op) => op.status === "LOCAL_DRAFT" || op.status === "PENDING_SYNC").length,
  );
  const [checking, setChecking] = useState(false);

  const handleRetry = async () => {
    setChecking(true);
    try {
      const cfg = await mobileApi.get<MobilePublicConfig>(MOBILE_ENDPOINTS.config, { skipAuth: true });
      if (!cfg.maintenance.enabled) {
        router.replace("/");
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <AppScreen scrollable={false} maxWidth={440}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: spacing.md,
          paddingHorizontal: spacing.lg,
        }}
      >
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: radius.pill,
            backgroundColor: colors.warningSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Wrench size={24} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />
        </View>
        <AppText variant="sectionTitle" align="center">
          Scheduled Maintenance
        </AppText>
        <AppText variant="body" tone="secondary" align="center">
          {message ?? "Arclivo School Cloud is temporarily undergoing maintenance."}
        </AppText>
        {pendingCount > 0 ? (
          <AppText variant="micro" color={colors.accent} tabular align="center">
            Preserved local drafts: {pendingCount}
          </AppText>
        ) : null}
        <View style={{ width: "100%", maxWidth: 280, marginTop: spacing.xs }}>
          <AppButton
            label={checking ? "Checking..." : "Retry"}
            onPress={handleRetry}
            loading={checking}
          />
        </View>
      </View>
    </AppScreen>
  );
}
