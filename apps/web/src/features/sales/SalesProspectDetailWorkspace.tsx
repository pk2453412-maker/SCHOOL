"use client";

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
import { ArrowLeft, Rocket } from "lucide-react";
import {
  ALLOWED_PROSPECT_TRANSITIONS,
  formatEnumLabel,
  formatSalesDate,
  formatSalesDateTime,
  SalesErrorBanner,
  SalesStatusBadge,
  salesApiFetch,
} from "./sales-ui-helpers";

interface ProspectDetailResponse {
  prospect: {
    id: string;
    referenceCode: string;
    leadId: string;
    stage: string;
    schoolName: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    requirementsSummary: string | null;
    productInterests: string[];
    estimatedStudentCount: number | null;
    estimatedBranches: number;
    selectedPlanCode: string | null;
    selectedTemplateSlug: string | null;
    targetTimeline: string | null;
    notes: string | null;
    convertedAt: string;
    lastInteractionAt: string | null;
    nextFollowUpAt: string | null;
    lead: {
      id: string;
      referenceCode: string;
      city: string;
      stateProvince: string | null;
      contactRole: string | null;
      schoolType: string | null;
      status: string;
      activities: Array<{
        id: string;
        activityType: string;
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
      }>;
    };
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
    } | null;
  };
  canManage: boolean;
  canBookDemo: boolean;
  canManageOnboarding: boolean;
}

export function SalesProspectDetailWorkspace({ prospectId }: { prospectId: string }) {
  const [data, setData] = useState<ProspectDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [startingOnboarding, setStartingOnboarding] = useState(false);

  const [stage, setStage] = useState("");
  const [targetTimeline, setTargetTimeline] = useState("");
  const [requirementsSummary, setRequirementsSummary] = useState("");
  const [notes, setNotes] = useState("");
  const [activityNote, setActivityNote] = useState("");
  const [lostReason, setLostReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await salesApiFetch<ProspectDetailResponse>(
        `/api/v1/platform/sales/prospects/${prospectId}`,
      );
      setData(res);
      setStage(res.prospect.stage);
      setTargetTimeline(res.prospect.targetTimeline ?? "");
      setRequirementsSummary(res.prospect.requirementsSummary ?? "");
      setNotes(res.prospect.notes ?? "");
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [prospectId]);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  if (loading && !data) return <PageSkeleton />;
  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link href="/admin/sales/prospects" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to Prospects
        </Link>
        <SalesErrorBanner error={error} onRetry={() => void load()} />
      </div>
    );
  }
  if (!data) return null;

  const { prospect, canManage, canManageOnboarding } = data;
  const stageChoices = Array.from(
    new Set([prospect.stage, ...(ALLOWED_PROSPECT_TRANSITIONS[prospect.stage] ?? [])]),
  );

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch(`/api/v1/platform/sales/prospects/${prospect.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          stage: stage !== prospect.stage ? stage : undefined,
          targetTimeline: targetTimeline || null,
          requirementsSummary: requirementsSummary || null,
          notes: notes || null,
          activityNote: activityNote.trim() || undefined,
          lostReason: stage === "LOST" ? lostReason.trim() || undefined : undefined,
        }),
      });
      setActivityNote("");
      setFeedback("Prospect updated and synchronized with lead history.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleStartOnboarding() {
    setStartingOnboarding(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch("/api/v1/platform/sales/onboarding", {
        method: "POST",
        body: JSON.stringify({ leadId: prospect.leadId }),
      });
      setFeedback("School onboarding handoff started.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setStartingOnboarding(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/sales/prospects" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to Prospects
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <SalesStatusBadge status={prospect.stage} />
          <Badge variant="outline" className="font-mono text-xs">{prospect.referenceCode}</Badge>
          <Button asChild size="sm" variant="outline">
            <Link href={`/admin/sales/leads/${prospect.leadId}`}>View Linked Lead</Link>
          </Button>
        </div>
      </div>

      {error ? <SalesErrorBanner error={error} onRetry={() => void load()} /> : null}
      {feedback ? <InlineAlert variant="success">{feedback}</InlineAlert> : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{prospect.schoolName}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Primary contact</p>
              <p className="font-medium">{prospect.contactName}</p>
              {prospect.lead.contactRole && <p className="text-xs text-muted-foreground">{prospect.lead.contactRole}</p>}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Email &amp; phone</p>
              <p className="break-all">{prospect.contactEmail}</p>
              <p className="text-xs text-muted-foreground">{prospect.contactPhone}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Location &amp; type</p>
              <p>{[prospect.lead.city, prospect.lead.stateProvince].filter(Boolean).join(", ")}</p>
              <p className="text-xs text-muted-foreground">{prospect.lead.schoolType ?? "School"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Scale &amp; target timeline</p>
              <p>{prospect.estimatedStudentCount ?? "—"} students · {prospect.estimatedBranches} branch(es)</p>
              <p className="text-xs text-muted-foreground">Timeline: {prospect.targetTimeline ?? "Unspecified"}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-muted-foreground">Product interests</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {prospect.productInterests.map((i) => (
                  <Badge key={i} variant="secondary">{i}</Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Linked onboarding</p>
              {prospect.onboarding ? (
                <Link href={`/admin/sales/onboarding/${prospect.onboarding.id}`} className="mt-1 inline-block">
                  <SalesStatusBadge status={prospect.onboarding.stage} />
                </Link>
              ) : canManageOnboarding && ["PROPOSAL_SENT", "NEGOTIATION", "WON"].includes(prospect.stage) ? (
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-1"
                  onClick={() => void handleStartOnboarding()}
                  loading={startingOnboarding}
                >
                  <Rocket aria-hidden="true" className="mr-1.5 size-3.5" />
                  Start Onboarding
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground mt-1">Not initiated</p>
              )}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Next follow-up</p>
              <p className="text-xs mt-1">{formatSalesDateTime(prospect.nextFollowUpAt)}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Opportunity Stage &amp; Requirements</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="pr-stage" className="text-xs">Stage</Label>
                  <NativeSelect
                    id="pr-stage"
                    disabled={!canManage}
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                  >
                    {stageChoices.map((st) => (
                      <option key={st} value={st}>{formatEnumLabel(st)}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pr-timeline" className="text-xs">Target rollout timeline</Label>
                  <Input
                    id="pr-timeline"
                    disabled={!canManage}
                    placeholder="e.g., Q1 2027 / April session"
                    value={targetTimeline}
                    onChange={(e) => setTargetTimeline(e.target.value)}
                  />
                </div>
              </div>
              {stage === "LOST" && (
                <div className="space-y-1">
                  <Label htmlFor="pr-lost" className="text-xs">Lost reason</Label>
                  <Input id="pr-lost" value={lostReason} onChange={(e) => setLostReason(e.target.value)} />
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="pr-req" className="text-xs">Identified requirements</Label>
                <Textarea id="pr-req" rows={2} disabled={!canManage} value={requirementsSummary} onChange={(e) => setRequirementsSummary(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pr-notes" className="text-xs">Opportunity notes</Label>
                <Textarea id="pr-notes" rows={2} disabled={!canManage} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pr-act" className="text-xs">Log interaction summary</Label>
                <Input id="pr-act" disabled={!canManage} placeholder="Optional interaction note..." value={activityNote} onChange={(e) => setActivityNote(e.target.value)} />
              </div>
              {canManage && (
                <Button type="submit" size="sm" loading={saving} loadingLabel="Saving...">
                  Update Prospect
                </Button>
              )}
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Demo &amp; Follow-up History</CardTitle>
            <Link href="/admin/sales/demos" className="text-xs text-primary hover:underline">All demos</Link>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Demos</p>
              {prospect.demoRequests.length === 0 ? (
                <p className="text-xs text-muted-foreground">No demos recorded.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {prospect.demoRequests.map((d) => (
                    <li key={d.id} className="flex items-center justify-between py-2">
                      <Link href={`/admin/sales/demos/${d.id}`} className="font-mono text-xs text-primary hover:underline">
                        {d.referenceCode} ({formatEnumLabel(d.demoType)})
                      </Link>
                      <SalesStatusBadge status={d.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-border pt-3">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Follow-ups</p>
              {prospect.lead.tasks.length === 0 ? (
                <p className="text-xs text-muted-foreground">No follow-ups recorded.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {prospect.lead.tasks.map((t) => (
                    <li key={t.id} className="flex items-center justify-between py-2">
                      <div>
                        <p className="font-medium text-xs">{t.title}</p>
                        <p className="text-xs text-muted-foreground">{formatSalesDate(t.dueAt)}</p>
                      </div>
                      <SalesStatusBadge status={t.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Combined Interaction Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border text-sm">
              {prospect.lead.activities.map((a) => (
                <li key={a.id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className="text-xs">{a.activityType}</Badge>
                    <span className="text-xs text-muted-foreground">{formatSalesDateTime(a.createdAt)}</span>
                  </div>
                  <p>{a.summary}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
