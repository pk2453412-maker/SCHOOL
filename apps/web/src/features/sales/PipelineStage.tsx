"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ALLOWED_LEAD_TRANSITIONS, salesApiFetch } from "./sales-ui-helpers";

export function PipelineStage({ id, status }: { id: string; status: string }) {
  const choices = ALLOWED_LEAD_TRANSITIONS[status] ?? [];
  const [next,setNext] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const router = useRouter();
  if (!choices.length) return null;
  return <form className="mt-3 grid gap-2 text-xs" onSubmit={async event => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const lostReason = new FormData(event.currentTarget).get("reason") || undefined;
      await salesApiFetch("/api/v1/platform/sales/leads/" + id, {
        method:"PATCH", body:JSON.stringify({ status:next, lostReason, expectedStatus:status }),
      });
      setNext("");
      router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not move lead."); }
    finally { setBusy(false); }
  }}>
    <select required className="h-10 w-full rounded-lg border bg-card px-2" aria-label="Next stage" value={next} onChange={e=>setNext(e.target.value)}>
      <option value="">Move to…</option>{choices.map(stage=><option key={stage} value={stage}>{stage.replaceAll("_"," ")}</option>)}
    </select>
    {next === "LOST" && <input name="reason" aria-label="Reason lost" placeholder="Reason lost" className="rounded border bg-card p-2" maxLength={500} required />}
    {next && <button className="rounded-lg bg-primary p-2 text-primary-foreground" disabled={busy}>Confirm move</button>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </form>;
}
