"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button, Input, Card, CardHeader, CardTitle, CardContent } from "@arclivo/ui";

type School = { id: string; name: string };
type Result = { applicationId: string; schoolName: string; platform: string; status: string; buildId: string | null };
type Batch = { batch: string; version: string; revision: string; platforms: string[]; notes: string[]; activeSubscriptionOnly: boolean; installedVersion?: string; applicationIds: string[] };
const endpoint = "/api/v1/platform/mobile-apps/bulk-update";

export function BulkUpdateManager() {
  const [batch, setBatch] = useState<Batch | null>(null);
  const [eligible, setEligible] = useState<School[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [results, setResults] = useState<Result[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function call(method: string, data?: Batch & { mode: string }, batchId?: string) {
    const response = await fetch(endpoint + (batchId ? "?batch=" + batchId : ""), {
      method, cache: "no-store", ...(data ? { body: JSON.stringify(data), headers: { "Content-Type": "application/json" } } : {}),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.message ?? "Rollout request failed.");
    return payload.data;
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try { await action(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Rollout request failed."); }
    finally { setBusy(false); }
  }
  function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const input: Batch = {
      batch: crypto.randomUUID(),
      applicationIds: [],
      activeSubscriptionOnly: values.get("active") === "on",
      installedVersion: String(values.get("existing") || "") || undefined,
      version: String(values.get("version") ?? ""),
      revision: String(values.get("revision") ?? ""),
      platforms: values.getAll("platform").map(String),
      notes: String(values.get("notes") ?? "").split("\n").map(line => line.trim()).filter(Boolean),
    };
    void run(async () => {
      const preview = await call("POST", { ...input, mode: "preview" });
      setBatch(input);
      setEligible(preview.schools);
      setSelected(preview.schools.map((school: School) => school.id));
      setResults(null);
      if (!preview.schools.length) setMessage("No eligible school applications matched.");
    });
  }

  return <Card>
    <CardHeader><CardTitle>Prepare a school app rollout</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      <form onSubmit={preview} className="grid gap-3 sm:grid-cols-2">
        <label>Target version<Input required name="version" placeholder="1.1.0" /></label>
        <label>Approved source commit<Input required name="revision" pattern="[a-f0-9]{40}" /></label>
        <label>Current version filter<Input name="existing" placeholder="Any version" /></label>
        <fieldset className="space-y-1"><legend>Platforms</legend>
          <label className="block"><input type="checkbox" name="platform" value="ANDROID" defaultChecked /> Android</label>
          <label className="block"><input type="checkbox" name="platform" value="IPHONE_PWA" defaultChecked /> iPhone PWA</label>
        </fieldset>
        <label className="sm:col-span-2"><input name="active" type="checkbox" defaultChecked /> Active subscriptions only</label>
        <label className="sm:col-span-2">Release notes<textarea name="notes" className="block w-full rounded-md border bg-background p-2" /></label>
        <div><Button disabled={busy}>Preview schools</Button></div>
      </form>
      {message && <p role="status">{message}</p>}
      {batch && !results && eligible.length > 0 && <>
        <fieldset className="space-y-2"><legend>Select eligible schools</legend>
          <Button type="button" variant="outline" onClick={() => setSelected(eligible.map(school => school.id))}>Select all</Button>
          {eligible.map(school => <label className="block" key={school.id}>
            <input type="checkbox" checked={selected.includes(school.id)} onChange={e => setSelected(e.target.checked ?
              [...selected, school.id] : selected.filter(id => id !== school.id))} /> {school.name}
          </label>)}
        </fieldset>
        <Button disabled={busy || !selected.length} onClick={() => void run(async () => {
          await call("POST", { ...batch, applicationIds: selected, mode: "prepare" });
          setResults(await call("GET", undefined, batch.batch));
        })}>Prepare selected schools</Button>
      </>}
      {batch && results && <>
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} variant="outline" onClick={() => void run(async () => setResults(await call("GET", undefined, batch.batch)))}>Refresh results</Button>
          <Button disabled={busy} variant="outline" onClick={() => void run(async () => {
            const response = await call("PATCH", undefined, batch.batch);
            setMessage("Pending Android builds cancelled: " + response.cancelledPendingAndroidJobs);
            setResults(await call("GET", undefined, batch.batch));
          })}>Cancel pending Android builds</Button>
        </div>
        <ul className="space-y-2">{results.map(result => <li className="rounded-md border p-3" key={result.applicationId + result.platform}>
          <Link className="underline" href={"/admin/mobile-apps/" + result.applicationId}>{result.schoolName}</Link> · {result.platform} · {result.status}
          {result.buildId && <p className="text-xs">Build: {result.buildId}</p>}
        </li>)}</ul>
      </>}
    </CardContent>
  </Card>;
}
