"use client";

import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";

type Props = {
  initialData: {
    schoolName: string;
    schoolCode: string;
    policy: {
      accentColorHex: string;
      darkAccentColorHex: string;
      biometricLockAllowed: boolean;
      offlineDraftsEnabled: boolean;
      lowBandwidthDefault: boolean;
      pushNotificationsEnabled: boolean;
      defaultLanguage: "en" | "hi";
      enabledModulesJson: Record<string, boolean>;
    };
    aggregateDevices: Array<{ platform: string; isActive: boolean; count: number }>;
    pushDeliveryStats: Array<{ status: string; count: number }>;
  };
  canManage: boolean;
};

export function SchoolMobileSettingsPanel({ initialData, canManage }: Props) {
  const [policy, setPolicy] = useState(initialData.policy);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/v1/school/settings/mobile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(policy),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok || json.error) {
        throw new Error(json.error?.message ?? "Could not update mobile settings.");
      }
      setMessage("School mobile branding and feature policy saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {message ? <InlineAlert variant="success">{message}</InlineAlert> : null}
      {error ? <InlineAlert variant="error">{error}</InlineAlert> : null}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Registered school devices</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {initialData.aggregateDevices.length === 0 ? (
              <p className="text-muted-foreground">No mobile devices registered for this school yet.</p>
            ) : (
              initialData.aggregateDevices.map((d, idx) => (
                <div key={idx} className="flex items-center justify-between">
                  <span>{d.platform} ({d.isActive ? "Active" : "Revoked"})</span>
                  <Badge variant="secondary">{d.count}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Push delivery summary</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {initialData.pushDeliveryStats.length === 0 ? (
              <p className="text-muted-foreground">No mobile push deliveries recorded yet.</p>
            ) : (
              initialData.pushDeliveryStats.map((s, idx) => (
                <div key={idx} className="flex items-center justify-between">
                  <span>{s.status}</span>
                  <Badge variant="secondary">{s.count}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Branding, language & mobile policy</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1">
              <span className="font-medium">Light theme accent hex</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2"
                value={policy.accentColorHex}
                onChange={(e) => setPolicy((p) => ({ ...p, accentColorHex: e.target.value }))}
                disabled={!canManage || saving}
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium">Dark theme accent hex</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2"
                value={policy.darkAccentColorHex}
                onChange={(e) => setPolicy((p) => ({ ...p, darkAccentColorHex: e.target.value }))}
                disabled={!canManage || saving}
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium">Default mobile language</span>
              <select
                className="w-full rounded-md border bg-background px-3 py-2"
                value={policy.defaultLanguage}
                onChange={(e) => setPolicy((p) => ({ ...p, defaultLanguage: e.target.value as "en" | "hi" }))}
                disabled={!canManage || saving}
              >
                <option value="en">English (en)</option>
                <option value="hi">Hindi (hi)</option>
              </select>
            </label>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {[
              ["biometricLockAllowed", "Allow optional OS biometric app lock"],
              ["offlineDraftsEnabled", "Allow controlled offline drafts & sync"],
              ["lowBandwidthDefault", "Enable low-bandwidth mode by default"],
              ["pushNotificationsEnabled", "Enable mobile push notifications"],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(policy[key as keyof typeof policy])}
                  onChange={(e) =>
                    setPolicy((p) => ({ ...p, [key]: e.target.checked }))
                  }
                  disabled={!canManage || saving}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          {canManage ? (
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Save school mobile settings"}
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
