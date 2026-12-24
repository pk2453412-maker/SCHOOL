"use client";

import { useState, type FormEvent } from "react";
import { Button, Input } from "@arclivo/ui";

export function PartnerApplicationForm({ initialMode = "apply", referralCode }: { initialMode?: "apply" | "status"; referralCode?: string }) {
  const [mode, setMode] = useState<"apply" | "status">(initialMode);
  const [pending, setPending] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);
  const [trackingKey, setTrackingKey] = useState("");
  const [result, setResult] = useState<{ status?: string; decision?: string; key?: string; error?: string }>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (mode === "status") setTrackingKey(String(data.get("key") ?? "").trim());
    setPending(true); setResult(undefined);
    try {
      const response = await fetch("/api/partner/application", {
        method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(data), action: mode, ...(mode === "apply" ? { terms: data.has("terms") } : {}) }),
      });
      const body = await response.json();
      setResult(response.ok ? body.data : { error: body?.error?.message ?? "Application unavailable." });
    } catch { setResult({ error: "The application service is unavailable." }); }
    finally { setPending(false); }
  }
  async function resubmit() {
    if (!trackingKey) return;
    setResubmitting(true);
    try {
      const response = await fetch("/api/partner/application", {
        method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resubmit", key: trackingKey }),
      });
      const body = await response.json();
      setResult(response.ok ? body.data : { error: body?.error?.message ?? "Application could not be resubmitted." });
    } catch { setResult({ error: "The application service is unavailable." }); }
    finally { setResubmitting(false); }
  }
  return <div className="space-y-4">
    <div className="flex gap-2">
      <Button type="button" variant={mode === "apply" ? "default" : "outline"} onClick={() => { setMode("apply"); setResult(undefined); }}>Apply</Button>
      <Button type="button" variant={mode === "status" ? "default" : "outline"} onClick={() => { setMode("status"); setResult(undefined); }}>Track application</Button>
    </div>
    <form key={mode} className="grid gap-3" onSubmit={submit}>
      {mode === "apply" ? <>
        {referralCode && <input type="hidden" name="referralCode" value={referralCode} />}
        <div className="grid gap-3 sm:grid-cols-2">{[
          ["name","Full name","text"],["email","Email","email"],["phone","Mobile number with country code","tel"],
          ["state","State","text"],["district","District","text"],["city","City","text"],["postalCode","Postal code","text"],
          ["language","Preferred language","text"],["territory","Working area","text"],
        ].map(([name, label, type]) => <label className="grid gap-1 text-sm" key={name}>{label}<Input name={name} type={type}
          maxLength={name === "email" ? 254 : name === "phone" ? 16 : name === "name" ? 160 : 120} required /></label>)}</div>
        <label className="grid gap-1 text-sm">Sales experience<textarea name="experience" maxLength={500} className="rounded border bg-background p-2" /></label>
        <label className="flex items-start gap-2 text-sm"><input name="terms" type="checkbox" required />I agree to have this information used to review my Sales Partner application.</label>
      </> : <label className="grid gap-1 text-sm">Private tracking code<Input name="key" maxLength={43} minLength={43} required /></label>}
      <Button type="submit" className="w-fit" loading={pending}>{mode === "apply" ? "Submit application" : "Check status"}</Button>
    </form>
    {result?.error && <p role="alert" className="text-sm text-destructive">{result.error}</p>}
    {result?.key ? <div className="space-y-2 rounded border p-3 text-sm" role="status">
      <p>Save this private tracking code for a new application. For an existing application, use the original code.</p><Input readOnly value={result.key} onFocus={(event) => event.target.select()} />
    </div> : result?.status && <div role="status" className="space-y-2"><p className="font-medium">{result.status.replaceAll("_", " ")}</p>{result.decision && <p>{result.decision}</p>}{result.status === "REJECTED" && trackingKey && <Button type="button" variant="outline" loading={resubmitting} loadingLabel="Resubmitting..." onClick={() => void resubmit()}>Resubmit this application</Button>}</div>}
  </div>;
}
