import React, { useState } from "react";
import { View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Trash2 } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { runOfflineSynchronization } from "@/offline/sync-engine";
import {
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  OfflineSyncIndicator,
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
import { useOfflineQueueStore } from "@/stores/offline.store";

export default function OfflineQueueScreen() {
  const qc = useQueryClient();
  const { colors, spacing } = useAppTheme();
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
    if (res.synced > 0) {
      void qc.invalidateQueries({ queryKey: ["teacher-student-register"] });
      void qc.invalidateQueries({ queryKey: ["teacher-period-register"] });
      void qc.invalidateQueries({ queryKey: ["teacher-att-history"] });
      void qc.invalidateQueries({ queryKey: ["teacher-class-teacher"] });
      void qc.invalidateQueries({ queryKey: ["teacher-dashboard"] });
      void qc.invalidateQueries({ queryKey: ["teacher-tasks"] });
    }
    setSummary(
      res.error
        ? res.error
        : `Attempted ${res.attempted} · Synced ${res.synced} · Conflicts ${res.conflicts}`,
    );
  };

  return (
    <AppScreen header={<ScreenHeader title="Offline Queue" showBack />}>
      <Toast message={summary} tone="info" onDismiss={() => setSummary(null)} />

      <OfflineSyncIndicator
        pendingCount={pendingCount}
        conflictCount={conflictCount}
        lastSyncedAt={lastSyncedAt}
        isSyncing={isSyncing}
        onSyncNow={handleSync}
      />

      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <PrimaryButton
            label="Sync now"
            compact
            onPress={() => void handleSync()}
            loading={isSyncing}
            icon={<RefreshCw size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
        {bootstrap ? (
          <View style={{ flex: 1 }}>
            <SecondaryButton
              label="Clear synced"
              compact
              onPress={() => clearSynced(bootstrap.user.id, bootstrap.school.id)}
              icon={<Trash2 size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          </View>
        ) : null}
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Draft operations" />
        {scopedOps.length === 0 ? (
          <EmptyState
            title="No queued offline drafts"
            description="Drafts stay local until connectivity returns."
          />
        ) : (
          <SurfaceGroup>
            {scopedOps.map((op, idx) => (
              <View key={op.localOperationId}>
                <ListRow
                  title={op.operationType === "HOMEWORK_DRAFT" ? "Homework Draft" : "Attendance Draft"}
                  subtitle={`v${op.expectedVersion}${op.lastError ? ` · ${op.lastError}` : ""}`}
                  trailing={
                    <StatusIndicator
                      label={op.status}
                      tone={
                        op.status === "CONFLICT"
                          ? "warning"
                          : op.status === "REJECTED"
                            ? "error"
                            : "info"
                      }
                      showIcon={false}
                    />
                  }
                  showDivider={idx < scopedOps.length - 1}
                />
                {op.status === "CONFLICT" ? (
                  <View style={{ flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton
                        label="Discard"
                        compact
                        onPress={() => cancelOperation(op.localOperationId)}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <PrimaryButton
                        label={`Retry v${op.serverVersion ?? op.expectedVersion}`}
                        compact
                        onPress={() => requeueOperation(op.localOperationId, op.serverVersion)}
                      />
                    </View>
                  </View>
                ) : op.status === "LOCAL_DRAFT" || op.status === "REJECTED" ? (
                  <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                    <SecondaryButton
                      label="Remove draft"
                      compact
                      onPress={() => cancelOperation(op.localOperationId)}
                    />
                  </View>
                ) : null}
              </View>
            ))}
          </SurfaceGroup>
        )}
      </View>
    </AppScreen>
  );
}
