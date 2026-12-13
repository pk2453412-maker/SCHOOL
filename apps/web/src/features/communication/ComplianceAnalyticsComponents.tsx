"use client";

import { useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, NativeSelect } from "@arclivo/ui";

export function NotificationCenter() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Real-Time Notification Stream</CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">
        Connected to durable PostgreSQL notification storage with Server-Sent Events live updates and standards Web Push.
      </CardContent>
    </Card>
  );
}

export function NotificationPreferenceForm({
  onSave,
}: {
  onSave?: (prefs: Record<string, unknown>) => Promise<void>;
}) {
  const [inAppEnabled, setInAppEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(true);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Personal Notification Preferences</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={inAppEnabled} onChange={(e) => setInAppEnabled(e.currentTarget.checked)} />
          In-App Portal Alerts
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={emailEnabled} onChange={(e) => setEmailEnabled(e.currentTarget.checked)} />
          Authorized Email Notifications
        </label>
        <Button type="button" size="sm" onClick={() => onSave?.({ inAppEnabled, emailEnabled })}>
          Save Preferences
        </Button>
      </CardContent>
    </Card>
  );
}

export function ConsentManager({
  consents,
  suppressions,
  onToggleSuppression,
}: {
  consents: Array<{ id: string; subjectType: string; channel: string; purpose: string; status: string }>;
  suppressions: Array<{ id: string; channel: string; endpoint: string; reason: string; isActive: boolean }>;
  onToggleSuppression?: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [channel, setChannel] = useState("WHATSAPP");
  const [endpoint, setEndpoint] = useState("");
  const [reason, setReason] = useState("USER_OPT_OUT");

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Add Suppression / Opt-Out Entry</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="sup-ch">Channel</Label>
            <NativeSelect id="sup-ch" value={channel} onChange={(e) => setChannel(e.currentTarget.value)}>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="EMAIL">Email</option>
              <option value="SMS">SMS</option>
            </NativeSelect>
          </div>
          <div>
            <Label htmlFor="sup-ep">Phone / Email Endpoint</Label>
            <Input id="sup-ep" value={endpoint} onChange={(e) => setEndpoint(e.currentTarget.value)} />
          </div>
          <div>
            <Label htmlFor="sup-rsn">Reason</Label>
            <Input id="sup-rsn" value={reason} onChange={(e) => setReason(e.currentTarget.value)} />
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => onToggleSuppression?.({ action: "ADD", channel, endpoint, reason })}
          >
            Suppress Endpoint
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Active Suppressions ({suppressions.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {suppressions.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded border border-border p-2">
                <span>
                  <Badge variant="outline" className="mr-1.5">{s.channel}</Badge>
                  {s.endpoint} ({s.reason})
                </span>
                {onToggleSuppression && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => onToggleSuppression({ action: "CLEAR", suppressionId: s.id })}
                  >
                    Clear
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Consent Ledger ({consents.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {consents.slice(0, 15).map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded border border-border p-2">
                <span>{c.subjectType} · {c.channel} · {c.purpose}</span>
                <Badge>{c.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function CommunicationReportFilters({
  channel,
  onChannelChange,
}: {
  channel: string;
  onChannelChange: (c: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <NativeSelect
        aria-label="Filter delivery channel"
        value={channel}
        onChange={(e) => onChannelChange(e.currentTarget.value)}
        className="h-8 w-44 text-xs"
      >
        <option value="">All channels</option>
        <option value="WHATSAPP">WhatsApp</option>
        <option value="EMAIL">Email</option>
        <option value="SMS">SMS</option>
        <option value="WEB_PUSH">Web Push</option>
        <option value="IN_APP">In-App</option>
      </NativeSelect>
      <a href="/api/v1/school/communication/reports/export">
        <Button type="button" size="sm" variant="outline">
          <Download className="mr-1.5 size-3.5" aria-hidden="true" />
          Export Formula-Safe CSV
        </Button>
      </a>
    </div>
  );
}

export function FailedMessageManager({
  messageId,
  onRetry,
}: {
  messageId: string;
  onRetry: (id: string) => Promise<void>;
}) {
  return (
    <Button type="button" size="sm" variant="outline" onClick={() => onRetry(messageId)}>
      <RotateCcw className="mr-1 size-3" aria-hidden="true" />
      Retry
    </Button>
  );
}

export function DeliveryStatusTable({
  logs,
  onRetry,
}: {
  logs: Array<{
    id: string;
    channel: string;
    purpose: string;
    recipientAddress: string;
    status: string;
    isSimulated: boolean;
    createdAt: string;
  }>;
  onRetry?: (id: string) => Promise<void>;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/50 text-muted-foreground">
          <tr>
            <th className="p-2.5">Channel</th>
            <th className="p-2.5">Purpose</th>
            <th className="p-2.5">Recipient</th>
            <th className="p-2.5">Status</th>
            <th className="p-2.5">Mode</th>
            <th className="p-2.5">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-card">
          {logs.map((row) => (
            <tr key={row.id}>
              <td className="p-2.5 font-medium">{row.channel}</td>
              <td className="p-2.5">{row.purpose}</td>
              <td className="p-2.5">{row.recipientAddress}</td>
              <td className="p-2.5">
                <Badge variant={row.status === "FAILED" ? "destructive" : "default"}>
                  {row.status}
                </Badge>
              </td>
              <td className="p-2.5">{row.isSimulated ? "Simulated" : "Authoritative"}</td>
              <td className="p-2.5">
                {row.status === "FAILED" && onRetry && (
                  <FailedMessageManager messageId={row.id} onRetry={onRetry} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CommunicationBudgetEditor({
  onSaveBudget,
}: {
  onSaveBudget?: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const now = new Date();
  const defaultMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const [monthKey, setMonthKey] = useState(defaultMonth);
  const [monthlyBudgetMinor, setMonthlyBudgetMinor] = useState("500000");
  const [dailyMessageLimit, setDailyMessageLimit] = useState("5000");
  const [saved, setSaved] = useState("");

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Monthly Budget & Rate-Limit Policy</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="bgt-month">Billing Month (YYYY-MM)</Label>
            <Input id="bgt-month" value={monthKey} onChange={(e) => setMonthKey(e.currentTarget.value)} />
          </div>
          <div>
            <Label htmlFor="bgt-cap">Monthly Cap (Minor Units / Paise)</Label>
            <Input id="bgt-cap" value={monthlyBudgetMinor} onChange={(e) => setMonthlyBudgetMinor(e.currentTarget.value)} />
          </div>
          <div>
            <Label htmlFor="bgt-daily">Daily Sending Limit</Label>
            <Input id="bgt-daily" value={dailyMessageLimit} onChange={(e) => setDailyMessageLimit(e.currentTarget.value)} />
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={async () => {
            await onSaveBudget?.({
              monthKey,
              currency: "INR",
              monthlyBudgetMinor: Number(monthlyBudgetMinor) || 0,
              dailyMessageLimit: Number(dailyMessageLimit) || 500,
            });
            setSaved("Budget ceiling and daily message limit updated.");
          }}
        >
          Save Budget Policy
        </Button>
        {saved && <p className="text-xs text-primary" role="status">{saved}</p>}
      </CardContent>
    </Card>
  );
}
