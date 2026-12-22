import * as SecureStore from "expo-secure-store";
import {
  canQueueHostelDraft,
  hostelSessionSchema,
  hostelRecordSchema,
} from "@arclivo/operations/hostel";
export type HostelDraft = {
  scope: string;
  path: string;
  body: Record<string, unknown>;
  savedAt: string;
};
const prefix = "arclivo.hostel.draft.";
const slots = 20;
let writes = Promise.resolve();
export function validateHostelDraft(path: string, body: Record<string, unknown>) {
  if (path === "/api/v1/school/hostel/workspace/attendance") hostelSessionSchema.parse(body);
  else if (path === "/api/v1/school/hostel/workspace" && canQueueHostelDraft(String(body.kind))) {
    const record = hostelRecordSchema.parse(body);
    if (record.confidential || record.concernsAssignedWarden || record.attachments.length)
      throw new Error("Confidential records and attachments require an online session.");
  } else throw new Error("This action requires an online authorized session.");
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
      if (draft.scope === scope) result.push({ slot, draft });
    } catch {
      await SecureStore.deleteItemAsync(prefix + slot);
    }
  }
  return result;
}
export async function saveHostelDraft(draft: HostelDraft) {
  validateHostelDraft(draft.path, draft.body);
  const value = JSON.stringify(draft);
  if (new TextEncoder().encode(value).length > 1900)
    throw new Error(
      "This draft is too large for protected offline storage. Save online or shorten the notes.",
    );
  const save = writes
    .catch(() => {})
    .then(async () => {
      for (let i = 0; i < slots; i++)
        if (!(await SecureStore.getItemAsync(prefix + i))) {
          await SecureStore.setItemAsync(prefix + i, value, {
            keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
          });
          return;
        }
      throw new Error("Offline draft storage is full. Synchronize or remove existing drafts.");
    });
  writes = save;
  return save;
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
