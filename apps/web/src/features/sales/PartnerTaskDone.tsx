"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@arclivo/ui";
import { salesApiFetch } from "./sales-ui-helpers";

export function PartnerTaskDone({ taskId }: { taskId: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!editing) return <Button size="sm" onClick={() => setEditing(true)}>Done</Button>;
  return <form className="grid gap-2" onSubmit={async event => {
    event.preventDefault();
    const outcomeNotes = String(new FormData(event.currentTarget).get("outcome")).trim();
    setBusy(true);
    try {
      await salesApiFetch("/api/v1/platform/sales/follow-ups/" + taskId, {
        method: "PATCH", body: JSON.stringify({ status: "COMPLETED", outcomeNotes: outcomeNotes || null }),
      });
      router.refresh();
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : "Could not save the outcome.");
    }
  }}>
    <input name="outcome" maxLength={500} aria-label="Outcome" placeholder="Outcome (optional)" className="w-full rounded border bg-card p-2 text-sm" />
    <div className="flex gap-2"><Button type="submit" size="sm" disabled={busy}>Complete</Button>
      <Button size="sm" type="button" variant="outline" disabled={busy} onClick={() => setEditing(false)}>Cancel</Button></div>
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
  </form>;
}
