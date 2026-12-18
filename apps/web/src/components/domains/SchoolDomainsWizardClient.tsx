"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  HelpCircle,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineAlert,
  Input,
  Label,
} from "@arclivo/ui";

import {
  deriveDomainConnectionState,
  type DomainItemView,
  type RealDomainConnectionState,
} from "./domain-status-helpers";

export {
  deriveDomainConnectionState,
  type DomainItemView,
  type RealDomainConnectionState,
};

const WIZARD_STEPS = [
  "1. Enter Domain",
  "2. DNS Records",
  "3. Copy Values",
  "4. Verify Ownership",
  "5. Check DNS",
  "6. Verify SSL",
  "7. Review Status",
];

export function SchoolDomainsWizardClient({
  schoolName,
  schoolSlug,
  tenantBaseDomain,
  approvedIpv4,
  customDomainLimit,
  initialDomains,
}: {
  schoolName: string;
  schoolSlug: string;
  tenantBaseDomain: string | null;
  approvedIpv4: string[];
  customDomainLimit: "UNKNOWN" | "UNLIMITED" | number;
  initialDomains: DomainItemView[];
}) {
  const [domains, setDomains] = useState<DomainItemView[]>(initialDomains);
  const [selectedId, setSelectedId] = useState<string | null>(initialDomains[0]?.id ?? null);
  const [hostnameInput, setHostnameInput] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "danger" | "info"; text: string } | null>(null);
  const [freshChallenge, setFreshChallenge] = useState<Record<string, { recordName: string; recordValue: string }>>({});

  const activeDomain = domains.find((d) => d.id === selectedId) ?? domains[0] ?? null;
  const connState = deriveDomainConnectionState(activeDomain);
  const subdomainSuggestion = tenantBaseDomain ? `${schoolSlug}.${tenantBaseDomain}` : null;

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setFeedback({ type: "info", text: `Copy value: ${text}` });
    }
  }

  async function callDomainApi<T>(url: string, method: string, body?: unknown): Promise<T> {
    const res = await fetch(url, {
      method,
      headers: body !== undefined ? { "content-type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = (await res.json().catch(() => ({}))) as {
      data?: T;
      error?: { message?: string; code?: string };
    };
    if (!res.ok) {
      throw new Error(json.error?.message ?? `Request failed (${res.status}).`);
    }
    return json.data as T;
  }

  async function handleConnectDomain(e: React.FormEvent) {
    e.preventDefault();
    if (!hostnameInput.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const result = await callDomainApi<{
        domain: {
          id: string;
          hostname: string;
          type: "PLATFORM_SUBDOMAIN" | "CUSTOM";
          verificationStatus: string;
          dnsStatus: string;
          certificateStatus: string;
          routingStatus: string;
          isPrimary: boolean;
          redirectToPrimary: boolean;
        };
        challenge: { recordName: string; recordValue: string; expiresInMinutes: number };
      }>("/api/v1/school/domains", "POST", {
        hostname: hostnameInput.trim(),
        redirectToPrimary: true,
      });

      const created: DomainItemView = {
        ...result.domain,
        lastCheckedAt: null,
        challenge: {
          recordName: result.challenge.recordName,
          recordValue: result.challenge.recordValue,
          expiresAt: new Date(Date.now() + result.challenge.expiresInMinutes * 60_000).toISOString(),
          status: "PENDING",
        },
        latestDnsCheck: null,
      };
      setFreshChallenge((prev) => ({
        ...prev,
        [result.domain.id]: {
          recordName: result.challenge.recordName,
          recordValue: result.challenge.recordValue,
        },
      }));
      setDomains((prev) => [created, ...prev]);
      setSelectedId(result.domain.id);
      setHostnameInput("");
      setFeedback({
        type: "success",
        text: `Added ${result.domain.hostname}. Copy your TXT & A DNS records below, then click Verify Ownership.`,
      });
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Could not connect domain." });
    } finally {
      setBusy(false);
    }
  }

  async function handleRegenerate(domainId: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const challenge = await callDomainApi<{
        recordName: string;
        recordValue: string;
        expiresInMinutes: number;
      }>(`/api/v1/school/domains/${domainId}/regenerate`, "POST");
      setFreshChallenge((prev) => ({
        ...prev,
        [domainId]: { recordName: challenge.recordName, recordValue: challenge.recordValue },
      }));
      setFeedback({
        type: "info",
        text: "Generated fresh TXT ownership token. Add this new TXT record in your DNS provider before verifying.",
      });
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Could not regenerate challenge." });
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOwnership(domainId: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await callDomainApi<{ verified: boolean; status: string }>(
        `/api/v1/school/domains/${domainId}/verify`,
        "POST",
      );
      if (res.verified) {
        setDomains((prev) =>
          prev.map((d) =>
            d.id === domainId
              ? { ...d, verificationStatus: "VERIFIED", dnsStatus: "PENDING", lastCheckedAt: new Date().toISOString() }
              : d,
          ),
        );
        setFeedback({ type: "success", text: "Domain ownership verified! Next: click Check DNS Configuration." });
      } else {
        setFeedback({
          type: "info",
          text: `TXT record not detected yet (${res.status}). DNS changes can take 5–30 minutes to propagate.`,
        });
      }
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Verification check failed." });
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckDns(domainId: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await callDomainApi<{ status: string; observed: string[]; diagnosticCode?: string }>(
        `/api/v1/school/domains/${domainId}/check-dns`,
        "POST",
      );
      setDomains((prev) =>
        prev.map((d) =>
          d.id === domainId
            ? {
                ...d,
                dnsStatus: res.status,
                lastCheckedAt: new Date().toISOString(),
                latestDnsCheck: {
                  status: res.status,
                  recordType: "A",
                  diagnosticCode: res.diagnosticCode ?? res.status,
                  observedValues: res.observed ?? [],
                  expectedValues: approvedIpv4,
                  checkedAt: new Date().toISOString(),
                },
              }
            : d,
        ),
      );
      if (res.status === "CONFIGURED") {
        setFeedback({ type: "success", text: "DNS A record verified against school gateway! SSL & routing checks ready." });
      } else {
        setFeedback({
          type: "info",
          text: `DNS status is ${res.status}${res.diagnosticCode ? ` (${res.diagnosticCode})` : ""}. Review troubleshooting below.`,
        });
      }
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "DNS check failed." });
    } finally {
      setBusy(false);
    }
  }

  async function handleSetPrimary(domainId: string) {
    setBusy(true);
    setFeedback(null);
    try {
      await callDomainApi(`/api/v1/school/domains/${domainId}/set-primary`, "POST");
      setDomains((prev) =>
        prev.map((d) => ({ ...d, isPrimary: d.id === domainId })),
      );
      setFeedback({ type: "success", text: "Updated primary public domain for this school." });
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Could not set primary domain." });
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnect(domainId: string, hostname: string) {
    setBusy(true);
    setFeedback(null);
    try {
      await callDomainApi(`/api/v1/school/domains/${domainId}/disconnect`, "POST", {
        reason: "Disconnected by school administrator",
      });
      setDomains((prev) => prev.filter((d) => d.id !== domainId));
      setFeedback({ type: "success", text: `Disconnected ${hostname}.` });
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Disconnect failed." });
    } finally {
      setBusy(false);
    }
  }

  const txtChallenge = activeDomain
    ? freshChallenge[activeDomain.id] ??
      (activeDomain.challenge
        ? {
            recordName: activeDomain.challenge.recordName,
            recordValue:
              activeDomain.challenge.recordValue ??
              "Regenerate token if you need to view the TXT value again.",
          }
        : null)
    : null;

  return (
    <div className="space-y-6">
      {feedback ? (
        <InlineAlert
          variant={feedback.type}
          title={feedback.type === "success" ? "Domain Status Updated" : "Domain Notice"}
          description={feedback.text}
        />
      ) : null}

      {/* 7-Step Domain Progress Bar */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe size={17} aria-hidden="true" />
              Guided Custom Domain Connection Wizard
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Connect your official school domain (e.g. www.{schoolSlug}.edu) safely in 7 guided steps.
            </p>
          </div>
          <Badge variant={connState.badgeVariant} data-testid="domain-overall-status-badge">
            {connState.label}
          </Badge>
        </CardHeader>
        <CardContent>
          <ol className="grid gap-2 sm:grid-cols-4 lg:grid-cols-7 text-[11px]">
            {WIZARD_STEPS.map((step, i) => {
              const num = i + 1;
              const isDone = activeDomain ? connState.activeStep > num || connState.code === "CONNECTED" : false;
              const isCurrent = connState.activeStep === num && !isDone;
              return (
                <li
                  key={step}
                  className={`rounded-lg border p-2 font-medium ${
                    isDone
                      ? "border-emerald-500/40 bg-emerald-50/70 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
                      : isCurrent
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-border text-muted-foreground"
                  }`}
                >
                  {step}
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>

      {/* Step 1: Enter Domain + Subdomain Context */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Step 1 — Add Custom Domain or Manage Configured Hostnames</CardTitle>
            <p className="text-xs text-muted-foreground">
              Plan allowance:{" "}
              {customDomainLimit === "UNLIMITED"
                ? "Unlimited custom domains"
                : customDomainLimit === "UNKNOWN"
                  ? "Configured by subscription"
                  : `${domains.filter((d) => d.type === "CUSTOM").length} / ${customDomainLimit} custom domain(s) used`}
              .
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleConnectDomain} className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-56 space-y-1">
                <Label htmlFor="domain-hostname-input">School Domain Hostname</Label>
                <Input
                  id="domain-hostname-input"
                  placeholder="e.g., www.sunrisepublic.edu"
                  value={hostnameInput}
                  onChange={(e) => setHostnameInput(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={busy || !hostnameInput.trim()}>
                {busy ? "Adding..." : "Start Connection"}
              </Button>
            </form>

            {domains.length > 0 ? (
              <div className="space-y-2 pt-2">
                <Label>Configured Hostnames ({domains.length})</Label>
                <div className="space-y-2">
                  {domains.map((dom) => {
                    const st = deriveDomainConnectionState(dom);
                    return (
                      <div
                        key={dom.id}
                        onClick={() => setSelectedId(dom.id)}
                        className={`cursor-pointer rounded-lg border p-3 transition-colors flex flex-wrap items-center justify-between gap-2 ${
                          activeDomain?.id === dom.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/30"
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 font-semibold text-sm">
                            <span>{dom.hostname}</span>
                            {dom.isPrimary ? <Badge variant="default">Primary</Badge> : null}
                            <Badge variant={st.badgeVariant}>{st.label}</Badge>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Type: {dom.type} · Ownership: {dom.verificationStatus} · DNS: {dom.dnsStatus} · SSL:{" "}
                            {dom.certificateStatus} · Routing: {dom.routingStatus}
                          </div>
                        </div>
                        <div className="flex gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {!dom.isPrimary && dom.verificationStatus === "VERIFIED" ? (
                            <Button type="button" size="sm" variant="outline" onClick={() => handleSetPrimary(dom.id)}>
                              Set Primary
                            </Button>
                          ) : null}
                          {dom.type === "CUSTOM" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => handleDisconnect(dom.id, dom.hostname)}
                              aria-label={`Disconnect ${dom.hostname}`}
                            >
                              <Trash2 size={13} className="text-destructive" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
                No custom domains are connected yet. Enter your school&apos;s domain above to generate DNS verification records.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Default School Subdomain</CardTitle>
            <p className="text-xs text-muted-foreground">Built-in hostname for previews &amp; quick testing.</p>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
              <div className="font-semibold text-foreground">{schoolName}</div>
              <div className="font-mono text-primary">
                {subdomainSuggestion ?? `${schoolSlug}.localhost`}
              </div>
            </div>
            <p className="text-muted-foreground">
              Until a custom domain passes ownership TXT verification, DNS A-record check, SSL issuance, and routing activation,
              the platform shows its honest pending status and never falsely marks it connected.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Steps 2–7: DNS Records, Verification, DNS Check, SSL, Troubleshooting */}
      {activeDomain ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Server size={16} aria-hidden="true" />
                Steps 2 &amp; 3 — Add Required DNS Records at Your Registrar
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Sign in to your domain registrar (Cloudflare, GoDaddy, Namecheap, Route53) and add these exact records for{" "}
                <strong>{activeDomain.hostname}</strong>.
              </p>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="rounded-lg border border-border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Record 1 — Ownership Verification (TXT)</span>
                  <Badge variant={activeDomain.verificationStatus === "VERIFIED" ? "success" : "warning"}>
                    {activeDomain.verificationStatus}
                  </Badge>
                </div>
                {txtChallenge ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 rounded bg-muted/40 p-2">
                      <div className="min-w-0">
                        <div className="text-[10px] text-muted-foreground uppercase">Host / Name</div>
                        <code className="font-mono break-all">{txtChallenge.recordName}</code>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => copyText("txt-name", txtChallenge.recordName)}
                      >
                        {copiedKey === "txt-name" ? <Check size={12} /> : <Copy size={12} />}
                      </Button>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded bg-muted/40 p-2">
                      <div className="min-w-0">
                        <div className="text-[10px] text-muted-foreground uppercase">TXT Value</div>
                        <code className="font-mono break-all">{txtChallenge.recordValue}</code>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => copyText("txt-val", txtChallenge.recordValue)}
                      >
                        {copiedKey === "txt-val" ? <Check size={12} /> : <Copy size={12} />}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">Click &ldquo;Regenerate TXT Token&rdquo; if you need a fresh challenge.</p>
                )}
              </div>

              <div className="rounded-lg border border-border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Record 2 — Website Routing (A Record)</span>
                  <Badge variant={activeDomain.dnsStatus === "CONFIGURED" ? "success" : "warning"}>
                    {activeDomain.dnsStatus}
                  </Badge>
                </div>
                {approvedIpv4.length > 0 ? (
                  approvedIpv4.map((ip) => (
                    <div key={ip} className="flex items-center justify-between gap-2 rounded bg-muted/40 p-2">
                      <div>
                        <div className="text-[10px] text-muted-foreground uppercase">Host @ or subdomain → IPv4 Value</div>
                        <code className="font-mono">{ip}</code>
                      </div>
                      <Button type="button" size="sm" variant="outline" onClick={() => copyText(`ip-${ip}`, ip)}>
                        {copiedKey === `ip-${ip}` ? <Check size={12} /> : <Copy size={12} />}
                      </Button>
                    </div>
                  ))
                ) : (
                  <div className="rounded border border-amber-300 bg-amber-50 p-2.5 text-amber-950">
                    Gateway environment variable <code>VPS_PUBLIC_IPV4</code> is not set on this server yet. Live DNS routing
                    checks remain honestly unavailable until configured.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck size={16} aria-hidden="true" />
                Steps 4–7 — Verify Ownership, DNS, SSL &amp; Connection Health
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Run checks in order below. Each button queries real server-side DNS resolvers.
              </p>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={busy || activeDomain.verificationStatus === "VERIFIED"}
                  onClick={() => handleVerifyOwnership(activeDomain.id)}
                >
                  <CheckCircle2 size={13} className="mr-1" aria-hidden="true" />
                  Step 4: Verify Ownership TXT
                </Button>
                {activeDomain.verificationStatus !== "VERIFIED" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => handleRegenerate(activeDomain.id)}
                  >
                    <RefreshCw size={13} className="mr-1" aria-hidden="true" />
                    Regenerate TXT Token
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy || activeDomain.verificationStatus !== "VERIFIED"}
                  onClick={() => handleCheckDns(activeDomain.id)}
                >
                  Step 5: Check DNS Configuration
                </Button>
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-[11px] text-muted-foreground">Ownership</div>
                  <div className="mt-0.5 font-semibold">{activeDomain.verificationStatus}</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-[11px] text-muted-foreground">DNS A-Record</div>
                  <div className="mt-0.5 font-semibold">{activeDomain.dnsStatus}</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Lock size={11} aria-hidden="true" />
                    SSL &amp; Routing
                  </div>
                  <div className="mt-0.5 font-semibold">
                    {activeDomain.certificateStatus} / {activeDomain.routingStatus}
                  </div>
                </div>
              </div>

              {activeDomain.latestDnsCheck ? (
                <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
                  <div className="font-semibold">Latest Diagnostic Report</div>
                  <div>Status: {activeDomain.latestDnsCheck.status} ({activeDomain.latestDnsCheck.diagnosticCode})</div>
                  <div>Observed IPs/Values: {activeDomain.latestDnsCheck.observedValues.join(", ") || "None observed"}</div>
                  <div className="text-muted-foreground">
                    Checked {new Date(activeDomain.latestDnsCheck.checkedAt).toLocaleString()}
                  </div>
                </div>
              ) : null}

              <div className="rounded-lg border border-border p-3 space-y-1.5 bg-muted/10">
                <div className="flex items-center gap-1.5 font-semibold">
                  <HelpCircle size={13} aria-hidden="true" />
                  Troubleshooting Guide
                </div>
                <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                  <li>If TXT verification returns NXDOMAIN, ensure you entered the full host prefix without duplicating the domain name twice.</li>
                  <li>Disable registrar CDN proxy orange-cloud temporarily during verification if TXT/A lookups return proxy IPs instead of origin IPs.</li>
                  <li>SSL certificates provision automatically only after TXT ownership is Verified and DNS points to the approved gateway.</li>
                </ul>
              </div>

              {connState.code !== "CONNECTED" ? (
                <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50/70 p-2.5 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Domain connection state is honestly reported as <strong>{connState.label}</strong> until ownership, DNS,
                    SSL, and routing checks all succeed.
                  </span>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
