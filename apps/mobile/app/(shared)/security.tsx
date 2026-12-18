import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, ShieldCheck, Smartphone, Trash2 } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { clearTemporaryPrivateDocuments } from "@/storage/file-manager";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  ConfirmationDialog,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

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
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const [busyAll, setBusyAll] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<ActiveSessionRow | null>(null);
  const [confirmAllOpen, setConfirmAllOpen] = useState(false);

  const sessionsQuery = useQuery({
    queryKey: ["security-sessions", bootstrap?.user.id],
    queryFn: () => mobileApi.get<{ sessions: ActiveSessionRow[] }>(MOBILE_ENDPOINTS.sessions),
  });

  const revokeOne = useMutation({
    mutationFn: (sessionId: string) => mobileApi.del(MOBILE_ENDPOINTS.sessions, { sessionId }),
    onSuccess: () => {
      setRevokeTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["security-sessions"] });
    },
  });

  const handleLogoutAllDevices = async () => {
    setBusyAll(true);
    try {
      await performSecureLogout({
        allDevices: true,
        clearTemporaryFiles: clearTemporaryPrivateDocuments,
      });
      setConfirmAllOpen(false);
      router.replace("/(auth)/school-select");
    } finally {
      setBusyAll(false);
    }
  };

  const sessions = sessionsQuery.data?.sessions ?? [];

  return (
    <AppScreen
      refreshing={sessionsQuery.isRefetching}
      onRefresh={() => void sessionsQuery.refetch()}
      header={<ScreenHeader title="Security" showBack />}
    >
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Protection" />
        <SurfaceGroup>
          <ListRow
            title={bootstrap?.user.fullName ?? "Active user"}
            subtitle={bootstrap?.school.name}
            trailing={
              <StatusIndicator
                label={bootstrap?.user.twoFactorVerified ? "2FA Verified" : "Standard"}
                tone={bootstrap?.user.twoFactorVerified ? "success" : "info"}
              />
            }
            leading={<ShieldCheck size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
            showDivider={false}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Active devices" />
        {sessionsQuery.isLoading ? (
          <ListSkeleton rows={3} />
        ) : sessionsQuery.isError ? (
          <ApiQueryErrorState error={sessionsQuery.error} onRetry={() => void sessionsQuery.refetch()} />
        ) : (
          <SurfaceGroup>
            {sessions.map((sess, idx) => (
              <ListRow
                key={sess.id}
                title={sess.deviceName || sess.deviceType}
                subtitle={`Expires ${new Date(sess.expiresAt).toLocaleDateString()}`}
                leading={
                  <Smartphone
                    size={18}
                    color={sess.isCurrent ? colors.accent : colors.textSecondary}
                    strokeWidth={ICON_STROKE_WIDTH}
                  />
                }
                trailing={
                  sess.isCurrent ? (
                    <StatusIndicator label="Current" tone="accent" showIcon={false} />
                  ) : (
                    <SecondaryButton
                      label="Revoke"
                      compact
                      onPress={() => setRevokeTarget(sess)}
                      icon={<Trash2 size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                    />
                  )
                }
                showDivider={idx < sessions.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
      </View>

      <AppButton
        label="Sign out all devices"
        variant="danger"
        loading={busyAll}
        onPress={() => setConfirmAllOpen(true)}
        icon={<ShieldAlert size={16} color={colors.errorForeground} strokeWidth={ICON_STROKE_WIDTH} />}
      />

      <ConfirmationDialog
        visible={Boolean(revokeTarget)}
        title="Revoke device session?"
        message={revokeTarget ? `Sign out ${revokeTarget.deviceName || revokeTarget.deviceType}.` : ""}
        confirmLabel="Revoke"
        destructive
        busy={revokeOne.isPending}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={() => {
          if (revokeTarget) revokeOne.mutate(revokeTarget.id);
        }}
      />

      <ConfirmationDialog
        visible={confirmAllOpen}
        title="Sign out from all devices?"
        message="This revokes your active session everywhere and returns this device to sign-in."
        confirmLabel="Sign out all"
        destructive
        busy={busyAll}
        onCancel={() => setConfirmAllOpen(false)}
        onConfirm={() => void handleLogoutAllDevices()}
      />
    </AppScreen>
  );
}
