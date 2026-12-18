import React, { useState } from "react";
import { Switch, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  registerDeviceForPushNotifications,
  unregisterDevicePushNotifications,
} from "@/features/notifications/push-manager";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

interface NotificationPrefItem {
  channel: string;
  enabled: boolean;
}

export default function NotificationPreferencesScreen() {
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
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
      setPushMessage("Push notifications turned off for this device.");
    } finally {
      setPushBusy(false);
    }
  };

  const prefs = prefsQuery.data?.preferences ?? [];
  const schoolPushEnabled = Boolean(bootstrap?.capabilities.mobilePolicy.pushNotificationsEnabled);

  return (
    <AppScreen
      refreshing={prefsQuery.isRefetching}
      onRefresh={() => void prefsQuery.refetch()}
      header={<ScreenHeader title="Notification preferences" showBack />}
    >
      <Toast message={pushMessage} tone="info" onDismiss={() => setPushMessage(null)} />

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Device push" />
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <StatusIndicator
              label={schoolPushEnabled ? "Supported by school" : "Disabled by school"}
              tone={schoolPushEnabled ? "success" : "neutral"}
            />
          </View>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                label="Enable device"
                compact
                onPress={() => void handleEnablePush()}
                loading={pushBusy}
                icon={<BellRing size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            </View>
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label="Disable"
                compact
                onPress={() => void handleDisablePush()}
                disabled={pushBusy}
              />
            </View>
          </View>
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Channels" />
        {prefsQuery.isLoading ? (
          <ListSkeleton rows={3} />
        ) : prefsQuery.isError ? (
          <ApiQueryErrorState error={prefsQuery.error} onRetry={() => void prefsQuery.refetch()} />
        ) : prefs.length === 0 ? (
          <EmptyState title="No configurable channels" />
        ) : (
          <SurfaceGroup>
            {prefs.map((pref, idx) => (
              <ListRow
                key={pref.channel}
                title={pref.channel}
                trailing={
                  <Switch
                    value={pref.enabled}
                    onValueChange={(next) =>
                      togglePref.mutate({ channel: pref.channel, enabled: next })
                    }
                    accessibilityLabel={pref.channel}
                    trackColor={{ false: colors.borderStrong, true: colors.accent }}
                    thumbColor="#FFFFFF"
                  />
                }
                showDivider={idx < prefs.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
      </View>
    </AppScreen>
  );
}
