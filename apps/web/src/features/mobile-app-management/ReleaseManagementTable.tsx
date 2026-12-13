"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@arclivo/ui";

type Platform = "ANDROID" | "IPHONE_PWA";
type Release = { id: string; platform: Platform; status: string; versionName: string; lockVersion: number };
const evidenceKeys = {
  ANDROID: ["tests_passed", "distribution_requirements_reviewed"],
  IPHONE_PWA: ["branding_approved", "https_valid", "manifest_and_icons_valid", "authentication_valid", "service_worker_valid", "permissions_valid", "browser_compatibility_reviewed"],
} as const;

export function ReleaseManagementTable({ applicationId }: { applicationId: string }) {
  const base = "/api/v1/platform/mobile-apps";
  const endpoint = `${base}/${applicationId}/releases`;
  const [releases, setReleases] = useState<Release[]>([]);
  const [platform, setPlatform] = useState<Platform>("ANDROID");
  const [selected, setSelected] = useState<{ release: Release; action: string } | null>(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const response = await fetch(endpoint, { cache: "no-store" });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.message ?? "Release list is unavailable.");
    setReleases(payload.data);
  }, [endpoint]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(async response => {
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error?.message ?? "Release list is unavailable.");
      if (!controller.signal.aborted) setReleases(payload.data);
    }).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [endpoint]);

  async function submit(url: string, data: unknown) {
    setBusy(true);
    setFeedback("");
    setError("");
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error?.message ?? "The release action could not be completed.");
      const failures = [...(payload.data.failed ?? []), ...(payload.data.missing ?? [])];
      setFeedback(failures.length ? "Checks still required: " + failures.join(", ").replaceAll("_", " ") :
        payload.data.status ? "Release status is " + payload.data.status.toLowerCase().replaceAll("_", " ") + "." :
          "Prepared Android version " + payload.data.version + " (code " + payload.data.versionCode + "). Refresh the app details before building.");
      setSelected(null);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The release action could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void submit(endpoint, {
      platform, versionName: form.get("version"),
      ...(platform === "ANDROID" ? { androidBuildId: form.get("build"), versionCode: Number(form.get("code")) } :
        { pwaAssetVersion: Number(form.get("asset")) }),
      releaseNotes: String(form.get("notes") ?? "").split("\n").map(line => line.trim()).filter(Boolean),
    });
  }

  function act(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    const { release, action } = selected;
    const data = action === "validate" ? { results: evidenceKeys[release.platform].flatMap(key => {
      const detail = String(form.get(key) ?? "").trim();
      return detail ? [{ key, detail, passed: form.get(key + "-passed") === "yes", checkedAt: new Date().toISOString() }] : [];
    }) } : { note: String(form.get("note") ?? ""), ...(action === "schedule" ? { scheduledAt: new Date(String(form.get("at"))).toISOString() } : {}) };
    void submit(`${base}/releases/${release.id}/${action}`, { ...data, expectedLockVersion: release.lockVersion });
  }

  const approvedAndroid = releases.filter(release => release.platform === "ANDROID" && release.status === "APPROVED");
  const approvedIphone = releases.filter(release => release.platform === "IPHONE_PWA" && release.status === "APPROVED");
  const pairedAndroid = approvedAndroid.length === 1 ? approvedAndroid[0] : undefined;
  const pairedIphone = approvedIphone.length === 1 ? approvedIphone[0] : undefined;

  return <Card>
    <CardHeader><CardTitle>Application releases</CardTitle></CardHeader>
    <CardContent className="space-y-5">
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {feedback && <p role="status">{feedback}</p>}
      <form onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void submit(`${base}/${applicationId}/versions`, { version: form.get("nextVersion") });
      }} className="flex flex-wrap items-end gap-2">
        <label>Next Android version<Input name="nextVersion" required placeholder="1.1.0" /></label>
        <Button disabled={busy} variant="outline">Prepare next version</Button>
      </form>
      <form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
        <label>Platform<select value={platform} onChange={event => setPlatform(event.target.value as Platform)} className="block w-full rounded-md border bg-background p-2">
          <option value="ANDROID">Android</option><option value="IPHONE_PWA">iPhone PWA</option>
        </select></label>
        <label>Version name<Input name="version" placeholder="1.0.0" pattern="[0-9]+[.][0-9]+[.][0-9]+" required /></label>
        {platform === "ANDROID" ? <>
          <label>Completed build ID<Input name="build" required /></label>
          <label>Android version code<Input name="code" type="number" min={1} required /></label>
        </> : <label>PWA asset version<Input name="asset" type="number" min={1} required /></label>}
        <label className="sm:col-span-2">Release notes, one per line<textarea name="notes" className="block w-full rounded-md border bg-background p-2" maxLength={2000} /></label>
        <div><Button disabled={busy} type="submit">Create release</Button></div>
      </form>
      {pairedAndroid && pairedIphone && <Button disabled={busy} onClick={() => void submit(`${base}/${applicationId}/publish-platforms`, {
        android: { id: pairedAndroid.id, lockVersion: pairedAndroid.lockVersion },
        iphone: { id: pairedIphone.id, lockVersion: pairedIphone.lockVersion },
      })}>Publish both approved platforms</Button>}
      <ul className="space-y-2">{releases.map(release => <li key={release.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
        <div>{release.platform === "ANDROID" ? "Android" : "iPhone PWA"} {release.versionName} <Badge variant="secondary">{release.status}</Badge></div>
        <div className="flex flex-wrap gap-2">
          {(release.status === "VALIDATING" || release.status === "FAILED") && <Button disabled={busy} variant="outline" onClick={() => setSelected({ release, action: "validate" })}>Verify</Button>}
          {release.status === "PENDING_APPROVAL" && <Button disabled={busy} variant="outline" onClick={() => setSelected({ release, action: "approve" })}>Approve</Button>}
          {release.status === "APPROVED" && <Button disabled={busy} onClick={() => setSelected({ release, action: "publish" })}>Publish</Button>}
          {release.status === "APPROVED" && <Button disabled={busy} variant="outline" onClick={() => setSelected({ release, action: "schedule" })}>Schedule</Button>}
          {["PUBLISHED", "SCHEDULED"].includes(release.status) && <Button disabled={busy} variant="outline" onClick={() => setSelected({ release, action: "withdraw" })}>Withdraw</Button>}
          {release.platform === "IPHONE_PWA" && release.status === "SUPERSEDED" &&
            <Button disabled={busy} variant="outline" onClick={() => setSelected({ release, action: "restore" })}>Restore PWA</Button>}
        </div>
      </li>)}</ul>
      {selected && <form onSubmit={act} className="space-y-3 rounded-md border p-4">
        <h3 className="font-semibold capitalize">{selected.action} {selected.release.versionName}</h3>
        {selected.action === "validate" ? evidenceKeys[selected.release.platform].map(key => <fieldset className="space-y-2" key={key}>
          <legend className="capitalize">{key.replaceAll("_", " ")}</legend>
          <label>Evidence reference or result<Input name={key} maxLength={450} /></label>
          <label className="flex items-center gap-2"><input name={key + "-passed"} type="checkbox" value="yes" /> Confirmed passed</label>
        </fieldset>) : <label>{selected.action === "restore" ? "Service worker and API compatibility evidence" : selected.action === "withdraw" ? "Withdrawal reason" : "Decision note"}<Input name="note" maxLength={500} required={["withdraw", "restore"].includes(selected.action)} /></label>}
        {selected.action === "schedule" && <label>Publish at (local time)<Input name="at" type="datetime-local" required /></label>}
        <div className="flex gap-2">
          <Button disabled={busy} type="submit"><span className="capitalize">{selected.action}</span></Button>
          <Button disabled={busy} type="button" variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
        </div>
      </form>}
    </CardContent>
  </Card>;
}
