import * as SecureStore from "expo-secure-store";
import {
  canQueueHostelDraft,
  hostelRecordSchema,
  hostelSessionSchema,
} from "@arclivo/operations/hostel";

export type HostelDraftSyncStatus =
  | "SAVED_LOCALLY"
  | "PENDING_SYNC"
  | "SYNCHRONIZED"
  | "SYNC_FAILED"
  | "REQUIRES_REVIEW";

export type HostelDraft = {
  scope: string;
  path: string;
  body: Record<string, unknown>;
  savedAt: string;
  status?: HostelDraftSyncStatus;
  errorMessage?: string;
  attempts?: number;
};

export interface HostelSyncHistoryEntry {
  at: string;
  summary: string;
  status: HostelDraftSyncStatus;
}

const prefix = "arclivo.hostel.draft.";
const metaKey = "arclivo.hostel.syncmeta.v1";
const slots = 20;
let writes = Promise.resolve();

export function validateHostelDraft(path: string, body: Record<string, unknown>) {
  if (path === "/api/v1/school/hostel/workspace/attendance") {
    hostelSessionSchema.parse(body);
  } else if (
    path === "/api/v1/school/hostel/workspace" &&
    canQueueHostelDraft(String(body.kind))
  ) {
    const record = hostelRecordSchema.parse(body);
    if (record.confidential || record.concernsAssignedWarden || record.attachments.length) {
      throw new Error("Confidential records and attachments require an online session.");
    }
  } else {
    throw new Error("This action requires an online authorized session.");
  }
}

export async function loadHostelDrafts(
  scope: string,
): Promise<{ slot: number; draft: HostelDraft }[]> {
  const result: { slot: number; draft: HostelDraft }[] = [];
  for (let slot = 0; slot < slots; slot++) {
    const raw = await SecureStore.getItemAsync(prefix + slot);
    if (!raw) continue;
    try {
      const draft = JSON.parse(raw) as HostelDraft;
      if (draft.scope === scope) {
        result.push({
          slot,
          draft: {
            ...draft,
            status: draft.status ?? "SAVED_LOCALLY",
          },
        });
      }
    } catch {
      await SecureStore.deleteItemAsync(prefix + slot);
    }
  }
  return result;
}

export async function saveHostelDraft(draft: HostelDraft) {
  validateHostelDraft(draft.path, draft.body);
  const enriched: HostelDraft = {
    ...draft,
    status: draft.status ?? "PENDING_SYNC",
    attempts: draft.attempts ?? 0,
  };
  const value = JSON.stringify(enriched);
  if (new TextEncoder().encode(value).length > 1900) {
    throw new Error(
      "This draft is too large for protected offline storage. Save online or shorten the notes.",
    );
  }
  const save = writes
    .catch(() => {})
    .then(async () => {
      for (let i = 0; i < slots; i++) {
        if (!(await SecureStore.getItemAsync(prefix + i))) {
          await SecureStore.setItemAsync(prefix + i, value, {
            keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
          });
          return;
        }
      }
      throw new Error("Offline draft storage is full. Synchronize or remove existing drafts.");
    });
  writes = save;
  return save;
}

export async function updateHostelDraftStatus(
  slot: number,
  status: HostelDraftSyncStatus,
  errorMessage?: string,
) {
  const raw = await SecureStore.getItemAsync(prefix + slot);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw) as HostelDraft;
    const updated: HostelDraft = {
      ...parsed,
      status,
      errorMessage,
      attempts: (parsed.attempts ?? 0) + 1,
    };
    await SecureStore.setItemAsync(prefix + slot, JSON.stringify(updated), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    // ignore malformed draft
  }
}

export async function loadHostelSyncMeta(scope: string): Promise<{
  lastSyncedAt: string | null;
  history: HostelSyncHistoryEntry[];
}> {
  try {
    const raw = await SecureStore.getItemAsync(`${metaKey}.${scope.slice(0, 64)}`);
    if (!raw) return { lastSyncedAt: null, history: [] };
    return JSON.parse(raw) as { lastSyncedAt: string | null; history: HostelSyncHistoryEntry[] };
  } catch {
    return { lastSyncedAt: null, history: [] };
  }
}

export async function recordHostelSyncHistory(
  scope: string,
  entry: HostelSyncHistoryEntry,
) {
  const current = await loadHostelSyncMeta(scope);
  const next = {
    lastSyncedAt: entry.status === "SYNCHRONIZED" ? entry.at : current.lastSyncedAt,
    history: [entry, ...current.history].slice(0, 10),
  };
  try {
    await SecureStore.setItemAsync(
      `${metaKey}.${scope.slice(0, 64)}`,
      JSON.stringify(next),
      { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY },
    );
  } catch {
    // ignore storage size overflow on non-critical history log
  }
}

export async function removeHostelDraft(slot: number) {
  await SecureStore.deleteItemAsync(prefix + slot);
}

export async function purgeHostelDrafts() {
  if (typeof SecureStore.deleteItemAsync !== "function") return;
  await writes.catch(() => {});
  await Promise.allSettled(
    Array.from({ length: slots }, (_, slot) => SecureStore.deleteItemAsync(prefix + slot)),
  );
}
