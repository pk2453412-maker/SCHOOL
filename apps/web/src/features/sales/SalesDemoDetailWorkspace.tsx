"use client";
import { salesInstant } from "./sales-time";

import { SalesLink as Link } from "./sales-link";
import { startTransition, useCallback, useEffect, useState, type FormEvent } from "react";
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
  NativeSelect,
  PageSkeleton,
  Textarea,
} from "@arclivo/ui";
import { ArrowLeft } from "lucide-react";
import {
  ALLOWED_DEMO_TRANSITIONS,
  formatEnumLabel,
  formatSalesDateTime,
  SalesErrorBanner,
  SalesStatusBadge,
  salesApiFetch,
  toDateTimeLocalValue,
} from "./sales-ui-helpers";

interface DemoDetailResponse {
  demo: {
    id: string;
    referenceCode: string;
    leadId: string;
    prospectId: string | null;
    demoType: string;
    status: string;
    requestedDate: string | null;
    preferredTimeSlot: string | null;
    timezone: string;
    confirmedAt: string | null;
    rescheduledFrom: string | null;
    completedAt: string | null;
    cancelledAt: string | null;
    cancellationReason: string | null;
    requirementsSummary: string | null;
    notes: string | null;
    outcomeSummary: string | null;
    lead: {
      id: string;
      referenceCode: string;
      schoolName: string;
      contactName: string | null;
      contactRole: string | null;
      email: string | null;
      phone: string;
      city: string;
      stateProvince: string | null;
      activities: Array<{
        id: string;
        activityType: string;
        summary: string;
        createdAt: string;
      }>;
    };
    prospect: { id: string; referenceCode: string; stage: string } | null;
  };
  canBookDemos: boolean;
}

export function SalesDemoDetailWorkspace({ demoId }: { demoId: string }) {
  const [data, setData] = useState<DemoDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [status, setStatus] = useState("");
  const [confirmedAt, setConfirmedAt] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [cancellationReason, setCancellationReason] = useState("");
  const [outcomeSummary, setOutcomeSummary] = useState("");
  const [meeting,setMeeting] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await salesApiFetch<DemoDetailResponse>(`/api/v1/platform/sales/demos/${demoId}`);
      setData(res);
      setStatus(res.demo.status);
      setConfirmedAt(toDateTimeLocalValue(res.demo.confirmedAt ?? res.demo.requestedDate));
      setTimezone(res.demo.timezone);
      setCancellationReason(res.demo.cancellationReason ?? "");
      setOutcomeSummary(res.demo.outcomeSummary ?? "");
      const noteLines = (res.demo.notes ?? "").split("\n");
      const meeting = noteLines[0].match(/^Meeting: (https:\/\/\S+)$/)?.[1];
      setMeeting(meeting ?? "");
      setNotes((meeting ? noteLines.slice(1) : noteLines).join("\n"));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [demoId]);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  if (loading && !data) return <PageSkeleton />;
  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link href="/admin/sales/demos" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to Demo Requests
        </Link>
        <SalesErrorBanner error={error} onRetry={() => void load()} />
      </div>
    );
  }
  if (!data) return null;

  const { demo, canBookDemos } = data;
  const statusChoices = Array.from(
    new Set([demo.status, ...(ALLOWED_DEMO_TRANSITIONS[demo.status] ?? [])]),
  );

  async function handleUpdate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch(`/api/v1/platform/sales/demos/${demo.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: status !== demo.status ? status : undefined,
          confirmedAt:
            status === "CONFIRMED" || status === "RESCHEDULED"
              ? confirmedAt
                ? salesInstant(confirmedAt)
                : null
              : undefined,
          timezone,
          cancellationReason: status === "CANCELLED" ? cancellationReason || null : undefined,
          outcomeSummary: outcomeSummary || null,
          notes: [meeting && "Meeting: " + meeting, notes].filter(Boolean).join("\n") || null,
        }),
      });
      setFeedback("Demo schedule and status updated.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/sales/demos" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to Demo Requests
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <SalesStatusBadge status={demo.status} />
          <Badge variant="outline" className="font-mono text-xs">{demo.referenceCode}</Badge>
          <Button asChild size="sm" variant="outline">
            <Link href={`/admin/sales/leads/${demo.leadId}`}>Open Linked Lead</Link>
          </Button>
          {demo.prospect && (
            <Button asChild size="sm" variant="outline">
              <Link href={`/admin/sales/prospects/${demo.prospect.id}`}>Open Prospect</Link>
            </Button>
          )}
        </div>
      </div>

      {error ? <SalesErrorBanner error={error} onRetry={() => void load()} /> : null}
      {feedback ? <InlineAlert variant="success">{feedback}</InlineAlert> : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{demo.lead.schoolName}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Contact</p>
              <p className="font-medium">{demo.lead.contactName || "Contact not added"}</p>
              {demo.lead.contactRole && <p className="text-xs text-muted-foreground">{demo.lead.contactRole}</p>}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Email &amp; phone</p>
              <p className="break-all">{demo.lead.email || "Email not added"}</p>
              <p className="text-xs text-muted-foreground">{demo.lead.phone}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Requested schedule</p>
              <p>{formatSalesDateTime(demo.requestedDate)}</p>
              <p className="text-xs text-muted-foreground">
                Slot: {demo.preferredTimeSlot ?? "Flexible"} · {demo.timezone}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Confirmed schedule</p>
              <p className="font-medium">
                {demo.confirmedAt ? formatSalesDateTime(demo.confirmedAt) : "Not yet confirmed"}
              </p>
              {demo.rescheduledFrom && (
                <p className="text-xs text-muted-foreground">
                  Previously: {formatSalesDateTime(demo.rescheduledFrom)}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-muted-foreground">Demo type &amp; requirements</p>
              <p className="font-medium">{formatEnumLabel(demo.demoType)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {demo.requirementsSummary ?? "Standard Arclivo School Cloud walkthrough"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Scheduling &amp; Outcome Controls</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdate} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="dd-status" className="text-xs">Demo status</Label>
                  <NativeSelect
                    id="dd-status"
                    disabled={!canBookDemos || statusChoices.length <= 1}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {statusChoices.map((st) => (
                      <option key={st} value={st}>{formatEnumLabel(st)}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="dd-tz" className="text-xs">Timezone</Label>
                  <Input id="dd-tz" disabled={!canBookDemos} value={timezone} onChange={(e) => setTimezone(e.target.value)} />
                </div>
              </div>
              {(status === "CONFIRMED" || status === "RESCHEDULED") && (
                <div className="space-y-1">
                  <Label htmlFor="dd-confirmed" className="text-xs">
                    {status === "CONFIRMED" ? "Confirmed date & time *" : "Proposed new date & time"}
                  </Label>
                  <Input
                    id="dd-confirmed"
                    type="datetime-local"
                    required
                    disabled={!canBookDemos}
                    value={confirmedAt}
                    onChange={(e) => setConfirmedAt(e.target.value)}
                  />
                </div>
              )}
              {status === "CANCELLED" && (
                <div className="space-y-1">
                  <Label htmlFor="dd-cancel" className="text-xs">Cancellation reason</Label>
                  <Input id="dd-cancel" disabled={!canBookDemos} value={cancellationReason} onChange={(e) => setCancellationReason(e.target.value)} />
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="dd-outcome" className="text-xs">Outcome summary</Label>
                <Textarea id="dd-outcome" rows={2} disabled={!canBookDemos} value={outcomeSummary} onChange={(e) => setOutcomeSummary(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="meeting-url">Meeting link</Label>
                <Input id="meeting-url" type="url" pattern="https://.+" maxLength={700} disabled={!canBookDemos} value={meeting} onChange={e=>setMeeting(e.target.value)} />
                {meeting.startsWith("https://") && <a href={meeting} className="block text-sm text-primary" target="_blank" rel="noreferrer">Join meeting ↗</a>}
                <Label htmlFor="dd-notes" className="text-xs">Preparation notes</Label>
                <Textarea id="dd-notes" rows={2} disabled={!canBookDemos} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              {canBookDemos && (
                <Button type="submit" size="sm" loading={saving} loadingLabel="Saving...">
                  Save Demo Update
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                Times are entered in IST. Share the meeting link with the school after confirming.
              </p>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Related Lead Activity History</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border text-sm">
            {demo.lead.activities.map((act) => (
              <li key={act.id} className="space-y-1 py-2.5">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-xs">{act.activityType}</Badge>
                  <span className="text-xs text-muted-foreground">{formatSalesDateTime(act.createdAt)}</span>
                </div>
                <p>{act.summary}</p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
