import React, { useState } from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { registerDeviceForPushNotifications, unregisterDevicePushNotifications } from "@/features/notifications/push-manager";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface NotificationPrefItem {
  channel: string;
  enabled: boolean;
}

export default function NotificationPreferencesScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [pushBusy, setPushBusy] = useState(false);

  const prefsQuery = useQuery({
    queryKey: ["notification-preferences", bootstrap?.school.id],
    queryFn: () =>
      mobileApi.get<{ preferences?: NotificationPrefItem[] }>(
        "/api/v1/school/notifications/preferences",
      ),
  });

  const togglePref = useMutation({
    mutationFn: (payload: { channel: string; enabled: boolean }) =>
      mobileApi.patch("/api/v1/school/notifications/preferences", payload),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["notification-preferences"] }),
  });

  const handleEnablePush = async () => {
    setPushBusy(true);
    setPushMessage(null);
    try {
      const res = await registerDeviceForPushNotifications();
      setPushMessage(res.message);
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    setPushMessage(null);
    try {
      await unregisterDevicePushNotifications();
      setPushMessage("Device push token unregistered from this account.");
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <AppScreen header={<AppHeader title="Notification Preferences" showBack />}>
      <AppCard
        title="Mobile Push Registration"
        subtitle="Expo Push / FCM / APNs token bound strictly to your verified device session."
      >
        <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
          School policy push support:{" "}
          {bootstrap?.capabilities.mobilePolicy.pushNotificationsEnabled ? "Enabled" : "Disabled by school"}
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <AppButton
              label="Register This Device"
              onPress={handleEnablePush}
              loading={pushBusy}
              icon={<BellRing size={15} color={colors.accentForeground} />}
            />
          </View>
          <View style={{ flex: 1 }}>
            <AppButton label="Unregister" variant="outline" onPress={handleDisablePush} disabled={pushBusy} />
          </View>
        </View>
        {pushMessage ? (
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.accent }}>{pushMessage}</Text>
        ) : null}
      </AppCard>

      <AppCard title="Channel Preferences">
        {prefsQuery.isLoading ? (
          <AppSkeleton lines={3} height={24} />
        ) : prefsQuery.isError ? (
          <AppErrorState message="Could not load channel settings." onRetry={() => void prefsQuery.refetch()} />
        ) : (
          <View style={{ gap: 10 }}>
            {(prefsQuery.data?.preferences ?? []).map((pref) => (
              <View
                key={pref.channel}
                style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
              >
                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>
                  {pref.channel}
                </Text>
                <AppButton
                  label={pref.enabled ? "Enabled" : "Disabled"}
                  variant={pref.enabled ? "primary" : "secondary"}
                  onPress={() => togglePref.mutate({ channel: pref.channel, enabled: !pref.enabled })}
                />
              </View>
            ))}
          </View>
        )}
      </AppCard>
    </AppScreen>
  );
}
