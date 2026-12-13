import { beforeEach, describe, expect, it, vi } from "vitest";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { runOfflineSynchronization } from "@/offline/sync-engine";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { THREE_DEMO_SCHOOLS } from "@/features/demo/three-school-fixtures";

describe("offline draft queue, idempotency, and conflict resolution", () => {
  beforeEach(() => {
    useAuthStore.getState().resetAll();
    useOfflineQueueStore.getState().purgeAllOperations();
  });

  it("preserves idempotency key across local draft edits and syncs scoped operations cleanly", async () => {
    const school = THREE_DEMO_SCHOOLS.SUNRISE.bootstrap;
    useAuthStore.getState().setAccessToken("valid-access-token");
    useAuthStore.getState().setBootstrap(school);

    const store = useOfflineQueueStore.getState();
    const first = store.upsertDraftOperation({
      userId: school.user.id,
      schoolId: school.school.id,
      operationType: "TEACHER_ATTENDANCE_DRAFT",
      resourceId: "10000000-0000-4000-8000-000000000001",
      expectedVersion: 1,
      readyToSync: false,
      payload: { records: [{ studentId: "s1", status: "PRESENT" }] },
    });

    const updated = store.upsertDraftOperation({
      userId: school.user.id,
      schoolId: school.school.id,
      operationType: "TEACHER_ATTENDANCE_DRAFT",
      resourceId: "10000000-0000-4000-8000-000000000001",
      expectedVersion: 1,
      readyToSync: true,
      payload: { records: [{ studentId: "s1", status: "LATE" }] },
    });

    expect(updated.localOperationId).toBe(first.localOperationId);
    expect(updated.idempotencyKey).toBe(first.idempotencyKey);

    const postSync = vi.fn(async (path: string) => {
      expect(path).toBe(MOBILE_ENDPOINTS.sync);
      return {
        syncedAt: "2026-12-13T10:00:00.000Z",
        results: [
          {
            localOperationId: updated.localOperationId,
            idempotencyKey: updated.idempotencyKey,
            status: "SYNCED" as const,
            serverVersion: 2,
          },
        ],
      };
    });

    const outcome = await runOfflineSynchronization(postSync);
    expect(outcome).toEqual({ attempted: 1, synced: 1, conflicts: 0, rejected: 0 });
    expect(useOfflineQueueStore.getState().operations[0]?.status).toBe("SYNCED");
    expect(useOfflineQueueStore.getState().operations[0]?.serverVersion).toBe(2);
  });

  it("handles server version conflicts without overwriting newer server records and keeps pending drafts on network error", async () => {
    const school = THREE_DEMO_SCHOOLS.GVA.bootstrap;
    useAuthStore.getState().setAccessToken("valid-access-token");
    useAuthStore.getState().setBootstrap(school);

    const op = useOfflineQueueStore.getState().upsertDraftOperation({
      userId: school.user.id,
      schoolId: school.school.id,
      operationType: "HOMEWORK_DRAFT",
      resourceId: "20000000-0000-4000-8000-000000000002",
      expectedVersion: 1,
      readyToSync: true,
      payload: { responseText: "Draft revision" },
    });

    // Simulate network drop: stays PENDING_SYNC with error note
    const failingSync = vi.fn(async () => {
      throw new Error("Network timeout");
    });
    const dropOutcome = await runOfflineSynchronization(failingSync);
    expect(dropOutcome.attempted).toBe(1);
    expect(dropOutcome.error).toContain("Network timeout");
    expect(useOfflineQueueStore.getState().operations[0]?.status).toBe("PENDING_SYNC");

    // Simulate server conflict because another device submitted v3
    const conflictSync = vi.fn(async () => ({
      syncedAt: "2026-12-13T10:05:00.000Z",
      results: [
        {
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "CONFLICT" as const,
          serverVersion: 3,
          conflictReason: "Already submitted online",
        },
      ],
    }));

    const conflictOutcome = await runOfflineSynchronization(conflictSync);
    expect(conflictOutcome).toEqual({ attempted: 1, synced: 0, conflicts: 1, rejected: 0 });
    expect(useOfflineQueueStore.getState().operations[0]?.status).toBe("CONFLICT");
    expect(useOfflineQueueStore.getState().operations[0]?.lastError).toBe("Already submitted online");
  });
});
