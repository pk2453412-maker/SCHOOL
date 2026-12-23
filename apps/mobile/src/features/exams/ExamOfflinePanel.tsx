import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { AppButton, AppText, StatusIndicator, SurfaceGroup, useAppTheme } from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useExamStrings } from "./exams-locale";
import { loadExamDrafts, removeExamDraft, updateExamDraftStatus, type ExamOfflineDraft } from "./exams-offline";

export function ExamOfflinePanel({
  scope,
  revision,
  onSynced,
}: {
  scope: string;
  revision: number;
  onSynced: () => void;
}) {
  const { spacing } = useAppTheme();
  const strings = useExamStrings();
  const [drafts, setDrafts] = useState<Array<{ slot: number; draft: ExamOfflineDraft }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void loadExamDrafts(scope)
      .then((list) => {
        if (active) setDrafts(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [scope, revision]);

  async function syncDraft(entry: { slot: number; draft: ExamOfflineDraft }) {
    const { draft } = entry;
    const operationType =
      draft.actionType === "EXAM_ATTENDANCE_DRAFT"
        ? "EXAM_ATTENDANCE_DRAFT"
        : draft.actionType === "EXAM_MARKS_DRAFT"
          ? "EXAM_MARKS_DRAFT"
          : "EXAM_CONTROLLER_DRAFT";

    const opPayload =
      operationType === "EXAM_CONTROLLER_DRAFT"
        ? {
            examinationId: draft.examinationId ?? null,
            kind: draft.actionType === "EXAM_INCIDENT_DRAFT" ? "EXAM_INCIDENT" : "EXAM_TASK",
            title: draft.title,
            description: String(draft.payload.description ?? draft.title),
            priority: String(draft.payload.priority ?? "NORMAL"),
            data: draft.payload,
          }
        : draft.payload;

    try {
      const res = await mobileApi.post<{ results?: Array<{ status: string; message?: string }> }>(
        MOBILE_ENDPOINTS.sync,
        {
          deviceKeyId: "exam-mobile-device-v1",
          operations: [
            {
              localOperationId: draft.id,
              idempotencyKey: draft.idempotencyKey,
              operationType,
              resourceId: draft.examinationId ?? "00000000-0000-4000-8000-000000000001",
              expectedVersion: 1,
              clientCreatedAt: draft.savedAt,
              payload: opPayload,
            },
          ],
        },
      );
      const outcome = res.results?.[0];
      if (outcome && outcome.status !== "SYNCED") {
        await updateExamDraftStatus(
          entry.slot,
          outcome.status === "CONFLICT" ? "REQUIRES_REVIEW" : "SYNC_FAILED",
          outcome.message ?? "Server review required",
        );
      } else {
        await removeExamDraft(entry.slot);
      }
    } catch (e) {
      await updateExamDraftStatus(entry.slot, "SYNC_FAILED", toConciseErrorMessage(e));
      setError(toConciseErrorMessage(e));
    }
  }

  async function syncAll() {
    setBusy(true);
    setError("");
    for (const d of drafts) {
      await syncDraft(d);
    }
    const remaining = await loadExamDrafts(scope);
    setDrafts(remaining);
    setBusy(false);
    onSynced();
  }

  if (drafts.length === 0) return null;

  return (
    <SurfaceGroup style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <AppText variant="rowTitle">
          {strings.tr(`Offline Exam Drafts (${drafts.length})`, `ऑफलाइन परीक्षा मसौदे (${drafts.length})`)}
        </AppText>
        <StatusIndicator label={strings.tr("Pending Sync", "सिंक लंबित")} tone="warning" />
      </View>
      {error ? (
        <AppText variant="micro" color="error">
          {error}
        </AppText>
      ) : null}
      {drafts.map((entry) => (
        <View
          key={entry.draft.id}
          style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}
        >
          <View style={{ flex: 1 }}>
            <AppText variant="bodyMedium" numberOfLines={1}>
              {entry.draft.title}
            </AppText>
            <AppText variant="micro" tone="secondary" numberOfLines={1}>
              {entry.draft.status}
              {entry.draft.errorMessage ? ` · ${entry.draft.errorMessage}` : ""}
            </AppText>
          </View>
          <AppButton
            label={strings.tr("Discard", "हटाएँ")}
            compact
            variant="secondary"
            onPress={() => void removeExamDraft(entry.slot).then(() => loadExamDrafts(scope).then(setDrafts))}
          />
        </View>
      ))}
      <AppButton
        label={strings.tr("Sync Queued Drafts", "मसौदे सिंक करें")}
        loading={busy}
        onPress={() => void syncAll()}
      />
    </SurfaceGroup>
  );
}
