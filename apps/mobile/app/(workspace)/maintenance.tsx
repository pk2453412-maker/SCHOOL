import React, { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Wrench } from "lucide-react-native";
import { MOBILE_ENDPOINTS, type MobilePublicConfig } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { AppButton, AppCard, AppScreen } from "@/components/ui/primitives";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function MaintenanceScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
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
    <AppScreen>
      <View style={{ marginTop: 40, gap: 16 }}>
        <AppCard title="Scheduled Maintenance">
          <View style={{ alignItems: "center", paddingVertical: 12, gap: 10 }}>
            <Wrench size={36} color={colors.warning} />
            <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text, textAlign: "center" }}>
              Arclivo School Cloud is temporarily undergoing maintenance
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: "center", lineHeight: 20 }}>
              {message ?? "Please retry shortly. Your local unsent drafts are preserved safely on this device."}
            </Text>
          </View>
          {pendingCount > 0 ? (
            <Text style={{ fontSize: 12, fontWeight: "600", color: colors.accent }}>
              Preserved offline drafts on device: {pendingCount}
            </Text>
          ) : null}
          <AppButton label={checking ? "Checking status..." : "Check Availability"} onPress={handleRetry} loading={checking} />
        </AppCard>
      </View>
    </AppScreen>
  );
}
