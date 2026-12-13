"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, CheckCircle2, Pause, Play, Plus, RefreshCw, ShieldAlert } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import type { AutomationTemplateDefinition } from "@arclivo/automation/types";

export function AutomationDashboard({
  health,
  activeWorkflows,
  totalWorkflows,
  pendingApprovals,
  openDeadLetters,
  successRatePercent,
  monthlyExecutions,
  monthlyCap,
}: {
  health: string;
  activeWorkflows: number;
  totalWorkflows: number;
  pendingApprovals: number;
  openDeadLetters: number;
  successRatePercent: number | null;
  monthlyExecutions: number;
  monthlyCap: number;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-medium text-muted-foreground">Active Workflows</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{activeWorkflows}</div>
          <p className="text-xs text-muted-foreground mt-1">{totalWorkflows} total in school scope</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-medium text-muted-foreground">Execution Success Rate</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {successRatePercent === null ? "—" : `${successRatePercent}%`}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Health: {health}</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-medium text-muted-foreground">Pending Approvals</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{pendingApprovals}</div>
          <Link href="/portal/automation/approvals" className="text-xs text-primary hover:underline mt-1 inline-block">
            Review approval inbox &rarr;
          </Link>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-medium text-muted-foreground">Quota &amp; Dead Letters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{monthlyExecutions.toLocaleString()} / {monthlyCap.toLocaleString()}</div>
          <p className="text-xs text-muted-foreground mt-1">{openDeadLetters} open dead-letter queue item(s)</p>
        </CardContent>
      </Card>
    </div>
  );
}

export function WorkflowTable({
  workflows,
  onTogglePause,
}: {
  workflows: Array<{
    id: string;
    name: string;
    code: string;
    category: string;
    status: string;
    latestVersionNumber: number;
    _count?: { executions: number };
  }>;
  onTogglePause?: (id: string, currentStatus: string) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">School Automation Workflows</CardTitle>
        <div className="flex items-center gap-2">
          <Link href="/portal/automation/templates">
            <Button type="button" size="sm" variant="outline">Browse 50 Templates</Button>
          </Link>
          <Link href="/portal/automation/workflows/new">
            <Button type="button" size="sm">
              <Plus className="h-4 w-4 mr-1" /> New Workflow
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {workflows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No workflows created yet. Install a prebuilt template or launch the visual builder.
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                <th className="py-2 pr-4">Workflow</th>
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Version</th>
                <th className="py-2 pr-4">Runs</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {workflows.map((wf) => (
                <tr key={wf.id}>
                  <td className="py-2.5 pr-4">
                    <div className="font-medium text-foreground">{wf.name}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">{wf.code}</div>
                  </td>
                  <td className="py-2.5 pr-4 text-xs">{wf.category}</td>
                  <td className="py-2.5 pr-4">
                    <Badge variant={wf.status === "ACTIVE" ? "default" : "outline"}>{wf.status}</Badge>
                  </td>
                  <td className="py-2.5 pr-4 text-xs">v{wf.latestVersionNumber}</td>
                  <td className="py-2.5 pr-4 text-xs">{wf._count?.executions ?? 0}</td>
                  <td className="py-2.5 text-right space-x-2">
                    <Link href={`/portal/automation/builder/${wf.id}`}>
                      <Button type="button" size="sm" variant="outline">Open Builder</Button>
                    </Link>
                    {onTogglePause ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => onTogglePause(wf.id, wf.status)}
                      >
                        {wf.status === "ACTIVE" ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

export function WorkflowTemplateGallery({
  templates,
  onInstallTemplate,
  installingCode,
}: {
  templates: AutomationTemplateDefinition[];
  onInstallTemplate: (code: string) => void;
  installingCode?: string | null;
}) {
  const [domain, setDomain] = useState("ALL");
  const domains = ["ALL", ...Array.from(new Set(templates.map((t) => t.domainCategory)))];
  const visible = domain === "ALL" ? templates : templates.filter((t) => t.domainCategory === domain);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {domains.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDomain(d)}
            className={`rounded-full px-3 py-1 text-xs font-medium border transition ${
              domain === d
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {d.replace(/_/g, " ")}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((tpl) => (
          <Card key={tpl.code} className="flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-sm">{tpl.name}</CardTitle>
                <Badge variant="outline" className="text-[10px] shrink-0">
                  {tpl.domainCategory}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="text-muted-foreground">{tpl.description}</p>
              <div className="flex flex-wrap gap-1">
                {tpl.requiredIntegrations.map((intg) => (
                  <span key={intg} className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                    {intg}
                  </span>
                ))}
              </div>
              <Button
                type="button"
                size="sm"
                className="w-full"
                disabled={installingCode === tpl.code}
                onClick={() => onInstallTemplate(tpl.code)}
              >
                {installingCode === tpl.code ? "Installing Draft..." : "Install as Inactive Draft"}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ExecutionTimeline({
  events,
}: {
  events: Array<{ id: string; nodeKey: string | null; eventType: string; occurredAt: string; detailJson?: unknown }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Execution Timeline Events</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {events.length === 0 ? (
          <p className="text-muted-foreground">No execution events logged yet.</p>
        ) : (
          events.map((ev) => (
            <div key={ev.id} className="flex items-start justify-between gap-2 rounded border border-border p-2">
              <div>
                <div className="font-semibold">
                  {ev.eventType} {ev.nodeKey ? `(${ev.nodeKey})` : ""}
                </div>
                {ev.detailJson ? (
                  <div className="font-mono text-[10px] text-muted-foreground">
                    {JSON.stringify(ev.detailJson)}
                  </div>
                ) : null}
              </div>
              <span className="shrink-0 text-[10px] text-muted-foreground">
                {new Date(ev.occurredAt).toLocaleString()}
              </span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function ExecutionDebugger({
  execution,
  onRetry,
  onCancel,
}: {
  execution: {
    id: string;
    status: string;
    triggerKind: string;
    correlationId: string;
    isDryRun: boolean;
    nodeExecutions: Array<{
      id: string;
      nodeKey: string;
      nodeType: string;
      status: string;
      selectedHandle: string | null;
      attemptCount: number;
      errorMessage: string | null;
    }>;
    checkpoints: Array<{ checkpointSeq: number; lastCompletedNodeKey: string }>;
  };
  onRetry?: () => void;
  onCancel?: () => void;
}) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Execution Debugger</CardTitle>
            <p className="font-mono text-xs text-muted-foreground">
              {execution.id} &bull; Correlation: {execution.correlationId}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {execution.isDryRun ? <Badge variant="secondary">DRY RUN</Badge> : null}
            <Badge>{execution.status}</Badge>
            {onRetry && (execution.status === "FAILED" || execution.status === "RETRY_SCHEDULED") ? (
              <Button type="button" size="sm" variant="outline" onClick={onRetry}>
                <RefreshCw className="h-3.5 w-3.5 mr-1" /> Retry From Checkpoint
              </Button>
            ) : null}
            {onCancel && (execution.status === "WAITING" || execution.status === "WAITING_FOR_APPROVAL") ? (
              <Button type="button" size="sm" variant="destructive" onClick={onCancel}>
                Cancel
              </Button>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {execution.checkpoints[0] ? (
            <InlineAlert variant="info">
              Latest Durable Checkpoint #{execution.checkpoints[0].checkpointSeq}: completed{" "}
              <span className="font-mono">{execution.checkpoints[0].lastCompletedNodeKey}</span>
            </InlineAlert>
          ) : null}

          <div className="space-y-1.5">
            {execution.nodeExecutions.map((ne) => (
              <div
                key={ne.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
              >
                <div>
                  <span className="font-semibold">{ne.nodeKey}</span>{" "}
                  <span className="font-mono text-[11px] text-muted-foreground">{ne.nodeType}</span>
                  {ne.selectedHandle ? (
                    <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px]">
                      branch: {ne.selectedHandle}
                    </span>
                  ) : null}
                  {ne.errorMessage ? (
                    <div className="text-destructive mt-1">{ne.errorMessage}</div>
                  ) : null}
                </div>
                <Badge variant={ne.status === "FAILED" ? "destructive" : "outline"}>{ne.status}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function ApprovalInbox({
  approvals,
  onApprove,
  onReject,
}: {
  approvals: Array<{
    id: string;
    title: string;
    description: string | null;
    requiredApproverRole: string | null;
    status: string;
    currentApprovals: number;
    requiredApprovals: number;
    createdAt: string;
  }>;
  onApprove: (id: string, comment?: string) => void;
  onReject: (id: string, comment?: string) => void;
}) {
  const [comments, setComments] = useState<Record<string, string>>({});

  return (
    <div className="space-y-3">
      {approvals.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No pending workflow approvals require decision.
          </CardContent>
        </Card>
      ) : (
        approvals.map((ap) => (
          <Card key={ap.id}>
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm">{ap.title}</div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {ap.description ?? "Human confirmation required before resuming execution."}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                    <span>Role required: {ap.requiredApproverRole ?? "AUTHORIZED_APPROVER"}</span>
                    <span>&bull; Votes: {ap.currentApprovals}/{ap.requiredApprovals}</span>
                  </div>
                </div>
                <Badge variant={ap.status === "PENDING" ? "default" : "outline"}>{ap.status}</Badge>
              </div>
              {ap.status === "PENDING" ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={comments[ap.id] ?? ""}
                    onChange={(e) => setComments((c) => ({ ...c, [ap.id]: e.target.value }))}
                    placeholder="Decision rationale (optional)..."
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => onApprove(ap.id, comments[ap.id])}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => onReject(ap.id, comments[ap.id])}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

export function FailedExecutionManager({
  deadLetters,
  onRetryExecution,
}: {
  deadLetters: Array<{
    id: string;
    executionId: string;
    failedNodeKey: string;
    status: string;
    retryCount: number;
    failureRecord?: { failureClass: string; errorMessage: string };
  }>;
  onRetryExecution: (executionId: string) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          Failed Runs &amp; Dead-Letter Queue
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {deadLetters.length === 0 ? (
          <p className="text-muted-foreground">No failed runs or dead-letter entries.</p>
        ) : (
          deadLetters.map((dl) => (
            <div
              key={dl.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
            >
              <div>
                <div className="font-semibold">
                  Node <span className="font-mono">{dl.failedNodeKey}</span> ({dl.failureRecord?.failureClass ?? "ERROR"})
                </div>
                <div className="text-muted-foreground">
                  {dl.failureRecord?.errorMessage ?? "Execution terminated"} &bull; Retries: {dl.retryCount}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{dl.status}</Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onRetryExecution(dl.executionId)}
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-1" /> Retry
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function AutomationUsageChart({
  history,
}: {
  history: Array<{
    billingPeriod: string;
    totalExecutions: number;
    dryRunExecutions: number;
    nodeStepsExecuted: number;
  }>;
}) {
  const maxVal = Math.max(1, ...history.map((h) => h.totalExecutions));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Activity className="h-4 w-4" /> Monthly Execution Volume
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {history.length === 0 ? (
          <p className="text-muted-foreground">No usage data recorded yet.</p>
        ) : (
          history.map((row) => (
            <div key={row.billingPeriod} className="space-y-1">
              <div className="flex justify-between font-medium">
                <span>{row.billingPeriod}</span>
                <span>
                  {row.totalExecutions} runs ({row.nodeStepsExecuted} steps, {row.dryRunExecutions} dry tests)
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.min(100, Math.round((row.totalExecutions / maxVal) * 100))}%` }}
                />
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function AutomationLimitEditor({
  limits,
  onSave,
}: {
  limits: {
    maxActiveWorkflows: number;
    maxMonthlyExecutions: number;
    maxStepsPerRun: number;
    maxConcurrentExecs: number;
    isGlobalPaused: boolean;
  };
  onSave: (next: typeof limits) => void;
}) {
  const [form, setForm] = useState(limits);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-500" /> Governance Quotas &amp; Emergency Pause
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="font-medium text-muted-foreground">Max Active Workflows</span>
            <input
              type="number"
              value={form.maxActiveWorkflows}
              onChange={(e) => setForm({ ...form, maxActiveWorkflows: Number(e.target.value) })}
              className="w-full rounded border border-border bg-background px-2.5 py-1.5"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-muted-foreground">Max Monthly Executions</span>
            <input
              type="number"
              value={form.maxMonthlyExecutions}
              onChange={(e) => setForm({ ...form, maxMonthlyExecutions: Number(e.target.value) })}
              className="w-full rounded border border-border bg-background px-2.5 py-1.5"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-muted-foreground">Max Steps Per Run</span>
            <input
              type="number"
              value={form.maxStepsPerRun}
              onChange={(e) => setForm({ ...form, maxStepsPerRun: Number(e.target.value) })}
              className="w-full rounded border border-border bg-background px-2.5 py-1.5"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-muted-foreground">Max Concurrent Executions</span>
            <input
              type="number"
              value={form.maxConcurrentExecs}
              onChange={(e) => setForm({ ...form, maxConcurrentExecs: Number(e.target.value) })}
              className="w-full rounded border border-border bg-background px-2.5 py-1.5"
            />
          </label>
        </div>

        <label className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3">
          <input
            type="checkbox"
            checked={form.isGlobalPaused}
            onChange={(e) => setForm({ ...form, isGlobalPaused: e.target.checked })}
          />
          <span className="font-medium text-foreground">
            Emergency Global Pause (halt all autonomous live workflow runs for this school)
          </span>
        </label>

        <Button type="button" size="sm" onClick={() => onSave(form)}>
          Save Automation Limits
        </Button>
      </CardContent>
    </Card>
  );
}
