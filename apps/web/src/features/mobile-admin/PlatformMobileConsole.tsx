"use client";

import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";

type Policy = {
  id: string;
  platform: string;
  releaseChannel: string;
  apiVersion: string;
  minSupportedVersion: string;
  recommendedVersion: string;
  latestBuildNumber: number;
  maintenanceEnabled: boolean;
  maintenanceMessage: string | null;
};

type Props = {
  initialData: {
    policies: Policy[];
    aggregateDevices: Array<{ platform: string; isActive: boolean; count: number }>;
    securityEventsCount: number;
    pushInfrastructure: {
      provider: string;
      fcmConfigured: boolean;
      apnsConfigured: boolean;
    };
  };
  canManage: boolean;
};

export function PlatformMobileConsole({ initialData, canManage }: Props) {
  const [data, setData] = useState(initialData);
  const [platform, setPlatform] = useState<"ANDROID" | "IOS">("ANDROID");
  const [releaseChannel, setReleaseChannel] = useState<"development" | "preview" | "production">("production");
  const [minSupportedVersion, setMinSupportedVersion] = useState("0.1.0");
  const [recommendedVersion, setRecommendedVersion] = useState("0.1.0");
  const [latestBuildNumber, setLatestBuildNumber] = useState("1");
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function savePolicy() {
    setSaving(true);
    setStatusMessage(null);
    setError(null);
    try {
      const response = await fetch("/api/v1/platform/mobile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          platform,
          releaseChannel,
          apiVersion: "1.0",
          minSupportedVersion,
          recommendedVersion,
          latestBuildNumber: Number(latestBuildNumber) || 1,
          maintenanceEnabled,
          maintenanceMessage: maintenanceMessage.trim() || null,
          affectedServices: [],
        }),
      });
      const json = (await response.json()) as { data?: Policy; error?: { message: string } };
      if (!response.ok || json.error || !json.data) {
        throw new Error(json.error?.message ?? "Failed to update mobile release policy.");
      }
      const next = await fetch("/api/v1/platform/mobile").then((r) => r.json());
      if (next?.data) setData(next.data);
      setStatusMessage("Mobile release and maintenance policy updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save policy.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {statusMessage ? <InlineAlert variant="success">{statusMessage}</InlineAlert> : null}
      {error ? <InlineAlert variant="error">{error}</InlineAlert> : null}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="text-base">Push provider readiness</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span>Configured transport</span>
              <Badge variant="secondary">{data.pushInfrastructure.provider}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>FCM credentials</span>
              <Badge variant={data.pushInfrastructure.fcmConfigured ? "default" : "secondary"}>
                {data.pushInfrastructure.fcmConfigured ? "Configured" : "Not configured"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>APNs credentials</span>
              <Badge variant={data.pushInfrastructure.apnsConfigured ? "default" : "secondary"}>
                {data.pushInfrastructure.apnsConfigured ? "Configured" : "Not configured"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Aggregate device registrations</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {data.aggregateDevices.length === 0 ? (
              <p className="text-muted-foreground">No mobile device registrations recorded yet.</p>
            ) : (
              data.aggregateDevices.map((d, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span>{d.platform} ({d.isActive ? "Active" : "Revoked"})</span>
                  <span className="font-semibold">{d.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Security telemetry</CardTitle></CardHeader>
          <CardContent className="text-sm">
            <p className="text-2xl font-semibold">{data.securityEventsCount}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Aggregate refresh reuse, session revocation, and deep-link rejection events across tenants.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">App version & maintenance policy</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1">
              <span className="font-medium">Platform</span>
              <select
                className="w-full rounded-md border bg-background px-3 py-2"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as "ANDROID" | "IOS")}
                disabled={!canManage || saving}
              >
                <option value="ANDROID">Android</option>
                <option value="IOS">iOS</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium">Release channel</span>
              <select
                className="w-full rounded-md border bg-background px-3 py-2"
                value={releaseChannel}
                onChange={(e) => setReleaseChannel(e.target.value as "development" | "preview" | "production")}
                disabled={!canManage || saving}
              >
                <option value="production">Production</option>
                <option value="preview">Preview</option>
                <option value="development">Development</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium">Latest build number</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2"
                value={latestBuildNumber}
                onChange={(e) => setLatestBuildNumber(e.target.value)}
                disabled={!canManage || saving}
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium">Minimum supported version</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2"
                value={minSupportedVersion}
                onChange={(e) => setMinSupportedVersion(e.target.value)}
                disabled={!canManage || saving}
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium">Recommended version</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2"
                value={recommendedVersion}
                onChange={(e) => setRecommendedVersion(e.target.value)}
                disabled={!canManage || saving}
              />
            </label>
            <label className="flex items-center gap-2 pt-6">
              <input
                type="checkbox"
                checked={maintenanceEnabled}
                onChange={(e) => setMaintenanceEnabled(e.target.checked)}
                disabled={!canManage || saving}
              />
              <span className="font-medium">Maintenance mode enabled</span>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-medium">Maintenance banner notice</span>
            <input
              className="w-full rounded-md border bg-background px-3 py-2"
              placeholder="Optional public maintenance notice"
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              disabled={!canManage || saving}
            />
          </label>
          {canManage ? (
            <Button onClick={savePolicy} disabled={saving}>
              {saving ? "Saving policy..." : "Save release policy"}
            </Button>
          ) : null}

          <div className="pt-4 border-t space-y-2">
            <h3 className="font-semibold">Configured release channels</h3>
            {data.policies.length === 0 ? (
              <p className="text-muted-foreground">Default policy active (0.1.0, API v1.0).</p>
            ) : (
              data.policies.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-md border p-3">
                  <div>
                    <p className="font-medium">{p.platform} · {p.releaseChannel}</p>
                    <p className="text-xs text-muted-foreground">
                      Min {p.minSupportedVersion} · Recommended {p.recommendedVersion} · Build {p.latestBuildNumber}
                    </p>
                  </div>
                  <Badge variant={p.maintenanceEnabled ? "destructive" : "default"}>
                    {p.maintenanceEnabled ? "Maintenance" : "Healthy"}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
