"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { BUILTIN_AUTOMATION_TEMPLATES } from "@arclivo/automation/templates";
import { ERP_TRIGGER_EVENT_REGISTRY } from "@arclivo/automation/triggers";
import type { AutomationWorkflowStatus, WorkflowGraphDefinition } from "@arclivo/automation/types";
import { WorkflowCanvas } from "./WorkflowCanvas";
import {
  ApprovalInbox,
  AutomationDashboard,
  AutomationLimitEditor,
  AutomationUsageChart,
  ExecutionDebugger,
  ExecutionTimeline,
  FailedExecutionManager,
  WorkflowTable,
  WorkflowTemplateGallery,
} from "./automation-views";

export type AutomationSectionMode =
  | "HUB"
  | "WORKFLOWS"
  | "NEW_WORKFLOW"
  | "BUILDER"
  | "TEMPLATES"
  | "TRIGGERS"
  | "SCHEDULES"
  | "APPROVALS"
  | "EXECUTIONS"
  | "EXECUTION_DETAIL"
  | "FAILED"
  | "VARIABLES"
  | "USAGE"
  | "ANALYTICS"
  | "SETTINGS";

export function AutomationPortalSection({
  mode,
  workflowId,
  executionId,
}: {
  mode: AutomationSectionMode;
  workflowId?: string;
  executionId?: string;
}) {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [installingCode, setInstallingCode] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<{
    health: string;
    activeWorkflows: number;
    totalWorkflows: number;
    pendingApprovals: number;
    openDeadLetters: number;
    metrics: { successRatePercent: number | null; totalExecutions: number; averageDurationMs: number | null };
    limits: { maxMonthlyExecutions: number; maxActiveWorkflows: number; maxStepsPerRun: number; maxConcurrentExecs: number; isGlobalPaused: boolean } | null;
    usage: { totalExecutions: number } | null;
  } | null>(null);

  const [workflows, setWorkflows] = useState<
    Array<{
      id: string;
      name: string;
      code: string;
      category: string;
      status: string;
      latestVersionNumber: number;
      _count?: { executions: number };
    }>
  >([]);

  const [builderDetails, setBuilderDetails] = useState<{
    id: string;
    name: string;
    status: AutomationWorkflowStatus;
    activeVersionId: string | null;
    versions: Array<{
      id: string;
      versionNumber: number;
      status: string;
      graphSha256?: string | null;
      publishedAt?: string | null;
      graphJson: WorkflowGraphDefinition;
    }>;
  } | null>(null);

  const [executions, setExecutions] = useState<
    Array<{ id: string; status: string; triggerKind: string; isDryRun: boolean; createdAt: string; workflow?: { name: string } }>
  >([]);
  const [execDetail, setExecDetail] = useState<Record<string, unknown> | null>(null);
  const [approvals, setApprovals] = useState<Array<Record<string, unknown>>>([]);
  const [deadLetters, setDeadLetters] = useState<Array<Record<string, unknown>>>([]);
  const [schedules, setSchedules] = useState<Array<Record<string, unknown>>>([]);
  const [usageData, setUsageData] = useState<Record<string, unknown> | null>(null);
  const [variablesData, setVariablesData] = useState<{ allowlistedRegistry: Array<{ key: string; valueType: string; description: string }> } | null>(null);
  const [identities, setIdentities] = useState<Array<{ id: string; name: string; isRevoked: boolean }>>([]);
  const [newName, setNewName] = useState("");

  const loadData = useCallback(async () => {
    setErrorMsg("");
    try {
      if (mode === "HUB" || mode === "ANALYTICS") {
        const [aRes, wRes] = await Promise.all([
          fetch("/api/v1/school/automation/analytics"),
          fetch("/api/v1/school/automation/workflows"),
        ]);
        if (aRes.ok) setAnalytics((await aRes.json()).data);
        if (wRes.ok) setWorkflows((await wRes.json()).data ?? []);
      } else if (mode === "WORKFLOWS") {
        const res = await fetch("/api/v1/school/automation/workflows");
        if (res.ok) setWorkflows((await res.json()).data ?? []);
      } else if (mode === "BUILDER" && workflowId) {
        const res = await fetch(`/api/v1/school/automation/workflows/${workflowId}`);
        if (res.ok) setBuilderDetails((await res.json()).data);
        else setErrorMsg("Could not load workflow definition.");
      } else if (mode === "APPROVALS") {
        const res = await fetch("/api/v1/school/automation/approvals");
        if (res.ok) setApprovals((await res.json()).data ?? []);
      } else if (mode === "EXECUTIONS") {
        const res = await fetch("/api/v1/school/automation/executions");
        if (res.ok) setExecutions((await res.json()).data ?? []);
      } else if (mode === "EXECUTION_DETAIL" && executionId) {
        const res = await fetch(`/api/v1/school/automation/executions/${executionId}`);
        if (res.ok) setExecDetail((await res.json()).data);
      } else if (mode === "FAILED") {
        const res = await fetch("/api/v1/school/automation/dead-letters");
        if (res.ok) setDeadLetters((await res.json()).data ?? []);
      } else if (mode === "SCHEDULES") {
        const res = await fetch("/api/v1/school/automation/schedules");
        if (res.ok) setSchedules((await res.json()).data ?? []);
      } else if (mode === "USAGE" || mode === "SETTINGS") {
        const [uRes, iRes] = await Promise.all([
          fetch("/api/v1/school/automation/usage"),
          fetch("/api/v1/school/automation/identities"),
        ]);
        if (uRes.ok) setUsageData((await uRes.json()).data);
        if (iRes.ok) setIdentities((await iRes.json()).data ?? []);
      } else if (mode === "VARIABLES") {
        const res = await fetch("/api/v1/school/automation/variables");
        if (res.ok) setVariablesData((await res.json()).data);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load automation data.");
    }
  }, [mode, workflowId, executionId]);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  const handleInstallTemplate = async (code: string) => {
    setInstallingCode(code);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/v1/school/automation/templates/${code}/install`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Failed to install template.");
        return;
      }
      if (json.data?.workflow?.id) {
        router.push(`/portal/automation/builder/${json.data.workflow.id}`);
      }
    } finally {
      setInstallingCode(null);
    }
  };

  const handleCreateBlank = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/school/automation/workflows", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: newName.trim() || "Untitled School Workflow",
        category: "GENERAL",
        graph: {
          name: newName.trim() || "Untitled School Workflow",
          version: 1,
          nodes: [
            { id: "trigger-1", type: "trigger.manual", label: "Manual Trigger", config: {}, position: { x: 100, y: 140 } },
            { id: "task-1", type: "task.create", label: "Create Follow-Up Task", config: { title: "Follow up on item" }, position: { x: 420, y: 140 } },
          ],
          edges: [{ id: "edge-1", source: "trigger-1", sourceHandle: "default", target: "task-1", targetHandle: "default" }],
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error?.message ?? "Could not create workflow.");
      return;
    }
    router.push(`/portal/automation/builder/${json.data.workflow.id}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workflow Automation Engine</h1>
          <p className="text-sm text-muted-foreground">
            Tenant-isolated, permission-checked no-code automation across school operations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link href="/portal/automation"><Button size="sm" variant="outline">Hub</Button></Link>
          <Link href="/portal/automation/workflows"><Button size="sm" variant="outline">Workflows</Button></Link>
          <Link href="/portal/automation/templates"><Button size="sm" variant="outline">Templates</Button></Link>
          <Link href="/portal/automation/approvals"><Button size="sm" variant="outline">Approvals</Button></Link>
          <Link href="/portal/automation/executions"><Button size="sm" variant="outline">Executions</Button></Link>
          <Link href="/portal/automation/settings"><Button size="sm" variant="outline">Governance</Button></Link>
        </div>
      </div>

      {errorMsg ? <InlineAlert variant="destructive">{errorMsg}</InlineAlert> : null}
      {statusMsg ? <InlineAlert variant="success">{statusMsg}</InlineAlert> : null}

      {(mode === "HUB" || mode === "ANALYTICS") && (
        <>
          <AutomationDashboard
            health={analytics?.health ?? "HEALTHY"}
            activeWorkflows={analytics?.activeWorkflows ?? 0}
            totalWorkflows={analytics?.totalWorkflows ?? workflows.length}
            pendingApprovals={analytics?.pendingApprovals ?? 0}
            openDeadLetters={analytics?.openDeadLetters ?? 0}
            successRatePercent={analytics?.metrics?.successRatePercent ?? null}
            monthlyExecutions={analytics?.usage?.totalExecutions ?? 0}
            monthlyCap={analytics?.limits?.maxMonthlyExecutions ?? 10000}
          />
          <WorkflowTable workflows={workflows} />
        </>
      )}

      {mode === "WORKFLOWS" && (
        <WorkflowTable
          workflows={workflows}
          onTogglePause={async (id, cur) => {
            const action = cur === "ACTIVE" ? "pause" : "activate";
            await fetch(`/api/v1/school/automation/workflows/${id}/${action}`, { method: "POST" });
            await loadData();
          }}
        />
      )}

      {mode === "NEW_WORKFLOW" && (
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>Create New Visual Workflow</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateBlank} className="space-y-4">
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Workflow Name</span>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Overdue Tuition 3-Day Reminder"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <Button type="submit">Open Visual Builder</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {mode === "BUILDER" && builderDetails && builderDetails.versions[0] ? (
        <WorkflowCanvas
          workflowId={builderDetails.id}
          initialName={builderDetails.name}
          initialStatus={builderDetails.status}
          initialGraph={builderDetails.versions[0].graphJson}
          initialVersions={builderDetails.versions}
          activeVersionId={builderDetails.activeVersionId}
        />
      ) : null}

      {mode === "TEMPLATES" && (
        <WorkflowTemplateGallery
          templates={[...BUILTIN_AUTOMATION_TEMPLATES]}
          installingCode={installingCode}
          onInstallTemplate={handleInstallTemplate}
        />
      )}

      {mode === "TRIGGERS" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Allowlisted ERP Domain Triggers ({ERP_TRIGGER_EVENT_REGISTRY.length})</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {ERP_TRIGGER_EVENT_REGISTRY.map((ev) => (
              <div key={ev.eventName} className="rounded-lg border border-border p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold">{ev.eventName}</span>
                  <Badge variant="outline">{ev.domain}</Badge>
                </div>
                <p className="text-muted-foreground">{ev.description}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {mode === "SCHEDULES" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Configured Workflow Schedules</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {schedules.length === 0 ? (
              <p className="text-muted-foreground">No active cron or recurring schedules configured.</p>
            ) : (
              schedules.map((s) => (
                <div key={String(s.id)} className="flex items-center justify-between rounded border border-border p-3">
                  <div>
                    <div className="font-semibold">{(s.workflow as { name?: string } | undefined)?.name ?? "Scheduled Workflow"}</div>
                    <div className="font-mono text-muted-foreground">
                      {String(s.cronExpression ?? s.scheduleKind)} ({String(s.timezone)}) &bull; Policy: {String(s.missedPolicy)}
                    </div>
                  </div>
                  <Badge variant={s.isActive ? "default" : "outline"}>{s.isActive ? "ACTIVE" : "INACTIVE"}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {mode === "APPROVALS" && (
        <ApprovalInbox
          approvals={approvals as never}
          onApprove={async (id, comment) => {
            const res = await fetch(`/api/v1/school/automation/approvals/${id}/approve`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ comment }),
            });
            if (!res.ok) setErrorMsg((await res.json())?.error?.message ?? "Failed to approve");
            else setStatusMsg("Approval recorded.");
            await loadData();
          }}
          onReject={async (id, comment) => {
            await fetch(`/api/v1/school/automation/approvals/${id}/reject`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ comment }),
            });
            setStatusMsg("Rejection recorded.");
            await loadData();
          }}
        />
      )}

      {mode === "EXECUTIONS" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Workflow Executions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {executions.length === 0 ? (
              <p className="text-muted-foreground">No workflow executions recorded yet.</p>
            ) : (
              executions.map((ex) => (
                <div key={ex.id} className="flex items-center justify-between rounded border border-border p-2.5">
                  <div>
                    <div className="font-semibold">{ex.workflow?.name ?? ex.id}</div>
                    <div className="text-muted-foreground">
                      {ex.triggerKind} &bull; {new Date(ex.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {ex.isDryRun ? <Badge variant="secondary">DRY RUN</Badge> : null}
                    <Badge variant="outline">{ex.status}</Badge>
                    <Link href={`/portal/automation/executions/${ex.id}`}>
                      <Button size="sm" variant="outline">Inspect</Button>
                    </Link>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {mode === "EXECUTION_DETAIL" && execDetail ? (
        <div className="space-y-4">
          <ExecutionDebugger
            execution={execDetail as never}
            onRetry={async () => {
              await fetch(`/api/v1/school/automation/executions/${executionId}/retry`, { method: "POST" });
              await loadData();
            }}
            onCancel={async () => {
              await fetch(`/api/v1/school/automation/executions/${executionId}/cancel`, { method: "POST" });
              await loadData();
            }}
          />
          <ExecutionTimeline events={(execDetail.events as never) ?? []} />
        </div>
      ) : null}

      {mode === "FAILED" && (
        <FailedExecutionManager
          deadLetters={deadLetters as never}
          onRetryExecution={async (execId) => {
            await fetch(`/api/v1/school/automation/executions/${execId}/retry`, { method: "POST" });
            await loadData();
          }}
        />
      )}

      {mode === "VARIABLES" && variablesData && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Safe Allowlisted Automation Variables</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2 md:grid-cols-2 text-xs">
            {variablesData.allowlistedRegistry.map((v) => (
              <div key={v.key} className="rounded border border-border p-2.5">
                <div className="font-mono font-semibold">{v.key} ({v.valueType})</div>
                <div className="text-muted-foreground">{v.description}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {(mode === "USAGE" || mode === "SETTINGS") && usageData ? (
        <div className="space-y-4">
          <AutomationUsageChart history={(usageData.usageHistory as never) ?? []} />
          {usageData.limits ? (
            <AutomationLimitEditor
              limits={usageData.limits as never}
              onSave={async (next) => {
                const res = await fetch("/api/v1/school/automation/usage", {
                  method: "PATCH",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify(next),
                });
                if (res.ok) setStatusMsg("Execution limits saved cleanly.");
              }}
            />
          ) : null}
          {mode === "SETTINGS" ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Scoped Workflow Service Identities</CardTitle>
                <Button
                  size="sm"
                  onClick={async () => {
                    await fetch("/api/v1/school/automation/identities", {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ action: "CREATE", name: "ERP Background Runner" }),
                    });
                    await loadData();
                  }}
                >
                  Create Scoped Identity
                </Button>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {identities.map((idn) => (
                  <div key={idn.id} className="flex items-center justify-between rounded border border-border p-2.5">
                    <span className="font-medium">{idn.name}</span>
                    {idn.isRevoked ? (
                      <Badge variant="destructive">REVOKED</Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={async () => {
                          await fetch("/api/v1/school/automation/identities", {
                            method: "POST",
                            headers: { "content-type": "application/json" },
                            body: JSON.stringify({ action: "REVOKE", identityId: idn.id }),
                          });
                          await loadData();
                        }}
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
