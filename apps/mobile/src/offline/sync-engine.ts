import { MOBILE_ENDPOINTS, type MobileSyncOperationOutcome } from "@arclivo/api-client";
import { getOrCreateDeviceKeyId } from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import { toSyncRequestEnvelope, useOfflineQueueStore } from "@/stores/offline.store";

export interface SyncBatchResponse {
  results: MobileSyncOperationOutcome[];
  syncedAt: string;
}

export async function runOfflineSynchronization(
  postSync: (path: string, body: unknown) => Promise<SyncBatchResponse>,
): Promise<{
  attempted: number;
  synced: number;
  conflicts: number;
  rejected: number;
  error?: string;
}> {
  const authState = useAuthStore.getState();
  const userId = authState.bootstrap?.user.id;
  const schoolId = authState.bootstrap?.school.id;

  if (!userId || !schoolId || !authState.accessToken) {
    return {
      attempted: 0,
      synced: 0,
      conflicts: 0,
      rejected: 0,
      error: "Authentication is required before synchronizing offline operations.",
    };
  }

  const queueStore = useOfflineQueueStore.getState();
  if (queueStore.isSyncing) {
    return { attempted: 0, synced: 0, conflicts: 0, rejected: 0 };
  }

  // Strictly match current userId & schoolId — never sync operations from another account/school
  const pending = queueStore.operations
    .filter(
      (op) =>
        op.userId === userId &&
        op.schoolId === schoolId &&
        op.status === "PENDING_SYNC",
    )
    .slice(0, 25);

  if (pending.length === 0) {
    return { attempted: 0, synced: 0, conflicts: 0, rejected: 0 };
  }

  const ids = pending.map((op) => op.localOperationId);
  queueStore.markSyncing(ids);

  try {
    const deviceKeyId = await getOrCreateDeviceKeyId();
    const response = await postSync(MOBILE_ENDPOINTS.sync, {
      deviceKeyId,
      operations: pending.map(toSyncRequestEnvelope),
    });

    const mapped = response.results.map((r) => ({
      localOperationId: r.localOperationId,
      status: r.status === "SYNCED" ? ("SYNCED" as const) : r.status === "CONFLICT" ? ("CONFLICT" as const) : ("REJECTED" as const),
      serverVersion: r.serverVersion ?? undefined,
      conflictReason: r.conflictReason ?? (r.status === "CONFLICT" ? r.message : undefined),
      rejectedReason: r.rejectedReason ?? (r.status === "REJECTED" ? r.message : undefined),
      syncedAt: r.syncedAt ?? response.syncedAt,
    }));

    queueStore.applySyncOutcomes(mapped);

    return {
      attempted: pending.length,
      synced: mapped.filter((m) => m.status === "SYNCED").length,
      conflicts: mapped.filter((m) => m.status === "CONFLICT").length,
      rejected: mapped.filter((m) => m.status === "REJECTED").length,
    };
  } catch (err) {
    // Revert SYNCING -> PENDING_SYNC on network/maintenance interruption
    queueStore.applySyncOutcomes([]);
    queueStore.setSyncingFlag(false);
    useOfflineQueueStore.setState((state) => ({
      operations: state.operations.map((op) =>
        ids.includes(op.localOperationId) && op.status === "SYNCING"
          ? {
              ...op,
              status: "PENDING_SYNC",
              lastError: err instanceof Error ? err.message : "Sync postponed due to network error.",
            }
          : op,
      ),
    }));
    return {
      attempted: pending.length,
      synced: 0,
      conflicts: 0,
      rejected: 0,
      error: err instanceof Error ? err.message : "Sync failed.",
    };
  }
}
