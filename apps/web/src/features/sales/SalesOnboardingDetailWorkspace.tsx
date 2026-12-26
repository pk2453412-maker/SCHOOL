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
  Progress,
  Textarea,
} from "@arclivo/ui";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import {
  formatEnumLabel,
  formatSalesDateTime,
  SalesErrorBanner,
  SalesStatusBadge,
  salesApiFetch,
} from "./sales-ui-helpers";

interface OnboardingDetailResponse {
  onboarding: {
    id: string;
    referenceCode: string;
    leadId: string;
    prospectId: string | null;
    schoolId: string | null;
    stage: string;
    responsibleDepartment: string;
    schoolName: string;
    requirementsJson: {
      documentsUrl?: string | null;
      educationBoard?: string;
      schoolType?: string;
      estimatedStudentCount?: number;
      estimatedBranches?: number;
      selectedPlanCode?: string;
      selectedTemplateSlug?: string;
      preferredTimezone?: string;
      preferredDomainNote?: string;
      modulesRequested?: string[];
    };
    checklistJson: Record<string, boolean>;
    pendingRequirements: string | null;
    notes: string | null;
    submittedForReviewAt: string | null;
    updatedAt: string;
    lead: {
      id: string;
      referenceCode: string;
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
    school: {
      id: string;
      schoolCode: string;
      slug: string;
      name: string;
      status: string;
      provisioningRecord: { status: string; completedAt: string | null } | null;
      website: { publicationStatus: string } | null;
    } | null;
  };
  canProvisionSchools: boolean;
}

const CHECKLIST_ITEMS: Array<{ key: string; label: string }> = [
  { key: "discoveryNotesVerified", label: "Discovery & sales notes verified" },
  { key: "schoolProfileCollected", label: "School legal & board profile collected" },
  { key: "campusStructureConfirmed", label: "Campus / branch structure confirmed" },
  { key: "planAndModulesConfirmed", label: "Requested plan & ERP modules recorded" },
  { key: "websiteTemplateSelected", label: "Website template preference noted" },
  { key: "primaryContactVerified", label: "Primary school contact verified" },
  { key: "handoffPacketReviewed", label: "Handoff packet reviewed for admin provisioning" },
];

const SALES_STAGES = [
  "REQUIREMENTS_RECORDED",
  "SCHOOL_INFO_COLLECTED",
  "ADMINISTRATIVE_REVIEW",
  "PROVISIONING_PENDING",
] as const;

const OPERATIONAL_STAGES = [
  { stage: "SCHOOL_CONFIGURATION", dept: "PLATFORM_OPERATIONS", label: "School configuration (Super Admin)" },
  { stage: "WEBSITE_PREPARATION", dept: "WEBSITE_TEAM", label: "Website preparation (Website Designer)" },
  { stage: "TRAINING", dept: "IMPLEMENTATION_TRAINING", label: "School training & onboarding" },
  { stage: "IMPLEMENTATION_COMPLETED", dept: "IMPLEMENTATION_TRAINING", label: "Implementation completed" },
] as const;

export function SalesOnboardingDetailWorkspace({ onboardingId }: { onboardingId: string }) {
  const [data, setData] = useState<OnboardingDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [stage, setStage] = useState("");
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [documentsUrl,setDocumentsUrl] = useState("");
  const [educationBoard, setEducationBoard] = useState("");
  const [preferredTimezone, setPreferredTimezone] = useState("Asia/Kolkata");
  const [preferredDomainNote, setPreferredDomainNote] = useState("");
  const [selectedPlanCode, setSelectedPlanCode] = useState("");
  const [selectedTemplateSlug, setSelectedTemplateSlug] = useState("");
  const [pendingRequirements, setPendingRequirements] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await salesApiFetch<OnboardingDetailResponse>(
        `/api/v1/platform/sales/onboarding/${onboardingId}`,
      );
      setData(res);
      setStage(res.onboarding.stage);
      setChecklist(res.onboarding.checklistJson ?? {});
      setDocumentsUrl(res.onboarding.requirementsJson?.documentsUrl ?? "");
      setEducationBoard(res.onboarding.requirementsJson?.educationBoard ?? "");
      setPreferredTimezone(res.onboarding.requirementsJson?.preferredTimezone ?? "Asia/Kolkata");
      setPreferredDomainNote(res.onboarding.requirementsJson?.preferredDomainNote ?? "");
      setSelectedPlanCode(res.onboarding.requirementsJson?.selectedPlanCode ?? "");
      setSelectedTemplateSlug(res.onboarding.requirementsJson?.selectedTemplateSlug ?? "");
      setPendingRequirements(res.onboarding.pendingRequirements ?? "");
      setNotes(res.onboarding.notes ?? "");
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [onboardingId]);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  if (loading && !data) return <PageSkeleton />;
  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link href="/admin/sales/onboarding" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to School Onboarding
        </Link>
        <SalesErrorBanner error={error} onRetry={() => void load()} />
      </div>
    );
  }
  if (!data) return null;

  const { onboarding, canProvisionSchools } = data;
  const completedChecklistCount = CHECKLIST_ITEMS.filter((item) => checklist[item.key]).length;
  const checklistPct = Math.round((completedChecklistCount / CHECKLIST_ITEMS.length) * 100);
  const isSalesEditableStage = SALES_STAGES.includes(
    onboarding.stage as (typeof SALES_STAGES)[number],
  );

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch(`/api/v1/platform/sales/onboarding/${onboarding.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          stage: stage !== onboarding.stage ? stage : undefined,
          checklist: {
            discoveryNotesVerified: Boolean(checklist.discoveryNotesVerified),
            schoolProfileCollected: Boolean(checklist.schoolProfileCollected),
            campusStructureConfirmed: Boolean(checklist.campusStructureConfirmed),
            planAndModulesConfirmed: Boolean(checklist.planAndModulesConfirmed),
            websiteTemplateSelected: Boolean(checklist.websiteTemplateSelected),
            primaryContactVerified: Boolean(checklist.primaryContactVerified),
            handoffPacketReviewed: Boolean(checklist.handoffPacketReviewed),
          },
          requirements: {
            documentsUrl: documentsUrl.trim() || null,
            educationBoard: educationBoard || undefined,
            preferredTimezone: preferredTimezone || "Asia/Kolkata",
            preferredDomainNote: preferredDomainNote || undefined,
            selectedPlanCode: selectedPlanCode || undefined,
            selectedTemplateSlug: selectedTemplateSlug || undefined,
            estimatedBranches: onboarding.requirementsJson?.estimatedBranches ?? 1,
            estimatedStudentCount: onboarding.requirementsJson?.estimatedStudentCount,
            schoolType: onboarding.requirementsJson?.schoolType,
            modulesRequested: onboarding.requirementsJson?.modulesRequested ?? ["school-erp"],
          },
          pendingRequirements: pendingRequirements || null,
          notes: notes || null,
        }),
      });
      setFeedback("Onboarding handoff packet saved.");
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
        <Link href="/admin/sales/onboarding" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to School Onboarding
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <SalesStatusBadge status={onboarding.stage} />
          <Badge variant="outline">{formatEnumLabel(onboarding.responsibleDepartment)}</Badge>
          <Badge variant="outline" className="font-mono text-xs">{onboarding.referenceCode}</Badge>
          <Button asChild size="sm" variant="outline">
            <Link href={`/admin/sales/leads/${onboarding.leadId}`}>Linked Lead</Link>
          </Button>
          {onboarding.prospect && (
            <Button asChild size="sm" variant="outline">
              <Link href={`/admin/sales/prospects/${onboarding.prospect.id}`}>Linked Prospect</Link>
            </Button>
          )}
        </div>
      </div>

      {error ? <SalesErrorBanner error={error} onRetry={() => void load()} /> : null}
      {feedback ? <InlineAlert variant="success">{feedback}</InlineAlert> : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{onboarding.schoolName} — Intake &amp; Requirements</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave}>
              <fieldset className="min-w-0 space-y-4" disabled={!canProvisionSchools && (!isSalesEditableStage || onboarding.stage === "PROVISIONING_PENDING")}>
              <label className="block text-xs">Private document folder (HTTPS)
                <Input type="url" pattern="https://.+" maxLength={800} value={documentsUrl} onChange={e=>setDocumentsUrl(e.target.value)} />
              </label>
              {documentsUrl.startsWith("https://") && <a className="text-sm text-primary" href={documentsUrl} target="_blank" rel="noreferrer">Open school documents ↗</a>}
              <p className="text-xs text-muted-foreground">Share only with the review team. Verify the school profile, contact and packet to submit.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="ob-stage" className="text-xs">Sales handoff stage</Label>
                  <NativeSelect
                    id="ob-stage"
                    disabled={!isSalesEditableStage && !canProvisionSchools}
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                  >
                    {SALES_STAGES.filter(s=>canProvisionSchools || s !== "PROVISIONING_PENDING" || s === onboarding.stage).map((s) => (
                      <option key={s} value={s}>{formatEnumLabel(s)}</option>
                    ))}
                    {canProvisionSchools &&
                      OPERATIONAL_STAGES.map((op) => (
                        <option key={op.stage} value={op.stage}>{formatEnumLabel(op.stage)}</option>
                      ))}
                    {!canProvisionSchools &&
                      !SALES_STAGES.includes(onboarding.stage as (typeof SALES_STAGES)[number]) && (
                        <option value={onboarding.stage}>{formatEnumLabel(onboarding.stage)}</option>
                      )}
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ob-board" className="text-xs">Education board</Label>
                  <Input id="ob-board" value={educationBoard} onChange={(e) => setEducationBoard(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ob-plan" className="text-xs">Requested plan code</Label>
                  <Input id="ob-plan" value={selectedPlanCode} onChange={(e) => setSelectedPlanCode(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ob-template" className="text-xs">Requested template slug</Label>
                  <Input id="ob-template" value={selectedTemplateSlug} onChange={(e) => setSelectedTemplateSlug(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ob-tz" className="text-xs">Preferred timezone</Label>
                  <Input id="ob-tz" value={preferredTimezone} onChange={(e) => setPreferredTimezone(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ob-dom" className="text-xs">Preferred domain note</Label>
                  <Input id="ob-dom" value={preferredDomainNote} onChange={(e) => setPreferredDomainNote(e.target.value)} />
                </div>
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">Sales readiness checklist</span>
                  <span className="tabular-nums text-muted-foreground">
                    {completedChecklistCount} / {CHECKLIST_ITEMS.length} ({checklistPct}%)
                  </span>
                </div>
                <Progress value={checklistPct} />
                <div className="space-y-1.5 pt-1">
                  {CHECKLIST_ITEMS.map((item) => (
                    <label key={item.key} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(checklist[item.key])}
                        onChange={(e) =>
                          setChecklist((cur) => ({ ...cur, [item.key]: e.target.checked }))
                        }
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="ob-pend" className="text-xs">Pending requirements</Label>
                <Textarea id="ob-pend" rows={2} value={pendingRequirements} onChange={(e) => setPendingRequirements(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ob-notes" className="text-xs">Handoff notes</Label>
                <Textarea id="ob-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>

              <Button type="submit" size="sm" loading={saving} loadingLabel="Saving...">
                Save Handoff Packet
              </Button>
              </fieldset>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Department Responsibilities &amp; Guardrails</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="rounded-md border border-border p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
                  Sales-owned handoff stages
                </div>
                <p className="text-muted-foreground">
                  Requirements Recorded → School Info Collected → Administrative Review → Provisioning Pending.
                </p>
              </div>
              <div className="rounded-md border border-border bg-muted/30 p-3 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Lock aria-hidden="true" className="size-4 text-muted-foreground" />
                  Operational stages (restricted to authorized platform teams)
                </div>
                <ul className="space-y-1.5 text-muted-foreground">
                  {OPERATIONAL_STAGES.map((op) => (
                    <li key={op.stage} className="flex items-center justify-between">
                      <span>{op.label}</span>
                      <Badge variant={onboarding.stage === op.stage ? "default" : "outline"}>
                        {formatEnumLabel(op.dept)}
                      </Badge>
                    </li>
                  ))}
                </ul>
                <p className="pt-1 text-muted-foreground">
                  Tenant creation, billing subscriptions, custom DNS/SSL, website publishing, and Android APK signing require dedicated platform permissions.
                </p>
              </div>

              {onboarding.school ? (
                <div className="rounded-md border border-border p-3 space-y-1">
                  <p className="font-semibold text-foreground">Linked school status (read-only)</p>
                  <p>
                    {onboarding.school.name} ({onboarding.school.schoolCode}) · Status: {onboarding.school.status}
                  </p>
                  <p className="text-muted-foreground">
                    Provisioning: {onboarding.school.provisioningRecord?.status ?? "N/A"} · Website:{" "}
                    {onboarding.school.website?.publicationStatus ?? "UNPUBLISHED"}
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  No production school tenant provisioned yet. Once reviewed, an authorized Super Admin provisions the school from this handoff packet.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Handoff Activity History</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-border text-sm">
                {onboarding.lead.activities.map((a) => (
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
    </div>
  );
}
