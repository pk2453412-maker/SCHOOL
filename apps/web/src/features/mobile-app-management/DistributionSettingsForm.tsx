"use client";

import { useState, type FormEvent } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@arclivo/ui";

export interface DistributionSettings {
  publicDownloadsEnabled: boolean;
  poweredByEnabled: boolean;
  privacyPolicyUrl: string | null;
  termsUrl: string | null;
  minimumSupportedVersionCode: number;
  requireLatest: boolean;
}

export function DistributionSettingsForm({ applicationId, settings }: { applicationId: string; settings: DistributionSettings }) {
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setStatus("");
    void fetch(`/api/v1/platform/mobile-apps/${applicationId}/distribution`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        publicDownloadsEnabled: form.has("downloads"),
        poweredByEnabled: form.has("branding"),
        privacyPolicyUrl: String(form.get("privacy") || "").trim() || null,
        termsUrl: String(form.get("terms") || "").trim() || null,
        minimumSupportedVersionCode: Number(form.get("minimum")),
        requireLatest: form.has("latest"),
      }),
    }).then(async response => {
      const body = await response.json();
      setStatus(response.ok ? "Distribution settings saved." : body.error?.message ?? "Could not save settings.");
    }).catch(() => setStatus("Could not save settings.")).finally(() => setPending(false));
  }
  return <Card><CardHeader><CardTitle>Public delivery and Android updates</CardTitle></CardHeader>
    <CardContent>
      <form onSubmit={save} className="space-y-4">
        <label className="block"><input type="checkbox" name="downloads" defaultChecked={settings.publicDownloadsEnabled} /> Enable public downloads</label>
        <label className="block"><input type="checkbox" name="branding" defaultChecked={settings.poweredByEnabled} /> Show Powered by ArclivoLabs</label>
        <label className="block">Privacy policy HTTPS URL<Input name="privacy" type="url" defaultValue={settings.privacyPolicyUrl ?? ""} /></label>
        <label className="block">Terms HTTPS URL<Input name="terms" type="url" defaultValue={settings.termsUrl ?? ""} /></label>
        <label className="block">Minimum supported Android version code<Input name="minimum" type="number" min={1} required defaultValue={settings.minimumSupportedVersionCode} /></label>
        <label className="block"><input type="checkbox" name="latest" defaultChecked={settings.requireLatest} /> Require the latest published Android release</label>
        <Button disabled={pending} type="submit">Save settings</Button>
        <p role="status">{status}</p>
      </form>
    </CardContent>
  </Card>;
}
