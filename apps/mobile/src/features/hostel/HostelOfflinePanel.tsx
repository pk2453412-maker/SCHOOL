import React, { useEffect, useState } from "react";
import { View } from "react-native";
import {
  AppButton,
  AppText,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";
import { useHostelStrings } from "./hostel-locale";
import {
  loadHostelDrafts,
  loadHostelSyncMeta,
  recordHostelSyncHistory,
  removeHostelDraft,
  updateHostelDraftStatus,
  type HostelSyncHistoryEntry,
} from "./hostel-offline";

export function HostelOfflinePanel({
  scope,
  revision,
  onSynced,
}: {
  scope: string;
  revision: number;
  onSynced: () => void;
}) {
  const { spacing } = useAppTheme();
  const strings = useHostelStrings();
  const [drafts, setDrafts] = useState<Awaited<ReturnType<typeof loadHostelDrafts>>>([]);
  const [syncMeta, setSyncMeta] = useState<{
    lastSyncedAt: string | null;
    history: HostelSyncHistoryEntry[];
  }>({ lastSyncedAt: null, history: [] });
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = async () => {
    const [d, m] = await Promise.all([
      loadHostelDrafts(scope),
      loadHostelSyncMeta(scope),
    ]);
    setDrafts(d);
    setSyncMeta(m);
  };

  useEffect(() => {
    let current = true;
    void Promise.all([loadHostelDrafts(scope), loadHostelSyncMeta(scope)])
      .then(([d, m]) => {
        if (current) {
          setDrafts(d);
          setSyncMeta(m);
        }
      })
      .catch(() => {
        if (current) {
          setError(
            strings.tr(
              "Protected offline storage unavailable",
              "सुरक्षित ऑफलाइन संग्रह उपलब्ध नहीं",
            ),
          );
        }
      });
    return () => {
      current = false;
    };
  }, [scope, revision, strings]);

  async function syncEntry(entry: Awaited<ReturnType<typeof loadHostelDrafts>>[number]) {
    const auth = useAuthStore.getState();
    if (
      useAuthStore.getState().workspaceEpoch !== auth.workspaceEpoch ||
      useAuthStore.getState().bootstrap?.user.id !== auth.bootstrap?.user.id
    ) {
      throw new Error("Workspace changed. Reopen drafts in the original workspace.");
    }
    const label = String(entry.draft.body.kind ?? entry.draft.body.session ?? "Draft");
    try {
      await mobileApi.post(entry.draft.path, entry.draft.body);
      await removeHostelDraft(entry.slot);
      await recordHostelSyncHistory(scope, {
        at: new Date().toISOString(),
        summary: `${label} synced`,
        status: "SYNCHRONIZED",
      });
    } catch (err) {
      const msg = toConciseErrorMessage(err);
      const isConflict = /conflict|changed|locked/i.test(msg);
      const nextStatus = isConflict ? "REQUIRES_REVIEW" : "SYNC_FAILED";
      await updateHostelDraftStatus(entry.slot, nextStatus, msg);
      await recordHostelSyncHistory(scope, {
        at: new Date().toISOString(),
        summary: `${label}: ${msg}`,
        status: nextStatus,
      });
      throw err;
    }
  }

  async function syncAll() {
    setBusy(true);
    setError("");
    try {
      for (const entry of drafts) {
        await syncEntry(entry);
      }
      await reload();
      onSynced();
    } catch (e) {
      setError(toConciseErrorMessage(e));
      await reload();
    } finally {
      setBusy(false);
    }
  }

  if (!drafts.length && !error && !syncMeta.lastSyncedAt) return null;

  return (
    <SurfaceGroup>
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <AppText variant="bodyMedium">
            {strings.tr("Offline & Sync Queue", "ऑफलाइन व सिंक कतार")}: {drafts.length}
          </AppText>
          {syncMeta.lastSyncedAt ? (
            <AppText variant="micro" tone="secondary" tabular>
              {strings.tr("Last synced", "अंतिम सिंक")}: {new Date(syncMeta.lastSyncedAt).toLocaleTimeString()}
            </AppText>
          ) : null}
        </View>
        <AppText variant="micro" tone="secondary">
          {strings.tr(
            "Saved drafts remain separate from confirmed server records. Conflicts require review; approvals, outpasses, and handovers require online verification.",
            "सहेजे गए मसौदे पुष्ट सर्वर रिकॉर्ड से अलग रहते हैं। विवाद समीक्षा मांगते हैं; स्वीकृति, आउटपास व हैंडओवर के लिए ऑनलाइन सत्र आवश्यक है।",
          )}
        </AppText>
        {error ? (
          <AppText variant="micro" tone="error" accessibilityRole="alert">
            {error}
          </AppText>
        ) : null}

        {drafts.length > 0 ? (
          <AppButton
            label={
              busy
                ? strings.tr("Synchronizing...", "सिंक हो रहा है...")
                : strings.tr("Synchronize drafts", "मसौदे सिंक करें")
            }
            loading={busy}
            disabled={busy}
            onPress={() => void syncAll()}
          />
        ) : null}

        {drafts.map((e) => {
          const st = e.draft.status ?? "SAVED_LOCALLY";
          const stLabel =
            strings.offlineStatus[st] ?? st.replace(/_/g, " ");
          const tone =
            st === "REQUIRES_REVIEW"
              ? "warning"
              : st === "SYNC_FAILED"
                ? "error"
                : st === "SYNCHRONIZED"
                  ? "success"
                  : "info";

          return (
            <View
              key={e.slot}
              style={{
                gap: 6,
                paddingTop: spacing.xs,
                borderTopWidth: 1,
                borderTopColor: "rgba(128,128,128,0.16)",
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <AppText variant="meta" style={{ flex: 1 }}>
                  {e.draft.savedAt.slice(0, 19).replace("T", " ")} ·{" "}
                  {String(e.draft.body.kind ?? e.draft.body.session ?? "Draft")}
                </AppText>
                <StatusIndicator label={stLabel} tone={tone} showIcon={false} />
              </View>
              {e.draft.errorMessage ? (
                <AppText variant="micro" tone="error">
                  {e.draft.errorMessage}
                </AppText>
              ) : null}
              <View style={{ flexDirection: "row", gap: spacing.xs }}>
                <AppButton
                  compact
                  variant="secondary"
                  label={strings.actions.retry}
                  disabled={busy}
                  onPress={() => {
                    setBusy(true);
                    setError("");
                    void syncEntry(e)
                      .then(() => reload())
                      .then(() => onSynced())
                      .catch((err) => {
                        setError(toConciseErrorMessage(err));
                        return reload();
                      })
                      .finally(() => setBusy(false));
                  }}
                />
                <AppButton
                  compact
                  variant="outline"
                  label={strings.tr("Discard draft", "मसौदा हटाएँ")}
                  disabled={busy}
                  onPress={() => {
                    void removeHostelDraft(e.slot).then(() => reload());
                  }}
                />
              </View>
            </View>
          );
        })}

        {syncMeta.history.length > 0 ? (
          <View style={{ gap: 4 }}>
            <AppButton
              compact
              variant="ghost"
              label={
                showHistory
                  ? strings.tr("Hide sync log", "सिंक लॉग छुपाएँ")
                  : `${strings.tr("Sync history", "सिंक इतिहास")} (${syncMeta.history.length})`
              }
              onPress={() => setShowHistory((v) => !v)}
            />
            {showHistory
              ? syncMeta.history.map((h, idx) => (
                  <AppText key={`${h.at}-${idx}`} variant="micro" tone="secondary">
                    • {h.at.slice(11, 19)} — {h.summary}
                  </AppText>
                ))
              : null}
          </View>
        ) : null}
      </View>
    </SurfaceGroup>
  );
}
