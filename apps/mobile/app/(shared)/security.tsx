import React, { useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, Smartphone, Trash2 } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { clearTemporaryPrivateDocuments } from "@/storage/file-manager";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface ActiveSessionRow {
  id: string;
  deviceType: string;
  deviceName: string | null;
  lastSeenAt: string | null;
  expiresAt: string;
  isCurrent: boolean;
}

export default function AccountSecurityScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const [busyAll, setBusyAll] = useState(false);

  const sessionsQuery = useQuery({
    queryKey: ["security-sessions", bootstrap?.user.id],
    queryFn: () => mobileApi.get<{ sessions: ActiveSessionRow[] }>(MOBILE_ENDPOINTS.sessions),
  });

  const revokeOne = useMutation({
    mutationFn: (sessionId: string) =>
      mobileApi.del(MOBILE_ENDPOINTS.sessions, { sessionId }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["security-sessions"] }),
  });

  const handleLogoutAllDevices = async () => {
    setBusyAll(true);
    try {
      await performSecureLogout({
        allDevices: true,
        clearTemporaryFiles: clearTemporaryPrivateDocuments,
      });
      router.replace("/(auth)/school-select");
    } finally {
      setBusyAll(false);
    }
  };

  return (
    <AppScreen header={<AppHeader title="Account Security & Devices" showBack />}>
      <AppCard
        title="Protection Summary"
        subtitle={`Account: ${bootstrap?.user.fullName ?? "Active user"}`}
      >
        <Text style={{ fontSize: 13, color: colors.textSecondary }}>
          Two-Factor Auth: {bootstrap?.user.twoFactorVerified ? "Verified for session" : "Standard session"}
        </Text>
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          Access tokens stay in memory only; rotated refresh credentials are locked in OS SecureStore.
        </Text>
      </AppCard>

      <AppCard title="Active Device Sessions" subtitle="Revoke unrecognized mobile or web sessions immediately.">
        {sessionsQuery.isLoading ? (
          <AppSkeleton lines={4} height={40} />
        ) : sessionsQuery.isError ? (
          <AppErrorState message="Could not load active device sessions." onRetry={() => void sessionsQuery.refetch()} />
        ) : (
          <View style={{ gap: 10 }}>
            {(sessionsQuery.data?.sessions ?? []).map((sess) => (
              <View
                key={sess.id}
                style={{
                  borderWidth: 1,
                  borderColor: sess.isCurrent ? colors.accent : colors.border,
                  borderRadius: 10,
                  padding: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                  <Smartphone size={18} color={sess.isCurrent ? colors.accent : colors.textSecondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>
                      {sess.deviceName || sess.deviceType} {sess.isCurrent ? "(Current)" : ""}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                      Expires: {new Date(sess.expiresAt).toLocaleString()}
                    </Text>
                  </View>
                </View>
                {!sess.isCurrent ? (
                  <AppButton
                    label="Revoke"
                    variant="outline"
                    onPress={() => revokeOne.mutate(sess.id)}
                    icon={<Trash2 size={14} color={colors.accent} />}
                  />
                ) : null}
              </View>
            ))}
          </View>
        )}
      </AppCard>

      <AppButton
        label={busyAll ? "Revoking all devices..." : "Sign Out From All Devices"}
        variant="danger"
        loading={busyAll}
        onPress={handleLogoutAllDevices}
        icon={<ShieldAlert size={16} color="#FFFFFF" />}
      />
    </AppScreen>
  );
}
