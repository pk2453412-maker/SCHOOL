import * as SecureStore from "expo-secure-store";
import { createIdempotencyKey } from "@arclivo/api-client";
import { isExamActionAllowedOffline } from "@arclivo/examinations/controller";

export type ExamDraftSyncStatus =
  | "SAVED_LOCALLY"
  | "PENDING_SYNC"
  | "SYNCHRONIZED"
  | "SYNC_FAILED"
  | "REQUIRES_REVIEW";

export interface ExamOfflineDraft {
  id: string;
  scope: string;
  actionType:
    | "EXAM_ATTENDANCE_DRAFT"
    | "EXAM_MARKS_DRAFT"
    | "TIMETABLE_PREP_DRAFT"
    | "ROOM_INSPECTION_NOTE"
    | "INVIGILATION_NOTE"
    | "EXAM_INCIDENT_DRAFT";
  examinationId?: string | null;
  title: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  savedAt: string;
  status: ExamDraftSyncStatus;
  errorMessage?: string;
}

const prefix = "arclivo.exam.draft.";
const slots = 20;
let queueLock = Promise.resolve();

export function assertExamOfflineActionAllowed(actionType: string, payload?: Record<string, unknown>): void {
  if (!isExamActionAllowedOffline(actionType)) {
    throw new Error(
      "Confidential approvals, question papers, marks locks, and result publishing require an authorized online connection.",
    );
  }
  if (payload?.confidentialPaper || payload?.approveResult || payload?.publishResult) {
    throw new Error("Restricted examination approvals cannot be queued offline.");
  }
}

export async function loadExamDrafts(scope: string): Promise<Array<{ slot: number; draft: ExamOfflineDraft }>> {
  const rows: Array<{ slot: number; draft: ExamOfflineDraft }> = [];
  for (let slot = 0; slot < slots; slot++) {
    const raw = await SecureStore.getItemAsync(prefix + slot);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as ExamOfflineDraft;
      if (parsed.scope === scope) {
        rows.push({ slot, draft: parsed });
      }
    } catch {
      // Ignore corrupt slot
    }
  }
  return rows;
}

export async function queueExamDraft(input: {
  scope: string;
  actionType: ExamOfflineDraft["actionType"];
  examinationId?: string | null;
  title: string;
  payload: Record<string, unknown>;
}): Promise<{ slot: number; draft: ExamOfflineDraft }> {
  assertExamOfflineActionAllowed(input.actionType, input.payload);
  let savedResult: { slot: number; draft: ExamOfflineDraft } | null = null;
  const op = queueLock.then(async () => {
    for (let slot = 0; slot < slots; slot++) {
      const existing = await SecureStore.getItemAsync(prefix + slot);
      if (!existing) {
        const draft: ExamOfflineDraft = {
          id: createIdempotencyKey("exdrft"),
          scope: input.scope,
          actionType: input.actionType,
          examinationId: input.examinationId ?? null,
          title: input.title,
          payload: input.payload,
          idempotencyKey: createIdempotencyKey("exidem"),
          savedAt: new Date().toISOString(),
          status: "PENDING_SYNC",
        };
        await SecureStore.setItemAsync(prefix + slot, JSON.stringify(draft));
        savedResult = { slot, draft };
        return;
      }
    }
    throw new Error("Offline examination draft storage is full (max 20 drafts). Sync pending drafts first.");
  });
  queueLock = op.catch(() => undefined);
  await op;
  if (!savedResult) throw new Error("Failed to store offline examination draft.");
  return savedResult;
}

export async function updateExamDraftStatus(
  slot: number,
  status: ExamDraftSyncStatus,
  errorMessage?: string,
): Promise<void> {
  const raw = await SecureStore.getItemAsync(prefix + slot);
  if (!raw) return;
  const parsed = JSON.parse(raw) as ExamOfflineDraft;
  parsed.status = status;
  parsed.errorMessage = errorMessage;
  await SecureStore.setItemAsync(prefix + slot, JSON.stringify(parsed));
}

export async function removeExamDraft(slot: number): Promise<void> {
  await SecureStore.deleteItemAsync(prefix + slot);
}
