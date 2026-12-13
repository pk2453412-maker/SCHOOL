import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createIdempotencyKey,
  type MobileSyncOperationRequest,
  type MobileSyncOperationState,
  type MobileSyncOperationType,
} from "@arclivo/api-client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface QueuedOfflineOperation {
  localOperationId: string;
  idempotencyKey: string;
  userId: string;
  schoolId: string;
  operationType: MobileSyncOperationType;
  resourceId: string;
  expectedVersion: number;
  clientCreatedAt: string;
  status: MobileSyncOperationState;
  payload: Record<string, unknown>;
  lastError?: string;
  serverVersion?: number;
  syncedAt?: string;
}

export interface OfflineQueueState {
  operations: QueuedOfflineOperation[];
  lastSuccessfulSyncAt: string | null;
  isSyncing: boolean;

  upsertDraftOperation: (input: {
    userId: string;
    schoolId: string;
    operationType: MobileSyncOperationType;
    resourceId: string;
    expectedVersion: number;
    payload: Record<string, unknown>;
    readyToSync?: boolean;
  }) => QueuedOfflineOperation;

  markSyncing: (localOperationIds: string[]) => void;
  applySyncOutcomes: (
    outcomes: Array<{
      localOperationId: string;
      status: "SYNCED" | "CONFLICT" | "REJECTED";
      serverVersion?: number;
      conflictReason?: string;
      rejectedReason?: string;
      syncedAt?: string;
    }>,
  ) => void;
  requeueOperation: (localOperationId: string, updatedVersion?: number) => void;
  cancelOperation: (localOperationId: string) => void;
  clearSyncedForUser: (userId: string, schoolId: string) => void;
  purgeAllOtherUsersOperations: (activeUserId: string) => void;
  purgeAllOperations: () => void;
  setSyncingFlag: (syncing: boolean) => void;
}

const memoryMap = new Map<string, string>();
const safeDraftStorage = {
  getItem: async (name: string) => {
    try {
      return await AsyncStorage.getItem(name);
    } catch {
      return memoryMap.get(name) ?? null;
    }
  },
  setItem: async (name: string, value: string) => {
    memoryMap.set(name, value);
    try {
      await AsyncStorage.setItem(name, value);
    } catch {
      // Test fallback
    }
  },
  removeItem: async (name: string) => {
    memoryMap.delete(name);
    try {
      await AsyncStorage.removeItem(name);
    } catch {
      // Test fallback
    }
  },
};

export function toSyncRequestEnvelope(op: QueuedOfflineOperation): MobileSyncOperationRequest {
  return {
    localOperationId: op.localOperationId,
    idempotencyKey: op.idempotencyKey,
    operationType: op.operationType,
    resourceId: op.resourceId,
    expectedVersion: op.expectedVersion,
    clientCreatedAt: op.clientCreatedAt,
    payload: op.payload,
  };
}

export const useOfflineQueueStore = create<OfflineQueueState>()(
  persist(
    (set, get) => ({
      operations: [],
      lastSuccessfulSyncAt: null,
      isSyncing: false,

      upsertDraftOperation: (input) => {
        const existingIndex = get().operations.findIndex(
          (op) =>
            op.userId === input.userId &&
            op.schoolId === input.schoolId &&
            op.operationType === input.operationType &&
            op.resourceId === input.resourceId &&
            (op.status === "LOCAL_DRAFT" || op.status === "PENDING_SYNC"),
        );

        const existing = existingIndex >= 0 ? get().operations[existingIndex] : null;
        const operation: QueuedOfflineOperation = existing
          ? {
              ...existing,
              payload: input.payload,
              expectedVersion: input.expectedVersion,
              status: input.readyToSync ? "PENDING_SYNC" : "LOCAL_DRAFT",
              // Preserve idempotency key for safe retries unless superseded
              idempotencyKey: existing.idempotencyKey,
            }
          : {
              localOperationId: createIdempotencyKey("loc"),
              idempotencyKey: createIdempotencyKey("sync"),
              userId: input.userId,
              schoolId: input.schoolId,
              operationType: input.operationType,
              resourceId: input.resourceId,
              expectedVersion: input.expectedVersion,
              clientCreatedAt: new Date().toISOString(),
              status: input.readyToSync ? "PENDING_SYNC" : "LOCAL_DRAFT",
              payload: input.payload,
            };

        set((state) => {
          const next = [...state.operations];
          if (existingIndex >= 0) {
            next[existingIndex] = operation;
          } else {
            next.unshift(operation);
          }
          return { operations: next.slice(0, 60) };
        });

        return operation;
      },

      markSyncing: (localOperationIds) =>
        set((state) => ({
          isSyncing: true,
          operations: state.operations.map((op) =>
            localOperationIds.includes(op.localOperationId)
              ? { ...op, status: "SYNCING", lastError: undefined }
              : op,
          ),
        })),

      applySyncOutcomes: (outcomes) =>
        set((state) => {
          const byId = new Map(outcomes.map((o) => [o.localOperationId, o]));
          const anySynced = outcomes.some((o) => o.status === "SYNCED");
          return {
            isSyncing: false,
            lastSuccessfulSyncAt: anySynced
              ? new Date().toISOString()
              : state.lastSuccessfulSyncAt,
            operations: state.operations.map((op) => {
              const match = byId.get(op.localOperationId);
              if (!match) return op;
              return {
                ...op,
                status: match.status,
                serverVersion: match.serverVersion,
                lastError: match.conflictReason ?? match.rejectedReason,
                syncedAt: match.syncedAt,
              };
            }),
          };
        }),

      requeueOperation: (localOperationId, updatedVersion) =>
        set((state) => ({
          operations: state.operations.map((op) =>
            op.localOperationId === localOperationId
              ? {
                  ...op,
                  status: "PENDING_SYNC",
                  expectedVersion: updatedVersion ?? op.expectedVersion,
                  idempotencyKey: createIdempotencyKey("sync"),
                  lastError: undefined,
                }
              : op,
          ),
        })),

      cancelOperation: (localOperationId) =>
        set((state) => ({
          operations: state.operations.map((op) =>
            op.localOperationId === localOperationId
              ? { ...op, status: "CANCELLED" }
              : op,
          ),
        })),

      clearSyncedForUser: (userId, schoolId) =>
        set((state) => ({
          operations: state.operations.filter(
            (op) =>
              !(
                op.userId === userId &&
                op.schoolId === schoolId &&
                (op.status === "SYNCED" || op.status === "CANCELLED")
              ),
          ),
        })),

      // Shared device protection (Section 50 & 55): never allow previous account drafts to sync after switch
      purgeAllOtherUsersOperations: (activeUserId) =>
        set((state) => ({
          operations: state.operations.filter((op) => op.userId === activeUserId),
        })),

      purgeAllOperations: () =>
        set({
          operations: [],
          isSyncing: false,
        }),

      setSyncingFlag: (isSyncing) => set({ isSyncing }),
    }),
    {
      name: "arclivo.mobile.offline_queue.v1",
      storage: createJSONStorage(() => safeDraftStorage),
      partialize: (state) => ({
        operations: state.operations.map((op) =>
          op.status === "SYNCING" ? { ...op, status: "PENDING_SYNC" as const } : op,
        ),
        lastSuccessfulSyncAt: state.lastSuccessfulSyncAt,
      }),
    },
  ),
);
