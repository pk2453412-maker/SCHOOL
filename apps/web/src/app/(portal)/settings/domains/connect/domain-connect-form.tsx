"use client";

import { useState, type FormEvent } from "react";
import { Button, InlineAlert, Input } from "@arclivo/ui";

export function DomainConnectForm() {
  const [hostname, setHostname] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<{ recordName: string; recordValue: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setStatus(null);
    setChallenge(null);
    try {
      const response = await fetch("/api/v1/school/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hostname, redirectToPrimary: false }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setStatus(payload.error?.message ?? "The domain could not be reserved.");
        return;
      }
      setChallenge(payload.data?.challenge ?? null);
      setStatus("Domain reserved. Configure the TXT record below, then run verification.");
    } catch {
      setStatus("The domain reservation request could not be completed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {status && <InlineAlert variant={challenge ? "success" : "error"}>{status}</InlineAlert>}
      <label className="block text-sm font-medium" htmlFor="hostname">Hostname</label>
      <Input id="hostname" value={hostname} onChange={(event) => setHostname(event.target.value)} required placeholder="school.example.org" />
      <p className="text-xs text-muted-foreground">The server rejects reserved platform names and unvalidated hostnames.</p>
      {challenge && (
        <div className="grid gap-2 rounded-md border border-border p-3 text-sm">
          <p><span className="font-medium">TXT name:</span> <code>{challenge.recordName}</code></p>
          <p className="break-all"><span className="font-medium">TXT value:</span> <code>{challenge.recordValue}</code></p>
        </div>
      )}
      <Button type="submit" disabled={submitting}>{submitting ? "Reserving…" : "Reserve domain"}</Button>
    </form>
  );
}
