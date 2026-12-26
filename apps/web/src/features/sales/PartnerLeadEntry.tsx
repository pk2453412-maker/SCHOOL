"use client";

import { partnerRequestId } from "./partner-request-id";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Input, Textarea } from "@arclivo/ui";
import { SalesClientError, salesApiFetch } from "./sales-ui-helpers";
import { salesInstant } from "./sales-time";

const empty = { schoolName: "", phone: "", city: "", contactName: "", contactRole: "", email: "", notes: "", followUp: "" };
type Fields = typeof empty;
type Draft = { id: string; values: Fields };
const prefix = (owner: string) => "arclivo:partner:" + owner + ":lead:";
const changed = "arclivo:partner-drafts";
function send(owner: string, draft: Draft) {
  const { followUp, ...fields } = draft.values;
  return salesApiFetch<{ id: string }>("/api/v1/platform/sales/leads", {
    method: "POST", body: JSON.stringify({ ...fields, draftId: draft.id, draftOwner: owner,
      leadSource: "self-generated", preferredContactMethod: "PHONE",
      followUpDueAt: followUp ? salesInstant(followUp) : undefined }),
  });
}

export function DraftSync({ owner }: { owner: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState<Draft[]>([]);
  useEffect(() => {
    let active = true;
    let running = false;
    async function sync() {
      if (running) return;
      running = true;
      try {
        const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
          .filter((key): key is string => key !== null && key.startsWith(prefix(owner)));
        if (!keys.length) { setFailed([]); setMessage(""); return; }
        const errors: Draft[] = [];
        let saved = 0;
        let reason = "";
        for (const key of keys) {
          if (!active) return;
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          const draft: Draft = JSON.parse(raw);
          try {
            if (!navigator.onLine) throw new Error("Reconnect to sync.");
            await send(owner, draft);
            if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
            saved++;
          } catch (err) {
            errors.push(draft);
            reason = err instanceof SalesClientError ? err.message : "Reconnect or retry.";
          }
        }
        if (!active) return;
        setFailed(errors);
        setMessage(errors.length ? errors.length + " unsent lead(s). " + reason : saved + " lead(s) synced.");
        if (saved) { window.dispatchEvent(new Event("arclivo:leads-changed")); router.refresh(); }
      } catch {
        if (active) setMessage("Could not read saved drafts on this device.");
      } finally { running = false; }
    }
    void sync();
    window.addEventListener("online", sync);
    window.addEventListener(changed, sync);
    return () => {
      active = false;
      window.removeEventListener("online", sync);
      window.removeEventListener(changed, sync);
    };
  }, [owner, router]);
  if (!message) return null;
  return <div role="status" className="m-3 rounded-lg border bg-card p-3 text-sm">
    {message} {failed.length ? <><Button size="sm" variant="outline" onClick={() => window.dispatchEvent(new Event(changed))}>Retry</Button>
    {failed.map(draft => <p key={draft.id} className="mt-2">
      <Link className="text-primary underline" href={"/partner/leads/new?draft=" + draft.id}>Review {draft.values.schoolName}</Link>
    </p>)}</> : <button className="ml-2 text-primary" onClick={() => setMessage("")}>Dismiss</button>}
  </div>;
}

export function PartnerLeadEntry({ owner, review }: { owner: string; review?: string }) {
  const router = useRouter();
  const [values, setValues] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const id = useRef("");
  const [ready, setReady] = useState(!review);
  useEffect(() => {
    if (!review) return;
    try {
      const stored = localStorage.getItem(prefix(owner) + review);
      if (!stored) throw new Error();
      const draft: Draft = JSON.parse(stored);
      id.current = draft.id;
      startTransition(() => { setValues(draft.values); setReady(true); });
    } catch { startTransition(() => setError("Draft unavailable or already synced. Check My leads.")); }
  }, [owner, review]);
  function field(name: keyof Fields) {
    return { value: values[name], onChange: (event: { target: { value: string } }) =>
      setValues(prev => ({ ...prev, [name]: event.target.value })) };
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !ready) return;
    if ([values.schoolName, values.city].some(value => value.trim().length < 2) || values.phone.replace(/\D/g, "").length < 7) {
      setError("Enter a school, city and a phone number with at least seven digits.");
      return;
    }
    setBusy(true);
    setError("");
    id.current ||= partnerRequestId();
    const draft = { id: id.current, values };
    try {
      const lead = await send(owner, draft);
      if (review) localStorage.removeItem(prefix(owner) + review);
      window.dispatchEvent(new Event(changed));
      router.replace("/partner/leads/" + lead.id);
    } catch (err) {
      if (err instanceof TypeError || !navigator.onLine) {
        try {
          localStorage.setItem(prefix(owner) + draft.id, JSON.stringify(draft));
          window.dispatchEvent(new Event(changed));
          id.current = "";
          setValues(empty);
          if (review) router.replace("/partner/leads/new");
          setError("Saved on this device. Keep the portal open or reopen it when connected to sync.");
        } catch { setError("Storage unavailable. Keep this page open and retry when online."); }
      } else setError(err instanceof Error ? err.message : "Could not save the lead.");
      setBusy(false);
    }
  }
  return <form className="partner-panel grid gap-5 text-sm" onSubmit={submit}>
    <fieldset disabled={busy || !ready} className="grid min-w-0 gap-4 sm:grid-cols-2">
      <label className="grid gap-1 sm:col-span-2">School name *<Input required minLength={2} maxLength={160} {...field("schoolName")} /></label>
      <label className="grid gap-1">Phone *<Input type="tel" required maxLength={32} {...field("phone")} /></label>
      <label className="grid gap-1">City *<Input required minLength={2} maxLength={80} {...field("city")} /></label>
      <label className="grid gap-1">Contact person<Input minLength={2} maxLength={120} {...field("contactName")} /></label>
      <label className="grid gap-1">First call (IST)<Input type="datetime-local" {...field("followUp")} /></label>
      <label className="grid gap-1">Contact role<Input minLength={2} maxLength={80} {...field("contactRole")} /></label>
      <label className="grid gap-1">Email<Input type="email" maxLength={254} {...field("email")} /></label>
      <label className="grid gap-1 sm:col-span-2">Visit notes<Textarea maxLength={1500} {...field("notes")} /></label>
    </fieldset>
    <p className="partner-caption">Offline submissions stay on this device until synced. Signing out clears unsent drafts.</p>
    {error && <p role="alert">{error}</p>}
    <div className="flex flex-wrap items-center gap-4">
      <Button type="submit" disabled={busy || !ready}>{busy ? "Saving…" : "Save lead"}</Button>
      <Link href="/partner/leads">My leads</Link>
      {review && ready && <button type="button" disabled={busy} className="text-destructive" onClick={() => {
        if (!confirm("Discard this unsent draft?")) return;
        localStorage.removeItem(prefix(owner) + review);
        window.dispatchEvent(new Event(changed));
        router.replace("/partner/leads");
      }}>Discard draft</button>}
    </div>
  </form>;
}
