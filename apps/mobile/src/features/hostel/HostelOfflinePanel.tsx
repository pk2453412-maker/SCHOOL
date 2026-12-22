import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { AppButton, AppText, SurfaceGroup } from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { loadHostelDrafts, removeHostelDraft } from "./hostel-offline";
export function HostelOfflinePanel({
  scope,
  revision,
  onSynced,
}: {
  scope: string;
  revision: number;
  onSynced: () => void;
}) {
  const { language } = useAppLocale();
  const [drafts, setDrafts] = useState<Awaited<ReturnType<typeof loadHostelDrafts>>>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const tr = (en: string, hi: string) => (language === "hi" ? hi : en);
  useEffect(() => {
    let current = true;
    void loadHostelDrafts(scope)
      .then((r) => {
        if (current) setDrafts(r);
      })
      .catch(() => {
        if (current)
          setError(tr("Protected offline storage unavailable", "सुरक्षित ऑफलाइन संग्रह उपलब्ध नहीं"));
      });
    return () => {
      current = false;
    };
  }, [scope, revision]);
  async function sync() {
    setBusy(true);
    setError("");
    const auth = useAuthStore.getState();
    try {
      for (const entry of drafts) {
        if (
          useAuthStore.getState().workspaceEpoch !== auth.workspaceEpoch ||
          useAuthStore.getState().bootstrap?.user.id !== auth.bootstrap?.user.id
        )
          throw new Error("Workspace changed. Reopen drafts in the original workspace.");
        await mobileApi.post(entry.draft.path, entry.draft.body);
        await removeHostelDraft(entry.slot);
      }
      setDrafts(await loadHostelDrafts(scope));
      onSynced();
    } catch (e) {
      setError(toConciseErrorMessage(e));
      setDrafts(await loadHostelDrafts(scope));
    } finally {
      setBusy(false);
    }
  }
  if (!drafts.length && !error) return null;
  return (
    <SurfaceGroup>
      <View style={{ padding: 16, gap: 10 }}>
        <AppText variant="bodyMedium">
          {tr("Pending offline drafts", "ऑफलाइन मसौदे बाकी")}: {drafts.length}
        </AppText>
        <AppText>
          {tr(
            "Drafts are not confirmed attendance. Conflicts remain for review; approvals and departures always require an online session.",
            "मसौदे पुष्ट उपस्थिति नहीं हैं। विवाद समीक्षा के लिए रहेंगे; स्वीकृति और प्रस्थान के लिए ऑनलाइन सत्र जरूरी है।",
          )}
        </AppText>
        {error && <AppText accessibilityRole="alert">{error}</AppText>}
        <AppButton
          label={tr("Synchronize drafts", "मसौदे सिंक करें")}
          disabled={busy}
          onPress={() => void sync()}
        />
        {drafts.map((e) => (
          <View key={e.slot} style={{ gap: 4 }}>
            <AppText>
              {e.draft.savedAt} · {String(e.draft.body.kind ?? e.draft.body.session ?? "")}
            </AppText>
            <AppButton
              label={tr("Discard draft", "मसौदा हटाएँ")}
              disabled={busy}
              onPress={() => {
                void removeHostelDraft(e.slot)
                  .then(() => loadHostelDrafts(scope))
                  .then(setDrafts);
              }}
            />
          </View>
        ))}
      </View>
    </SurfaceGroup>
  );
}
