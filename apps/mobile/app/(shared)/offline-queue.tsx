import React, { useState } from "react";
import { Text, View } from "react-native";
import { RefreshCw, Trash2 } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { runOfflineSynchronization } from "@/offline/sync-engine";
import { AppEmptyState, OfflineSyncIndicator } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function OfflineQueueScreen() {
  const { colors } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const operations = useOfflineQueueStore((s) => s.operations);
  const lastSyncedAt = useOfflineQueueStore((s) => s.lastSuccessfulSyncAt);
  const isSyncing = useOfflineQueueStore((s) => s.isSyncing);
  const requeueOperation = useOfflineQueueStore((s) => s.requeueOperation);
  const cancelOperation = useOfflineQueueStore((s) => s.cancelOperation);
  const clearSynced = useOfflineQueueStore((s) => s.clearSyncedForUser);
  const [summary, setSummary] = useState<string | null>(null);

  const scopedOps = bootstrap
    ? operations.filter(
        (op) => op.userId === bootstrap.user.id && op.schoolId === bootstrap.school.id,
      )
    : [];

  const pendingCount = scopedOps.filter(
    (op) => op.status === "LOCAL_DRAFT" || op.status === "PENDING_SYNC",
  ).length;
  const conflictCount = scopedOps.filter((op) => op.status === "CONFLICT").length;

  const handleSync = async () => {
    const res = await runOfflineSynchronization((path, body) => mobileApi.post(path, body));
    setSummary(
      res.error
        ? res.error
        : `Attempted ${res.attempted} • Synced ${res.synced} • Conflicts ${res.conflicts} • Rejected ${res.rejected}`,
    );
  };

  return (
    <AppScreen header={<AppHeader title="Offline Drafts & Sync Queue" showBack />}>
      <OfflineSyncIndicator
        pendingCount={pendingCount}
        conflictCount={conflictCount}
        lastSyncedAt={lastSyncedAt}
        isSyncing={isSyncing}
        onSyncNow={handleSync}
      />

      {summary ? (
        <Text style={{ fontSize: 12, fontWeight: "600", color: colors.accent }}>{summary}</Text>
      ) : null}

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <AppButton
            label="Synchronize Now"
            onPress={handleSync}
            loading={isSyncing}
            icon={<RefreshCw size={15} color={colors.accentForeground} />}
          />
        </View>
        {bootstrap ? (
          <View style={{ flex: 1 }}>
            <AppButton
              label="Clear Synced"
              variant="secondary"
              onPress={() => clearSynced(bootstrap.user.id, bootstrap.school.id)}
              icon={<Trash2 size={15} color={colors.text} />}
            />
          </View>
        ) : null}
      </View>

      {scopedOps.length === 0 ? (
        <AppEmptyState
          title="No queued offline drafts"
          description="Only low-risk drafts (homework drafts and attendance drafts) are queued offline. Payments, approvals, and final submissions require a live connection."
        />
      ) : (
        scopedOps.map((op) => (
          <AppCard
            key={op.localOperationId}
            title={op.operationType === "HOMEWORK_DRAFT" ? "Homework Draft" : "Class Attendance Draft"}
            subtitle={`Status: ${op.status} • Expected v${op.expectedVersion}`}
          >
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
              Idempotency: {op.idempotencyKey}
            </Text>
            {op.lastError ? (
              <Text style={{ fontSize: 12, color: colors.danger }}>{op.lastError}</Text>
            ) : null}
            {op.status === "CONFLICT" ? (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Discard Local Draft"
                    variant="outline"
                    onPress={() => cancelOperation(op.localOperationId)}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label={`Retry v${op.serverVersion ?? op.expectedVersion}`}
                    onPress={() => requeueOperation(op.localOperationId, op.serverVersion)}
                  />
                </View>
              </View>
            ) : op.status === "LOCAL_DRAFT" || op.status === "REJECTED" ? (
              <AppButton
                label="Remove Draft"
                variant="secondary"
                onPress={() => cancelOperation(op.localOperationId)}
              />
            ) : null}
          </AppCard>
        ))
      )}
    </AppScreen>
  );
}
