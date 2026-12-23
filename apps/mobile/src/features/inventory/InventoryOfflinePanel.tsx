import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { AppButton, AppText, StatusIndicator, SurfaceGroup, useAppTheme } from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useInventoryStrings } from "./inventory-locale";
import {
  loadInventoryDrafts,
  removeInventoryDraft,
  updateInventoryDraftStatus,
  type InventoryOfflineDraft,
} from "./inventory-offline";

export function InventoryOfflinePanel({
  scope,
  revision,
  onSynced,
}: {
  scope: string;
  revision: number;
  onSynced: () => void;
}) {
  const { spacing } = useAppTheme();
  const strings = useInventoryStrings();
  const [drafts, setDrafts] = useState<Array<{ slot: number; draft: InventoryOfflineDraft }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void loadInventoryDrafts(scope)
      .then((list) => {
        if (active) setDrafts(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [scope, revision]);

  async function syncOne(entry: { slot: number; draft: InventoryOfflineDraft }) {
    const d = entry.draft;
    try {
      const res = await mobileApi.post<{ results?: Array<{ status: string; message?: string }> }>(
        MOBILE_ENDPOINTS.sync,
        {
          deviceKeyId: "inventory-mobile-device-v1",
          operations: [
            {
              localOperationId: d.id,
              idempotencyKey: d.idempotencyKey,
              operationType: d.operationType,
              resourceId: d.resourceId,
              expectedVersion: 1,
              clientCreatedAt: d.savedAt,
              payload: d.payload,
            },
          ],
        },
      );
      const outcome = res.results?.[0];
      if (outcome && outcome.status !== "SYNCED") {
        await updateInventoryDraftStatus(
          entry.slot,
          outcome.status === "CONFLICT" ? "REQUIRES_REVIEW" : "SYNC_FAILED",
          outcome.message ?? "Server review required",
        );
      } else {
        await removeInventoryDraft(entry.slot);
      }
    } catch (e) {
      await updateInventoryDraftStatus(entry.slot, "SYNC_FAILED", toConciseErrorMessage(e));
      setError(toConciseErrorMessage(e));
    }
  }

  async function syncAll() {
    setBusy(true);
    setError("");
    for (const d of drafts) {
      await syncOne(d);
    }
    setDrafts(await loadInventoryDrafts(scope));
    setBusy(false);
    onSynced();
  }

  if (drafts.length === 0) return null;

  return (
    <SurfaceGroup style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <AppText variant="rowTitle">
          {strings.tr(`Offline Stock Drafts (${drafts.length})`, `ऑफलाइन स्टॉक मसौदे (${drafts.length})`)}
        </AppText>
        <StatusIndicator label={strings.tr("Pending Sync", "सिंक लंबित")} tone="warning" />
      </View>
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {drafts.map((entry) => (
        <View key={entry.draft.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <AppText variant="bodyMedium" numberOfLines={1}>{entry.draft.title}</AppText>
            <AppText variant="micro" tone="secondary" numberOfLines={1}>
              {entry.draft.status}{entry.draft.errorMessage ? ` · ${entry.draft.errorMessage}` : ""}
            </AppText>
          </View>
          <AppButton
            label={strings.tr("Discard", "हटाएँ")}
            compact
            variant="secondary"
            onPress={() => void removeInventoryDraft(entry.slot).then(() => loadInventoryDrafts(scope).then(setDrafts))}
          />
        </View>
      ))}
      <AppButton label={strings.tr("Sync Queued Drafts", "मसौदे सिंक करें")} loading={busy} onPress={() => void syncAll()} />
    </SurfaceGroup>
  );
}
