import * as SecureStore from "expo-secure-store";
import { createIdempotencyKey } from "@arclivo/api-client";
import { isInventoryActionAllowedOffline } from "@arclivo/operations/inventory";

export type InventoryDraftSyncStatus =
  | "SAVED_LOCALLY"
  | "PENDING_SYNC"
  | "SYNCHRONIZED"
  | "SYNC_FAILED"
  | "REQUIRES_REVIEW";

export interface InventoryOfflineDraft {
  id: string;
  scope: string;
  operationType: "INVENTORY_COUNT_DRAFT" | "INVENTORY_MAINTENANCE_DRAFT" | "INVENTORY_MANAGER_DRAFT";
  resourceId: string;
  title: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  savedAt: string;
  status: InventoryDraftSyncStatus;
  errorMessage?: string;
}

const prefix = "arclivo.inv.draft.";
const slots = 20;
let lock = Promise.resolve();

export function assertInventoryOfflineActionAllowed(actionType: string): void {
  if (!isInventoryActionAllowedOffline(actionType)) {
    throw new Error(
      "Financial purchase approvals, stock write-offs, and final ledger postings require an authorized online connection.",
    );
  }
}

export async function loadInventoryDrafts(scope: string): Promise<Array<{ slot: number; draft: InventoryOfflineDraft }>> {
  const out: Array<{ slot: number; draft: InventoryOfflineDraft }> = [];
  for (let s = 0; s < slots; s++) {
    const raw = await SecureStore.getItemAsync(prefix + s);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as InventoryOfflineDraft;
      if (parsed.scope === scope) out.push({ slot: s, draft: parsed });
    } catch {
      // Ignore corrupt entry
    }
  }
  return out;
}

export async function queueInventoryDraft(input: {
  scope: string;
  operationType: InventoryOfflineDraft["operationType"];
  resourceId: string;
  title: string;
  payload: Record<string, unknown>;
}): Promise<{ slot: number; draft: InventoryOfflineDraft }> {
  assertInventoryOfflineActionAllowed(input.operationType);
  let saved: { slot: number; draft: InventoryOfflineDraft } | null = null;
  const run = lock.then(async () => {
    for (let s = 0; s < slots; s++) {
      if (!(await SecureStore.getItemAsync(prefix + s))) {
        const draft: InventoryOfflineDraft = {
          id: createIdempotencyKey("invdrft"),
          scope: input.scope,
          operationType: input.operationType,
          resourceId: input.resourceId,
          title: input.title,
          payload: input.payload,
          idempotencyKey: createIdempotencyKey("invidem"),
          savedAt: new Date().toISOString(),
          status: "PENDING_SYNC",
        };
        await SecureStore.setItemAsync(prefix + s, JSON.stringify(draft));
        saved = { slot: s, draft };
        return;
      }
    }
    throw new Error("Offline inventory draft queue full (max 20). Sync pending observations first.");
  });
  lock = run.catch(() => undefined);
  await run;
  if (!saved) throw new Error("Failed to queue inventory draft.");
  return saved;
}

export async function updateInventoryDraftStatus(
  slot: number,
  status: InventoryDraftSyncStatus,
  errorMessage?: string,
): Promise<void> {
  const raw = await SecureStore.getItemAsync(prefix + slot);
  if (!raw) return;
  const parsed = JSON.parse(raw) as InventoryOfflineDraft;
  parsed.status = status;
  parsed.errorMessage = errorMessage;
  await SecureStore.setItemAsync(prefix + slot, JSON.stringify(parsed));
}

export async function removeInventoryDraft(slot: number): Promise<void> {
  await SecureStore.deleteItemAsync(prefix + slot);
}
