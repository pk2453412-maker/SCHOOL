"use client";

import { useState } from "react";
import { Activity, CheckCircle2, Mail, MessageSquare, ShieldAlert, Smartphone } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input, Label } from "@arclivo/ui";

export interface ProviderSummaryView {
  id: string;
  channel: string;
  provider: string;
  accountLabel: string;
  webhookEndpointId: string;
  healthStatus: string;
  lastHealthCheckAt: string | null;
  lastHealthError: string | null;
  isDefault: boolean;
  isActive: boolean;
  maskedCredentials?: Array<{ credentialKind: string; maskedHint: string }>;
}

export function CommunicationDashboard({
  metrics,
  providers,
}: {
  metrics: {
    totalOutbound: number;
    deliveredCount: number;
    failedCount: number;
    deliveryRatePercent: number | null;
    campaignsCount: number;
    openConversations: number;
    unreadInboxMessages: number;
    publishedAnnouncements: number;
    outboxPending: number;
  };
  providers: ProviderSummaryView[];
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Dispatched</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">{metrics.totalOutbound}</p>
            <p className="text-xs text-muted-foreground">
              {metrics.deliveryRatePercent !== null
                ? `${metrics.deliveryRatePercent}% verified delivery`
                : "Awaiting first delivery"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Open Inbox Threads</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">{metrics.openConversations}</p>
            <p className="text-xs text-muted-foreground">{metrics.unreadInboxMessages} unread replies</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Campaigns & Circulars</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">{metrics.campaignsCount}</p>
            <p className="text-xs text-muted-foreground">{metrics.publishedAnnouncements} active announcements</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">ERP Outbox & Failures</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">{metrics.failedCount}</p>
            <p className="text-xs text-muted-foreground">{metrics.outboxPending} outbox events queued</p>
          </CardContent>
        </Card>
      </div>

      <ProviderHealthPanel providers={providers} />
    </div>
  );
}

export function ChannelConnectionCard({
  provider,
  onRunHealthCheck,
}: {
  provider: ProviderSummaryView;
  onRunHealthCheck?: (id: string) => Promise<void>;
}) {
  const [testing, setTesting] = useState(false);

  const Icon =
    provider.channel === "WHATSAPP"
      ? MessageSquare
      : provider.channel === "EMAIL"
        ? Mail
        : Smartphone;

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Icon className="size-4 text-primary" aria-hidden="true" />
            <span className="font-medium text-foreground">{provider.accountLabel}</span>
            <Badge variant={provider.healthStatus === "HEALTHY" ? "default" : "secondary"}>
              {provider.healthStatus}
            </Badge>
            <Badge variant="outline">{provider.channel}</Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Webhook endpoint: <code>{provider.webhookEndpointId}</code>
          </p>
          {provider.maskedCredentials && provider.maskedCredentials.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Credentials: {provider.maskedCredentials.map((c) => `${c.credentialKind}=${c.maskedHint}`).join(" · ")}
            </p>
          )}
          {provider.lastHealthError && (
            <p className="text-xs text-destructive">{provider.lastHealthError}</p>
          )}
        </div>
        {onRunHealthCheck && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={testing}
            onClick={async () => {
              setTesting(true);
              try {
                await onRunHealthCheck(provider.id);
              } finally {
                setTesting(false);
              }
            }}
          >
            <Activity className="mr-1.5 size-3.5" aria-hidden="true" />
            {testing ? "Testing..." : "Verify Health"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function ProviderHealthPanel({
  providers,
  onRunHealthCheck,
}: {
  providers: ProviderSummaryView[];
  onRunHealthCheck?: (id: string) => Promise<void>;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">School Communication Provider Accounts</h3>
        <Badge variant="outline">{providers.length} configured</Badge>
      </div>
      {providers.length === 0 ? (
        <InlineAlert variant="warning">
          No external WhatsApp/SMTP accounts configured yet. In-App notifications remain active while SMS stays disabled until configured.
        </InlineAlert>
      ) : (
        <div className="grid gap-3">
          {providers.map((p) => (
            <ChannelConnectionCard key={p.id} provider={p} onRunHealthCheck={onRunHealthCheck} />
          ))}
        </div>
      )}
    </div>
  );
}

export function WhatsAppConnectionWizard({
  onConnect,
}: {
  onConnect?: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [step, setStep] = useState(1);
  const [wabaId, setWabaId] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [displayPhoneNumber, setDisplayPhoneNumber] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [simulateSandbox, setSimulateSandbox] = useState(true);
  const [statusMsg, setStatusMsg] = useState("");

  const submit = async () => {
    setStatusMsg("");
    if (!onConnect) return;
    await onConnect({
      wabaId,
      phoneNumberId,
      displayPhoneNumber,
      businessName,
      accessToken: accessToken || undefined,
      appSecret: appSecret || undefined,
      simulateSandbox,
    });
    setAccessToken("");
    setAppSecret("");
    setStatusMsg("Official Meta WhatsApp Business configuration encrypted and saved.");
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
          Official WhatsApp Cloud API Connection Wizard (Step {step} of 3)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {step === 1 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="wa-waba">WhatsApp Business Account (WABA) ID</Label>
              <Input id="wa-waba" value={wabaId} onChange={(e) => setWabaId(e.currentTarget.value)} placeholder="e.g. 102938475610" />
            </div>
            <div>
              <Label htmlFor="wa-phone-id">Registered Phone Number ID</Label>
              <Input id="wa-phone-id" value={phoneNumberId} onChange={(e) => setPhoneNumberId(e.currentTarget.value)} placeholder="e.g. 209384756101" />
            </div>
            <div>
              <Label htmlFor="wa-display">Display Phone Number (E.164)</Label>
              <Input id="wa-display" value={displayPhoneNumber} onChange={(e) => setDisplayPhoneNumber(e.currentTarget.value)} placeholder="+919800000001" />
            </div>
            <div>
              <Label htmlFor="wa-biz">School Display Name</Label>
              <Input id="wa-biz" value={businessName} onChange={(e) => setBusinessName(e.currentTarget.value)} placeholder="Sunrise International School" />
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="wa-token">Meta System User Access Token</Label>
              <Input id="wa-token" type="password" value={accessToken} onChange={(e) => setAccessToken(e.currentTarget.value)} placeholder="Encrypted at rest via AES-256-GCM" />
            </div>
            <div>
              <Label htmlFor="wa-secret">Meta App Secret (for HMAC-SHA256 Webhooks)</Label>
              <Input id="wa-secret" type="password" value={appSecret} onChange={(e) => setAppSecret(e.currentTarget.value)} placeholder="Used strictly server-side" />
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground sm:col-span-2">
              <input type="checkbox" checked={simulateSandbox} onChange={(e) => setSimulateSandbox(e.currentTarget.checked)} />
              Sandbox Simulation Mode (safe default: validates templates & 24h window without Meta billing)
            </label>
          </div>
        )}
        {step === 3 && (
          <div className="space-y-2 rounded-md border border-border p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Confirm Isolated Tenant Binding</p>
            <p>WABA: {wabaId || "-"} · Phone ID: {phoneNumberId || "-"} · Display: {displayPhoneNumber || "-"}</p>
            <p className="flex items-center gap-1 text-amber-600">
              <ShieldAlert className="size-3.5" aria-hidden="true" />
              Credentials are write-only; plaintext secrets never return to browser views.
            </p>
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-2">
          <Button type="button" variant="outline" size="sm" disabled={step === 1} onClick={() => setStep((s) => Math.max(1, s - 1))}>
            Back
          </Button>
          {step < 3 ? (
            <Button type="button" size="sm" onClick={() => setStep((s) => Math.min(3, s + 1))}>
              Continue
            </Button>
          ) : (
            <Button type="button" size="sm" onClick={submit}>
              Verify & Connect Account
            </Button>
          )}
        </div>
        {statusMsg && <p className="text-xs text-primary" role="status">{statusMsg}</p>}
      </CardContent>
    </Card>
  );
}

export function SMTPConfigurationForm({
  onConnect,
}: {
  onConnect?: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [host, setHost] = useState("");
  const [port, setPort] = useState("587");
  const [fromEmail, setFromEmail] = useState("");
  const [fromName, setFromName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [spfConfigured, setSpfConfigured] = useState(false);
  const [dkimConfigured, setDkimConfigured] = useState(false);
  const [dmarcConfigured, setDmarcConfigured] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const handleSave = async () => {
    if (!onConnect) return;
    await onConnect({
      host,
      port: Number(port) || 587,
      fromEmail,
      fromName,
      username: username || undefined,
      password: password || undefined,
      spfConfigured,
      dkimConfigured,
      dmarcConfigured,
      simulateLocalCapture: true,
    });
    setPassword("");
    setSavedMsg("Authenticated SMTP relay configured and deliverability checklist recorded.");
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Authenticated SMTP & Deliverability Checklist</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="smtp-host">SMTP Hostname</Label>
            <Input id="smtp-host" value={host} onChange={(e) => setHost(e.currentTarget.value)} placeholder="smtp.school.edu.in" />
          </div>
          <div>
            <Label htmlFor="smtp-port">Port</Label>
            <Input id="smtp-port" value={port} onChange={(e) => setPort(e.currentTarget.value)} placeholder="587" />
          </div>
          <div>
            <Label htmlFor="smtp-from">Sender Email</Label>
            <Input id="smtp-from" value={fromEmail} onChange={(e) => setFromEmail(e.currentTarget.value)} placeholder="notices@school.edu.in" />
          </div>
          <div>
            <Label htmlFor="smtp-name">Display Name</Label>
            <Input id="smtp-name" value={fromName} onChange={(e) => setFromName(e.currentTarget.value)} placeholder="School Administration" />
          </div>
          <div>
            <Label htmlFor="smtp-user">SMTP Username</Label>
            <Input id="smtp-user" value={username} onChange={(e) => setUsername(e.currentTarget.value)} />
          </div>
          <div>
            <Label htmlFor="smtp-pass">SMTP Password</Label>
            <Input id="smtp-pass" type="password" value={password} onChange={(e) => setPassword(e.currentTarget.value)} />
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={spfConfigured} onChange={(e) => setSpfConfigured(e.currentTarget.checked)} />
            SPF DNS Verified
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={dkimConfigured} onChange={(e) => setDkimConfigured(e.currentTarget.checked)} />
            DKIM Signing Verified
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={dmarcConfigured} onChange={(e) => setDmarcConfigured(e.currentTarget.checked)} />
            DMARC Policy Active
          </label>
        </div>
        <Button type="button" size="sm" onClick={handleSave}>Save SMTP Configuration</Button>
        {savedMsg && <p className="text-xs text-primary" role="status">{savedMsg}</p>}
      </CardContent>
    </Card>
  );
}
