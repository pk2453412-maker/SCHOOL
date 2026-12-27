"use client";
import { SalesQuote } from "./SalesQuote";
import { SalesContact } from "./SalesContact";
import { salesInstant } from "./sales-time";

import { PartnerPicker } from "./partner-search";

import { SalesLink as Link } from "./sales-link";
import { startTransition, useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
  PageSkeleton,
  Textarea,
} from "@arclivo/ui";
import { ArrowLeft, CalendarPlus, CheckSquare, Edit3, Rocket, Sparkles } from "lucide-react";
import {
  ALLOWED_LEAD_TRANSITIONS,
  formatEnumLabel,
  formatSalesDate,
  formatSalesDateTime,
  SalesErrorBanner,
  SalesStatusBadge,
  salesApiFetch,
} from "./sales-ui-helpers";

interface LeadDetailResponse {
  lead: {
    id: string;
    referenceCode: string;
    inquiryType: string;
    status: string;
    contactName: string | null;
    email: string | null;
    phone: string;
    contactRole: string | null;
    schoolName: string;
    city: string;
    stateProvince: string | null;
    schoolType: string | null;
    estimatedStudentCount: number | null;
    estimatedBranches: number;
    productInterests: string[];
    selectedPlanCode: string | null;
    selectedTemplateSlug: string | null;
    existingSoftware: string | null;
    preferredContactMethod: string;
    preferredConsultationDate: string | null;
    notes: string | null;
    leadSource: string;
    sourcePage: string;
    assignedToUserId: string | null;
    followUpAt: string | null;
    lostReason: string | null;
    createdAt: string;
    updatedAt: string;
    activities: Array<{
      id: string;
      activityType: string;
      previousStatus: string | null;
      newStatus: string | null;
      summary: string;
      createdAt: string;
    }>;
    tasks: Array<{
      id: string;
      title: string;
      followUpType: string;
      priority: string;
      status: string;
      dueAt: string;
      completedAt: string | null;
      outcomeNotes: string | null;
    }>;
    consents: Array<{
      id: string;
      purpose: string;
      granted: boolean;
      policyVersion: string;
      capturedAt: string;
    }>;
    prospect: {
      id: string;
      referenceCode: string;
      stage: string;
      convertedAt: string;
      targetTimeline: string | null;
    } | null;
    demoRequests: Array<{
      id: string;
      referenceCode: string;
      demoType: string;
      status: string;
      requestedDate: string | null;
      confirmedAt: string | null;
    }>;
    onboarding: {
      id: string;
      referenceCode: string;
      stage: string;
      responsibleDepartment: string;
      updatedAt: string;
    } | null;
  };
  canAssignAll: boolean;
  canManage: boolean;
  canConvertProspect: boolean;
  canBookDemo: boolean;
  canManageOnboarding: boolean;
}

export function SalesLeadDetailWorkspace({ leadId }: { leadId: string }) {
  const [data, setData] = useState<LeadDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState("");
  const [lostReason, setLostReason] = useState("");
  const [note, setNote] = useState("");
  const [savingWorkflow, setSavingWorkflow] = useState(false);

  const [followUpTitle, setFollowUpTitle] = useState("");
  const [followUpDueAt, setFollowUpDueAt] = useState("");
  const [followUpType, setFollowUpType] = useState("CALL");
  const [followUpPriority, setFollowUpPriority] = useState("MEDIUM");
  const [creatingFollowUp, setCreatingFollowUp] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    contactName: "",
    email: "",
    phone: "",
    contactRole: "",
    city: "",
    stateProvince: "",
    schoolType: "",
    estimatedStudentCount: "",
    estimatedBranches: "1",
    selectedPlanCode: "",
    selectedTemplateSlug: "",
    existingSoftware: "",
    notes: "",
  });

  const [demoOpen, setDemoOpen] = useState(false);
  const [bookingDemo, setBookingDemo] = useState(false);
  const [demoForm, setDemoForm] = useState({
    demoType: "PLATFORM_WALKTHROUGH",
    requestedDate: "",
    preferredTimeSlot: "11:00 AM - 11:45 AM",
    timezone: "Asia/Kolkata",
    notes: "",
  });

  const [converting, setConverting] = useState(false);
  const [startingOnboarding, setStartingOnboarding] = useState(false);

  const [assigning, setAssigning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await salesApiFetch<LeadDetailResponse>(`/api/v1/platform/sales/leads/${leadId}`);
      setData(res);
      setNextStatus(res.lead.status);
      setLostReason(res.lead.lostReason ?? "");
      setEditForm({
        contactName: res.lead.contactName ?? "",
        email: res.lead.email ?? "",
        phone: res.lead.phone,
        contactRole: res.lead.contactRole ?? "",
        city: res.lead.city,
        stateProvince: res.lead.stateProvince ?? "",
        schoolType: res.lead.schoolType ?? "",
        estimatedStudentCount: res.lead.estimatedStudentCount ? String(res.lead.estimatedStudentCount) : "",
        estimatedBranches: String(res.lead.estimatedBranches),
        selectedPlanCode: res.lead.selectedPlanCode ?? "",
        selectedTemplateSlug: res.lead.selectedTemplateSlug ?? "",
        existingSoftware: res.lead.existingSoftware ?? "",
        notes: res.lead.notes ?? "",
      });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  if (loading && !data) {
    return <PageSkeleton />;
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link href="/admin/sales/leads" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to Leads
        </Link>
        <SalesErrorBanner error={error} onRetry={() => void load()} />
      </div>
    );
  }

  if (!data) return null;

  const { lead, canManage, canAssignAll, canConvertProspect, canBookDemo, canManageOnboarding } = data;
  const allowedTargets = ALLOWED_LEAD_TRANSITIONS[lead.status] ?? [];
  const statusChoices = Array.from(new Set([lead.status, ...allowedTargets]));

  async function saveWorkflow(e: FormEvent) {
    e.preventDefault();
    if (savingWorkflow || assigning || !canManage) return;
    setSavingWorkflow(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch(`/api/v1/platform/sales/leads/${lead.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          expectedStatus: lead.status,
          status: nextStatus !== lead.status ? nextStatus : undefined,
          lostReason: nextStatus === "LOST" ? lostReason.trim() || undefined : undefined,
          note: note.trim() || undefined,
        }),
      });
      setNote("");
      setFeedback("Lead workflow and activity history updated.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setSavingWorkflow(false);
    }
  }

  async function saveEditDetails(e: FormEvent) {
    e.preventDefault();
    setSavingEdit(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch(`/api/v1/platform/sales/leads/${lead.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          contactName: editForm.contactName || undefined,
          email: editForm.email,
          phone: editForm.phone,
          contactRole: editForm.contactRole || undefined,
          city: editForm.city,
          stateProvince: editForm.stateProvince || undefined,
          schoolType: editForm.schoolType || null,
          estimatedStudentCount: editForm.estimatedStudentCount
            ? Number(editForm.estimatedStudentCount)
            : null,
          estimatedBranches: Number(editForm.estimatedBranches || "1"),
          selectedPlanCode: editForm.selectedPlanCode || null,
          selectedTemplateSlug: editForm.selectedTemplateSlug || null,
          existingSoftware: editForm.existingSoftware || null,
          notes: editForm.notes || null,
        }),
      });
      setEditOpen(false);
      setFeedback("School and contact qualification fields updated.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setSavingEdit(false);
    }
  }

  async function submitFollowUp(e: FormEvent) {
    e.preventDefault();
    setCreatingFollowUp(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch("/api/v1/platform/sales/follow-ups", {
        method: "POST",
        body: JSON.stringify({
          leadId: lead.id,
          title: followUpTitle,
          followUpType,
          priority: followUpPriority,
          dueAt: salesInstant(followUpDueAt),
        }),
      });
      setFollowUpTitle("");
      setFollowUpDueAt("");
      setFeedback("Follow-up task scheduled.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setCreatingFollowUp(false);
    }
  }

  async function handleConvertProspect() {
    setConverting(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch(`/api/v1/platform/sales/leads/${lead.id}/convert`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setFeedback("Lead converted into a qualified prospect.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setConverting(false);
    }
  }

  async function submitDemoBooking(e: FormEvent) {
    e.preventDefault();
    setBookingDemo(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch("/api/v1/platform/sales/demos", {
        method: "POST",
        body: JSON.stringify({
          leadId: lead.id,
          demoType: demoForm.demoType,
          requestedDate: demoForm.requestedDate
            ? salesInstant(demoForm.requestedDate)
            : undefined,
          preferredTimeSlot: demoForm.preferredTimeSlot || undefined,
          timezone: demoForm.timezone,
          notes: demoForm.notes || undefined,
        }),
      });
      setDemoOpen(false);
      setFeedback("Demo request recorded cleanly.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBookingDemo(false);
    }
  }

  async function handleStartOnboarding() {
    if (startingOnboarding || lead.onboarding || !canManageOnboarding || !["PROPOSAL_SENT", "NEGOTIATION", "WON"].includes(lead.status)) return;
    setStartingOnboarding(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch("/api/v1/platform/sales/onboarding", {
        method: "POST",
        body: JSON.stringify({ leadId: lead.id }),
      });
      setFeedback("School onboarding handoff record created.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setStartingOnboarding(false);
    }
  }

  async function assignRepresentative(userId: string, requirePartner: boolean) {
    if (assigning || !canAssignAll || userId === lead.assignedToUserId) return;
    setAssigning(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch(`/api/v1/platform/sales/leads/${lead.id}`, {
        method: "POST",
        body: JSON.stringify({ assignedToUserId: userId, previousAssignee: lead.assignedToUserId, requirePartner }),
      });
      setFeedback("Lead assigned.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setAssigning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/sales/leads" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to Leads
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <SalesContact phone={lead.phone} />
          {canManage && lead.status !== "LOST" && <SalesQuote leadId={lead.id} students={lead.estimatedStudentCount} refresh={load} />}
          <SalesStatusBadge status={lead.status} />
          <Badge variant="outline" className="font-mono text-xs">{lead.referenceCode}</Badge>
          {canManage && (
            <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
              <Edit3 aria-hidden="true" className="mr-1.5 size-3.5" />
              Edit details
            </Button>
          )}
          {canConvertProspect && !lead.prospect && lead.status !== "LOST" && (
            <Button size="sm" onClick={() => void handleConvertProspect()} loading={converting} loadingLabel="Converting...">
              <Sparkles aria-hidden="true" className="mr-1.5 size-3.5" />
              Convert to Prospect
            </Button>
          )}
        </div>
      </div>

      {error ? <SalesErrorBanner error={error} onRetry={() => void load()} /> : null}
      {feedback ? <InlineAlert variant="success">{feedback}</InlineAlert> : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{lead.schoolName}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Contact person</p>
              <p className="font-medium">{lead.contactName || "Contact not added"}</p>
              {lead.contactRole && <p className="text-xs text-muted-foreground">{lead.contactRole}</p>}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Email &amp; phone</p>
              <p className="break-all">{lead.email || "Email not added"}</p>
              <p className="text-xs text-muted-foreground">{lead.phone} ({lead.preferredContactMethod})</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Location</p>
              <p>{[lead.city, lead.stateProvince].filter(Boolean).join(", ")}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Institution scale</p>
              <p>
                {lead.estimatedStudentCount ? `${lead.estimatedStudentCount} students` : "Student count optional"}
                {" · "}
                {lead.estimatedBranches} branch(es)
              </p>
              <p className="text-xs text-muted-foreground">{lead.schoolType ?? "Type not specified"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Lead source</p>
              <p>{lead.leadSource} ({formatEnumLabel(lead.inquiryType)})</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Current software / plan</p>
              <p>{lead.existingSoftware ?? "None stated"}</p>
              <p className="text-xs text-muted-foreground">
                Plan: {lead.selectedPlanCode ?? "—"} · Template: {lead.selectedTemplateSlug ?? "—"}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-muted-foreground">Requirements &amp; interests</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {lead.productInterests.map((item) => (
                  <Badge key={item} variant="secondary">{item}</Badge>
                ))}
              </div>
            </div>
            {lead.notes && (
              <div className="sm:col-span-2">
                <p className="text-xs text-muted-foreground">Notes</p>
                <p className="mt-0.5 whitespace-pre-wrap text-sm">{lead.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pipeline Stage &amp; Interaction Log</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={saveWorkflow} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="lead-status-select" className="text-xs">Pipeline status</Label>
                <NativeSelect
                  id="lead-status-select"
                  disabled={!canManage}
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                >
                  {statusChoices.map((st) => (
                    <option key={st} value={st}>
                      {formatEnumLabel(st)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              {nextStatus === "LOST" && (
                <div className="space-y-1">
                  <Label htmlFor="lead-lost-reason" className="text-xs">Lost reason</Label>
                  <Input
                    id="lead-lost-reason"
                    maxLength={500}
                    disabled={!canManage}
                    placeholder="Budget, timing, or current vendor lock-in..."
                    value={lostReason}
                    onChange={(e) => setLostReason(e.target.value)}
                  />
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="lead-note-input" className="text-xs">Call or interaction note</Label>
                <Textarea
                  id="lead-note-input"
                  maxLength={1500}
                  rows={3}
                  disabled={!canManage}
                  placeholder="Record call outcome, requirements discovered, or next steps..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              {canManage && (
                <Button type="submit" size="sm" disabled={assigning || savingWorkflow || (nextStatus === lead.status && !note.trim() &&
                  (nextStatus !== "LOST" || lostReason.trim() === (lead.lostReason ?? "")))} loading={savingWorkflow} loadingLabel="Saving...">
                  Save Workflow Update
                </Button>
              )}
            </form>

            {canAssignAll && <PartnerPicker key={lead.assignedToUserId ?? "new"} currentId={lead.assignedToUserId}
              pending={assigning || savingWorkflow} onAssign={assignRepresentative} />}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Prospect</CardTitle>
            <Sparkles aria-hidden="true" className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {lead.prospect ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{lead.prospect.referenceCode}</span>
                  <SalesStatusBadge status={lead.prospect.stage} />
                </div>
                <p className="text-xs text-muted-foreground">
                  Converted {formatSalesDate(lead.prospect.convertedAt)}
                </p>
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link href={`/admin/sales/prospects/${lead.prospect.id}`}>Open Prospect Detail</Link>
                </Button>
              </>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">
                  Not yet converted into a qualified prospect.
                </p>
                {canConvertProspect && lead.status !== "LOST" && (
                  <Button size="sm" variant="secondary" onClick={() => void handleConvertProspect()} loading={converting}>
                    Convert to Prospect
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Demo Requests ({lead.demoRequests.length})</CardTitle>
            {canBookDemo && (
              <Button size="sm" variant="outline" onClick={() => setDemoOpen(true)}>
                <CalendarPlus aria-hidden="true" className="mr-1.5 size-3.5" />
                Book Demo
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {lead.demoRequests.length === 0 ? (
              <p className="text-xs text-muted-foreground">No demo requests linked yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {lead.demoRequests.map((demo) => (
                  <li key={demo.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <Link href={`/admin/sales/demos/${demo.id}`} className="font-mono text-xs text-primary hover:underline">
                        {demo.referenceCode}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {demo.confirmedAt ? formatSalesDateTime(demo.confirmedAt) : formatSalesDate(demo.requestedDate)}
                      </p>
                    </div>
                    <SalesStatusBadge status={demo.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">School Onboarding</CardTitle>
            <Rocket aria-hidden="true" className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {lead.onboarding ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{lead.onboarding.referenceCode}</span>
                  <SalesStatusBadge status={lead.onboarding.stage} />
                </div>
                <p className="text-xs text-muted-foreground">
                  Dept: {formatEnumLabel(lead.onboarding.responsibleDepartment)}
                </p>
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link href={`/admin/sales/onboarding/${lead.onboarding.id}`}>Open Onboarding Handoff</Link>
                </Button>
              </>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">
                  {["PROPOSAL_SENT", "NEGOTIATION", "WON"].includes(lead.status)
                    ? "Eligible to initiate sales-to-operations onboarding handoff."
                    : "Advance lead to Proposal Sent, Negotiation, or Won to start onboarding handoff."}
                </p>
                {canManageOnboarding && ["PROPOSAL_SENT", "NEGOTIATION", "WON"].includes(lead.status) && (
                  <Button size="sm" variant="secondary" onClick={() => void handleStartOnboarding()} loading={startingOnboarding}>
                    Start Onboarding Handoff
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Follow-ups ({lead.tasks.length})</CardTitle>
            <Link href="/admin/sales/follow-ups" className="text-xs font-medium text-primary hover:underline">
              Open Follow-up Queue
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {canManage && (
              <form onSubmit={submitFollowUp} className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  <CheckSquare aria-hidden="true" className="size-3.5" />
                  Schedule Follow-up
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    required
                    placeholder="Follow-up action title..."
                    value={followUpTitle}
                    onChange={(e) => setFollowUpTitle(e.target.value)}
                    className="sm:col-span-2"
                  />
                  <Input
                    required
                    type="datetime-local"
                    aria-label="Follow-up due date and time"
                    value={followUpDueAt}
                    onChange={(e) => setFollowUpDueAt(e.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <NativeSelect
                      aria-label="Follow-up type"
                      value={followUpType}
                      onChange={(e) => setFollowUpType(e.target.value)}
                    >
                      <option value="CALL">Call</option>
                      <option value="EMAIL">Email</option>
                      <option value="MEETING">Meeting</option>
                      <option value="DEMO_FOLLOW_UP">Demo Follow-up</option>
                      <option value="PROPOSAL_REVIEW">Proposal Review</option>
                    </NativeSelect>
                    <NativeSelect
                      aria-label="Follow-up priority"
                      value={followUpPriority}
                      onChange={(e) => setFollowUpPriority(e.target.value)}
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </NativeSelect>
                  </div>
                </div>
                <Button type="submit" size="sm" loading={creatingFollowUp} loadingLabel="Scheduling...">
                  Add Follow-up
                </Button>
              </form>
            )}
            {lead.tasks.length === 0 ? (
              <p className="text-xs text-muted-foreground">No follow-up tasks scheduled for this lead.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {lead.tasks.map((task) => (
                  <li key={task.id} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium">{task.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {task.followUpType} · Priority: {task.priority} · Due {formatSalesDateTime(task.dueAt)}
                      </p>
                      {task.outcomeNotes && (
                        <p className="mt-0.5 text-xs text-muted-foreground">Outcome: {task.outcomeNotes}</p>
                      )}
                    </div>
                    <SalesStatusBadge status={task.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Activity Timeline ({lead.activities.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {lead.activities.length === 0 ? (
              <p className="text-xs text-muted-foreground">No activity recorded yet.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {lead.activities.map((act) => (
                  <li key={act.id} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="outline" className="text-xs">{act.activityType}</Badge>
                      <span className="text-xs text-muted-foreground">{formatSalesDateTime(act.createdAt)}</span>
                    </div>
                    <p className="text-sm">{act.summary}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Qualified Lead Information</DialogTitle>
            <DialogDescription>
              Update permitted contact, institution scale, and notes. Ownership assignment remains immutable.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveEditDetails} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="el-contact">Contact name</Label>
                <Input id="el-contact" value={editForm.contactName} onChange={(e) => setEditForm({ ...editForm, contactName: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="el-role">Contact role</Label>
                <Input id="el-role" value={editForm.contactRole} onChange={(e) => setEditForm({ ...editForm, contactRole: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="el-email">Contact email</Label>
                <Input id="el-email" type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="el-phone">Phone</Label>
                <Input id="el-phone" required value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="el-type">School type</Label>
                <Input id="el-type" value={editForm.schoolType} onChange={(e) => setEditForm({ ...editForm, schoolType: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="el-city">City</Label>
                <Input id="el-city" required value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="el-state">State / province</Label>
                <Input id="el-state" value={editForm.stateProvince} onChange={(e) => setEditForm({ ...editForm, stateProvince: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="el-students">Estimated students</Label>
                <Input id="el-students" type="number" min={10} max={100000} value={editForm.estimatedStudentCount} onChange={(e) => setEditForm({ ...editForm, estimatedStudentCount: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="el-branches">Branches</Label>
                <Input id="el-branches" type="number" min={1} max={500} value={editForm.estimatedBranches} onChange={(e) => setEditForm({ ...editForm, estimatedBranches: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="el-plan">Selected plan code</Label>
                <Input id="el-plan" value={editForm.selectedPlanCode} onChange={(e) => setEditForm({ ...editForm, selectedPlanCode: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="el-sw">Existing software</Label>
                <Input id="el-sw" value={editForm.existingSoftware} onChange={(e) => setEditForm({ ...editForm, existingSoftware: e.target.value })} />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="el-notes">Notes</Label>
                <Textarea id="el-notes" rows={3} value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button type="submit" loading={savingEdit} loadingLabel="Saving...">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={demoOpen} onOpenChange={setDemoOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Book Product Demo</DialogTitle>
            <DialogDescription>
              Schedule a demo request for {lead.schoolName}. Leave confirmed date blank on initial request until agreed with the school.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitDemoBooking} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="bd-type">Demo type</Label>
              <NativeSelect id="bd-type" value={demoForm.demoType} onChange={(e) => setDemoForm({ ...demoForm, demoType: e.target.value })}>
                <option value="PLATFORM_WALKTHROUGH">Platform Walkthrough</option>
                <option value="ERP_DEEP_DIVE">ERP Deep Dive</option>
                <option value="WEBSITE_BUILDER">Website Builder</option>
                <option value="MOBILE_APPS">Mobile Apps</option>
                <option value="MULTI_BRANCH">Multi-Branch</option>
              </NativeSelect>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="bd-date">Requested date</Label>
                <Input id="bd-date" type="datetime-local" value={demoForm.requestedDate} onChange={(e) => setDemoForm({ ...demoForm, requestedDate: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="bd-slot">Preferred time slot</Label>
                <Input id="bd-slot" value={demoForm.preferredTimeSlot} onChange={(e) => setDemoForm({ ...demoForm, preferredTimeSlot: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="bd-tz">Timezone</Label>
              <Input id="bd-tz" value={demoForm.timezone} onChange={(e) => setDemoForm({ ...demoForm, timezone: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bd-notes">Agenda / notes</Label>
              <Textarea id="bd-notes" rows={3} value={demoForm.notes} onChange={(e) => setDemoForm({ ...demoForm, notes: e.target.value })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDemoOpen(false)}>Cancel</Button>
              <Button type="submit" loading={bookingDemo} loadingLabel="Booking...">Create Demo Request</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
