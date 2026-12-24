"use client";

import { useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

interface DomainWorkflowState {
  id: string;
  hostname: string;
  verificationStatus: string;
  dnsStatus: string;
  routingStatus: string;
  certificateStatus: string;
  pendingChallengeRecordName: string | null;
}

interface ApiPayload<T> { data?: T; error?: { message?: string } | null }

export function PlatformDomainWorkflow({ domain }: { domain: DomainWorkflowState }) {
  const [state, setState] = useState(domain);
  const [challenge, setChallenge] = useState<{ recordName: string; recordValue: string; expiresInMinutes: number } | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(path: string, body?: unknown) {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch(`/api/v1/platform/domains/${state.id}/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const payload = await response.json() as ApiPayload<Record<string, unknown>>;
      if (!response.ok || !payload.data) throw new Error(payload.error?.message ?? "Domain operation failed.");
      return payload.data;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Domain operation failed.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function regenerateChallenge() {
    const data = await run("regenerate-challenge");
    if (!data || typeof data.recordName !== "string" || typeof data.recordValue !== "string") return;
    const next = { recordName: data.recordName, recordValue: data.recordValue, expiresInMinutes: Number(data.expiresInMinutes) };
    setChallenge(next);
    setState((current) => ({ ...current, pendingChallengeRecordName: next.recordName, verificationStatus: "PENDING" }));
    setResult("Add the TXT record below at your DNS provider, then check ownership.");
  }

  async function verifyOwnership() {
    const data = await run("verify-ownership");
    if (!data) return;
    const verified = data.verified === true;
    setState((current) => ({ ...current, verificationStatus: verified ? "VERIFIED" : "PENDING", dnsStatus: verified ? "PENDING" : "PENDING" }));
    setResult(verified ? "Ownership verified from the observed DNS TXT value." : `Ownership is not verified yet (${String(data.status ?? "DNS pending")}).`);
  }

  async function checkDns() {
    const data = await run("check-dns");
    if (!data || typeof data.status !== "string") return;
    setState((current) => ({ ...current, dnsStatus: data.status as string }));
    setResult(`A-record check: ${data.status}. ${Array.isArray(data.observed) ? `Observed: ${data.observed.map(String).join(", ") || "none"}.` : ""}`);
  }

  async function activate() {
    const data = await run("activate", { reason: "Ownership and DNS records were verified in the domain registry." });
    if (!data) return;
    setState((current) => ({ ...current, routingStatus: "ACTIVE" }));
    setResult("Routing activation was accepted by the configured provisioning workflow.");
  }

  async function disable() {
    const data = await run("disable", { reason: "Platform administrator disabled domain routing." });
    if (!data) return;
    setState((current) => ({ ...current, routingStatus: "DISABLED" }));
    setResult("Domain routing was disabled.");
  }

  async function disconnect() {
    if (!window.confirm(`Disconnect ${state.hostname}? This archives the school domain mapping.`)) return;
    const data = await run("disconnect", { reason: "Platform administrator disconnected the domain mapping." });
    if (!data) return;
    setState((current) => ({ ...current, routingStatus: "DISABLED", verificationStatus: "REVOKED" }));
    setResult("Domain mapping was disconnected and archived.");
  }

  return <Card>
    <CardHeader><CardTitle>Verification and routing workflow</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <Status label="Ownership" value={state.verificationStatus} />
        <Status label="DNS" value={state.dnsStatus} />
        <Status label="Routing" value={state.routingStatus} />
        <Status label="Stored certificate state" value={state.certificateStatus} />
      </div>
      <p className="text-xs text-muted-foreground">Certificate state is the stored provider status, not a live TLS probe. This control center never writes DNS records.</p>
      <p className="text-xs text-muted-foreground">Routing activation requires a provider-confirmed issued or active certificate. No certificate is claimed until the configured provisioning provider updates this status.</p>
      {state.verificationStatus !== "VERIFIED" && <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={() => void regenerateChallenge()}>Generate TXT challenge</Button>
        <Button type="button" disabled={busy || !state.pendingChallengeRecordName && !challenge} onClick={() => void verifyOwnership()}>Check TXT ownership</Button>
      </div>}
      {challenge && <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
        <p className="font-semibold">Add this DNS TXT record</p>
        <p className="text-xs text-muted-foreground">Value is available only when generated. It expires in about {challenge.expiresInMinutes} minutes.</p>
        <Record label="Record name" value={challenge.recordName} />
        <Record label="Record value" value={challenge.recordValue} />
      </div>}
      {state.verificationStatus === "VERIFIED" && state.dnsStatus !== "CONFIGURED" && <Button type="button" variant="outline" disabled={busy} onClick={() => void checkDns()}>Check approved A records</Button>}
      {state.verificationStatus === "VERIFIED" && state.dnsStatus === "CONFIGURED" && state.routingStatus !== "ACTIVE" && <Button type="button" disabled={busy || !["ISSUED", "ACTIVE", "RENEWING", "EXPIRING"].includes(state.certificateStatus)} onClick={() => void activate()}>Activate domain routing</Button>}
      {state.routingStatus === "ACTIVE" && <Button type="button" variant="outline" disabled={busy} onClick={() => void disable()}>Disable routing</Button>}
      {state.routingStatus !== "ACTIVE" && state.verificationStatus !== "REVOKED" && <Button type="button" variant="outline" disabled={busy} onClick={() => void disconnect()}>Disconnect mapping</Button>}
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {result && <p role="status" className="rounded-lg border border-border bg-muted/30 p-3 text-sm">{result}</p>}
    </CardContent>
  </Card>;
}

function Status({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-medium">{value.replaceAll("_", " ")}</p></div>;
}

function Record({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs text-muted-foreground">{label}</p><code className="mt-1 block break-all rounded-md border border-border bg-background p-2 text-xs">{value}</code></div>;
}
