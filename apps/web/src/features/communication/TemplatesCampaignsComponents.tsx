"use client";

import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, NativeSelect, Textarea } from "@arclivo/ui";

const AVAILABLE_VARIABLES = [
  "student_name",
  "guardian_name",
  "school_name",
  "class_name",
  "amount",
  "currency",
  "due_date",
  "invoice_no",
  "receipt_no",
  "exam_name",
  "attendance_date",
] as const;

export function TemplateVariablePicker({ onPick }: { onPick: (variable: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {AVAILABLE_VARIABLES.map((v) => (
        <Button
          key={v}
          type="button"
          size="sm"
          variant="outline"
          className="h-7 px-2 text-xs"
          onClick={() => onPick(`{{${v}}}`)}
        >
          +{v}
        </Button>
      ))}
    </div>
  );
}

export function MessagePreview({ subject, bodyText }: { subject?: string; bodyText: string }) {
  const sampleRendered = bodyText
    .replace(/\{\{student_name\}\}/g, "Aarav Verma")
    .replace(/\{\{guardian_name\}\}/g, "Rajesh Verma")
    .replace(/\{\{school_name\}\}/g, "Sunrise Public School")
    .replace(/\{\{amount\}\}/g, "12,500.00")
    .replace(/\{\{currency\}\}/g, "INR")
    .replace(/\{\{due_date\}\}/g, "2026-07-15");

  return (
    <div className="rounded-md border border-border bg-muted/40 p-3 text-sm">
      <p className="text-xs font-medium text-muted-foreground">Live Safe Variable Preview</p>
      {subject && <p className="mt-1 font-semibold text-foreground">{subject}</p>}
      <p className="mt-1 whitespace-pre-wrap text-foreground">{sampleRendered}</p>
    </div>
  );
}

export function TemplateEditor({
  onSave,
}: {
  onSave?: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [channel, setChannel] = useState("WHATSAPP");
  const [purpose, setPurpose] = useState("FEE_FINANCE");
  const [language, setLanguage] = useState("en");
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("Dear {{guardian_name}}, notice for {{student_name}}.");

  const submit = async () => {
    if (!onSave) return;
    await onSave({
      code,
      name,
      channel,
      purpose,
      language,
      subject: subject || undefined,
      bodyText,
      variables: AVAILABLE_VARIABLES.filter((v) => bodyText.includes(`{{${v}}}`)),
    });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Reusable Message Template Authoring</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="tpl-code">Template Code</Label>
            <Input id="tpl-code" value={code} onChange={(e) => setCode(e.currentTarget.value)} placeholder="fee.custom_notice" />
          </div>
          <div>
            <Label htmlFor="tpl-name">Display Name</Label>
            <Input id="tpl-name" value={name} onChange={(e) => setName(e.currentTarget.value)} placeholder="Custom Fee Circular" />
          </div>
          <div>
            <Label htmlFor="tpl-lang">Language</Label>
            <NativeSelect id="tpl-lang" value={language} onChange={(e) => setLanguage(e.currentTarget.value)}>
              <option value="en">English (en)</option>
              <option value="hi">Hindi (hi)</option>
            </NativeSelect>
          </div>
          <div>
            <Label htmlFor="tpl-chan">Channel</Label>
            <NativeSelect id="tpl-chan" value={channel} onChange={(e) => setChannel(e.currentTarget.value)}>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="EMAIL">Email</option>
              <option value="SMS">SMS (DLT)</option>
              <option value="IN_APP">In-App</option>
              <option value="WEB_PUSH">Web Push</option>
            </NativeSelect>
          </div>
          <div>
            <Label htmlFor="tpl-purpose">Purpose</Label>
            <NativeSelect id="tpl-purpose" value={purpose} onChange={(e) => setPurpose(e.currentTarget.value)}>
              <option value="FEE_FINANCE">Fees & Finance</option>
              <option value="ATTENDANCE">Attendance</option>
              <option value="EXAM_RESULT">Examinations</option>
              <option value="LMS_HOMEWORK">Homework & LMS</option>
              <option value="ANNOUNCEMENT">Announcement</option>
            </NativeSelect>
          </div>
          <div>
            <Label htmlFor="tpl-subj">Subject (Email / Push)</Label>
            <Input id="tpl-subj" value={subject} onChange={(e) => setSubject(e.currentTarget.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tpl-body">Template Body (Allowlisted Placeholders Only)</Label>
          <TemplateVariablePicker onPick={(token) => setBodyText((prev) => `${prev} ${token}`)} />
          <Textarea id="tpl-body" rows={3} value={bodyText} onChange={(e) => setBodyText(e.currentTarget.value)} />
        </div>
        <MessagePreview subject={subject} bodyText={bodyText} />
        <Button type="button" size="sm" onClick={submit}>Submit Template for Approval</Button>
      </CardContent>
    </Card>
  );
}

export function RecipientGroupBuilder({
  scope,
  onScopeChange,
  onPreview,
}: {
  scope: string;
  onScopeChange: (val: string) => void;
  onPreview: () => Promise<void>;
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <Label htmlFor="aud-scope">Target Audience Scope</Label>
        <NativeSelect id="aud-scope" value={scope} onChange={(e) => onScopeChange(e.currentTarget.value)}>
          <option value="CLASS">Selected Class</option>
          <option value="SECTION">Selected Section</option>
          <option value="BRANCH">Authorized Branch</option>
          <option value="WHOLE_SCHOOL">Whole School (Requires School-Wide Permission)</option>
        </NativeSelect>
      </div>
      <Button type="button" size="sm" variant="outline" onClick={onPreview}>
        Calculate Eligible Recipients
      </Button>
    </div>
  );
}

export function AudienceEligibilityPreview({
  eligibleCount,
  deduplicatedCount,
  excludedCount,
}: {
  eligibleCount: number;
  deduplicatedCount: number;
  excludedCount: number;
}) {
  return (
    <div className="grid grid-cols-3 gap-2 rounded-md border border-border p-3 text-xs">
      <div>
        <span className="text-muted-foreground">Eligible Contacts</span>
        <p className="text-base font-bold text-foreground">{eligibleCount}</p>
      </div>
      <div>
        <span className="text-muted-foreground">Multi-Child Deduped</span>
        <p className="text-base font-bold text-foreground">{deduplicatedCount}</p>
      </div>
      <div>
        <span className="text-muted-foreground">Opted-Out / Excluded</span>
        <p className="text-base font-bold text-destructive">{excludedCount}</p>
      </div>
    </div>
  );
}

export function MessageCostEstimate({
  currency,
  totalEstimatedMinor,
}: {
  currency: string;
  totalEstimatedMinor: number;
}) {
  return (
    <div className="rounded-md border border-border bg-muted/30 p-3 text-xs">
      Estimated batch cost:{" "}
      <strong className="text-foreground">
        {currency} {(totalEstimatedMinor / 100).toFixed(2)}
      </strong>{" "}
      ({totalEstimatedMinor} minor units; subject to monthly school budget verification).
    </div>
  );
}

export function CommunicationScheduler({
  scheduledForIso,
  onChange,
}: {
  scheduledForIso: string;
  onChange: (next: string) => void;
}) {
  return (
    <div>
      <Label htmlFor="comm-sched">Schedule Send Time (ISO UTC / Optional)</Label>
      <Input
        id="comm-sched"
        type="datetime-local"
        value={scheduledForIso}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
    </div>
  );
}

export function CampaignApprovalPanel({
  campaign,
  onAction,
}: {
  campaign: { id: string; code: string; title: string; status: string; channel: string };
  onAction?: (id: string, action: "APPROVE" | "CANCEL" | "DISPATCH") => Promise<void>;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">{campaign.title}</span>
            <Badge variant="outline">{campaign.channel}</Badge>
            <Badge>{campaign.status}</Badge>
          </div>
          <p className="text-xs text-muted-foreground">{campaign.code}</p>
        </div>
        {onAction && (
          <div className="flex flex-wrap gap-2">
            {campaign.status === "PENDING_APPROVAL" && (
              <Button type="button" size="sm" onClick={() => onAction(campaign.id, "APPROVE")}>
                Approve Snapshot
              </Button>
            )}
            {(campaign.status === "APPROVED" || campaign.status === "SCHEDULED" || campaign.status === "DRAFT") && (
              <Button type="button" size="sm" variant="primary" onClick={() => onAction(campaign.id, "DISPATCH")}>
                Dispatch Now
              </Button>
            )}
            {campaign.status !== "CANCELLED" && campaign.status !== "COMPLETED" && (
              <Button type="button" size="sm" variant="outline" onClick={() => onAction(campaign.id, "CANCEL")}>
                Cancel
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function CampaignWizard({
  onSubmitCampaign,
}: {
  onSubmitCampaign?: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState("WHATSAPP");
  const [purpose, setPurpose] = useState("ANNOUNCEMENT");
  const [scope, setScope] = useState("CLASS");
  const [bodyText, setBodyText] = useState("Important circular from school.");
  const [scheduledFor, setScheduledFor] = useState("");
  const [previewStats, setPreviewStats] = useState<{
    eligibleCount: number;
    deduplicatedCount: number;
    excludedCount: number;
    totalEstimatedMinor: number;
    currency: string;
  } | null>(null);

  const runPreview = async () => {
    const res = await fetch("/api/v1/school/communication/audiences/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, channel, purpose, templateText: bodyText }),
    });
    if (res.ok) {
      const json = await res.json();
      setPreviewStats({
        eligibleCount: json.data?.eligibleCount ?? 0,
        deduplicatedCount: json.data?.deduplicatedCount ?? 0,
        excludedCount: json.data?.excludedCount ?? 0,
        totalEstimatedMinor: json.data?.costEstimate?.totalEstimatedMinor ?? 0,
        currency: json.data?.costEstimate?.currency ?? "INR",
      });
    }
  };

  const handleCreate = async () => {
    if (!onSubmitCampaign) return;
    await onSubmitCampaign({
      title,
      channel,
      purpose,
      bodyText,
      targetFilters: { scope, requiresStudentContextSplit: purpose === "FEE_FINANCE" || purpose === "EXAM_RESULT" },
      scheduledForIso: scheduledFor ? new Date(scheduledFor).toISOString() : undefined,
    });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Campaign & Broadcast Composer</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="cmp-title">Campaign Title</Label>
            <Input id="cmp-title" value={title} onChange={(e) => setTitle(e.currentTarget.value)} placeholder="Term 1 PTM Circular" />
          </div>
          <div>
            <Label htmlFor="cmp-chan">Channel</Label>
            <NativeSelect id="cmp-chan" value={channel} onChange={(e) => setChannel(e.currentTarget.value)}>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="EMAIL">Email</option>
              <option value="IN_APP">In-App</option>
              <option value="WEB_PUSH">Web Push</option>
            </NativeSelect>
          </div>
          <div>
            <Label htmlFor="cmp-purpose">Purpose</Label>
            <NativeSelect id="cmp-purpose" value={purpose} onChange={(e) => setPurpose(e.currentTarget.value)}>
              <option value="ANNOUNCEMENT">Announcement</option>
              <option value="FEE_FINANCE">Fee Reminder</option>
              <option value="EXAM_RESULT">Exam Notice</option>
              <option value="ATTENDANCE">Attendance Alert</option>
            </NativeSelect>
          </div>
        </div>
        <RecipientGroupBuilder scope={scope} onScopeChange={setScope} onPreview={runPreview} />
        <div>
          <Label htmlFor="cmp-body">Message Copy</Label>
          <Textarea id="cmp-body" rows={3} value={bodyText} onChange={(e) => setBodyText(e.currentTarget.value)} />
        </div>
        <CommunicationScheduler scheduledForIso={scheduledFor} onChange={setScheduledFor} />
        {previewStats && (
          <div className="space-y-2">
            <AudienceEligibilityPreview
              eligibleCount={previewStats.eligibleCount}
              deduplicatedCount={previewStats.deduplicatedCount}
              excludedCount={previewStats.excludedCount}
            />
            <MessageCostEstimate currency={previewStats.currency} totalEstimatedMinor={previewStats.totalEstimatedMinor} />
          </div>
        )}
        <Button type="button" size="sm" onClick={handleCreate}>Create Campaign Snapshot</Button>
      </CardContent>
    </Card>
  );
}
