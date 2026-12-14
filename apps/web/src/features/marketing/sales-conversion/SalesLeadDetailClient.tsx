"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input } from "@arclivo/ui";

interface LeadDetail {
  id: string;
  referenceCode: string;
  status: string;
  contactName: string;
  email: string;
  phone: string;
  contactRole: string;
  schoolName: string;
  city: string;
  stateProvince: string;
  estimatedStudentCount: number | null;
  estimatedBranches: number;
  productInterests: string[];
  selectedPlanCode: string | null;
  selectedTemplateSlug: string | null;
  notes: string | null;
  assignedToUserId: string | null;
  activities: { id: string; activityType: string; summary: string; createdAt: string }[];
}

export function SalesLeadDetailClient({ leadId }: { leadId: string }) {
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [canAssignAll, setCanAssignAll] = useState(false);
  const [note, setNote] = useState("");
  const [nextStatus, setNextStatus] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch(`/api/v1/platform/sales/leads/${leadId}`);
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      setError(b.error?.message ?? "Unable to load lead details.");
      return;
    }
    const body = await res.json();
    setLead(body.data.lead);
    setCanAssignAll(Boolean(body.data.canAssignAll));
    setNextStatus(body.data.lead.status);
  }

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/platform/sales/leads/${leadId}`)
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          const b = await res.json().catch(() => ({}));
          setError(b.error?.message ?? "Unable to load lead details.");
          return;
        }
        const body = await res.json();
        if (!active) return;
        setLead(body.data.lead);
        setCanAssignAll(Boolean(body.data.canAssignAll));
        setNextStatus(body.data.lead.status);
      })
      .catch(() => {
        if (active) setError("Unable to load lead details.");
      });
    return () => {
      active = false;
    };
  }, [leadId]);

  async function saveWorkflow() {
    setError(null);
    setFeedback(null);
    const res = await fetch(`/api/v1/platform/sales/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus || undefined,
        note: note.trim() || undefined,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error?.message ?? "Workflow update failed.");
      return;
    }
    setNote("");
    setFeedback("Lead activity updated.");
    await refresh();
  }

  async function assignRepresentative() {
    if (!assigneeId.trim()) return;
    setError(null);
    setFeedback(null);
    const res = await fetch(`/api/v1/platform/sales/leads/${leadId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assignedToUserId: assigneeId.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error?.message ?? "Assignment failed.");
      return;
    }
    setAssigneeId("");
    setFeedback("Lead assigned cleanly.");
    await refresh();
  }

  if (error && !lead) {
    return <InlineAlert variant="warning">{error}</InlineAlert>;
  }
  if (!lead) {
    return <p className="text-sm text-muted-foreground">Loading lead record...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/admin/sales" className="text-xs text-primary underline">
          ← Back to School Sales CRM
        </Link>
        <Badge variant="secondary">{lead.status}</Badge>
      </div>

      {error && <InlineAlert variant="warning">{error}</InlineAlert>}
      {feedback && <InlineAlert variant="success">{feedback}</InlineAlert>}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{lead.schoolName}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Reference:</span> {lead.referenceCode}</p>
            <p><span className="text-muted-foreground">Contact:</span> {lead.contactName} ({lead.contactRole})</p>
            <p><span className="text-muted-foreground">Email / Phone:</span> {lead.email} · {lead.phone}</p>
            <p><span className="text-muted-foreground">Location:</span> {lead.city}, {lead.stateProvince}</p>
            <p><span className="text-muted-foreground">Scale:</span> {lead.estimatedStudentCount ?? "Unspecified"} students · {lead.estimatedBranches} branch(es)</p>
            <p><span className="text-muted-foreground">Interests:</span> {lead.productInterests.join(", ")}</p>
            {lead.notes && <p><span className="text-muted-foreground">Notes:</span> {lead.notes}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Update Pipeline Stage &amp; Log Call Outcome</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="lead-status-select" className="text-xs font-medium">Pipeline Status</label>
              <select
                id="lead-status-select"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
              >
                <option value="NEW">NEW</option>
                <option value="ASSIGNED">ASSIGNED</option>
                <option value="CONTACTED">CONTACTED</option>
                <option value="QUALIFIED">QUALIFIED</option>
                <option value="DEMO_REQUESTED">DEMO_REQUESTED</option>
                <option value="DEMO_SCHEDULED">DEMO_SCHEDULED</option>
                <option value="DEMO_COMPLETED">DEMO_COMPLETED</option>
                <option value="PROPOSAL_SENT">PROPOSAL_SENT</option>
                <option value="NEGOTIATION">NEGOTIATION</option>
                <option value="WON">WON</option>
                <option value="LOST">LOST</option>
                <option value="ON_HOLD">ON_HOLD</option>
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="lead-note-input" className="text-xs font-medium">Activity Note</label>
              <Input
                id="lead-note-input"
                placeholder="Call outcome or follow-up summary..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            <Button onClick={() => void saveWorkflow()} size="sm">Save Workflow Update</Button>

            {canAssignAll && (
              <div className="border-t border-border pt-4 space-y-2">
                <label htmlFor="lead-assignee-input" className="text-xs font-medium">
                  Assign Platform Representative (User UUID)
                </label>
                <div className="flex gap-2">
                  <Input
                    id="lead-assignee-input"
                    placeholder="Platform rep user UUID"
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                  />
                  <Button onClick={() => void assignRepresentative()} variant="outline" size="sm">
                    Assign
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Audit &amp; Activity History</CardTitle></CardHeader>
        <CardContent>
          <ul className="divide-y divide-border text-sm">
            {lead.activities.map((act) => (
              <li key={act.id} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <Badge variant="outline" className="mr-2">{act.activityType}</Badge>
                  <span>{act.summary}</span>
                </div>
                <span className="text-xs text-muted-foreground">{act.createdAt}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
