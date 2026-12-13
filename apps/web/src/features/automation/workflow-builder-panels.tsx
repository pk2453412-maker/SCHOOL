"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  History,
  Pause,
  Play,
  Plus,
  Redo2,
  Save,
  Search,
  Send,
  Trash2,
  Undo2,
  Zap,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { AUTOMATION_NODE_REGISTRY } from "@arclivo/automation/registry";
import { ERP_TRIGGER_EVENT_REGISTRY } from "@arclivo/automation/triggers";
import { AUTOMATION_VARIABLE_REGISTRY } from "@arclivo/automation/variables";
import {
  AUTOMATION_CONDITION_OPERATORS,
  type AutomationConditionGroup,
  type AutomationWorkflowStatus,
  type NodeRegistryDefinition,
  type ValidationIssue,
  type WorkflowGraphEdge,
  type WorkflowGraphNode,
} from "@arclivo/automation/types";

export function WorkflowNodeLibrary({
  onAddNode,
  onSelectTemplateQuickLink,
}: {
  onAddNode: (def: NodeRegistryDefinition) => void;
  onSelectTemplateQuickLink?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState<string>("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AUTOMATION_NODE_REGISTRY.filter((def) => {
      if (catFilter !== "ALL" && def.category !== catFilter) return false;
      if (!q) return true;
      return (
        def.displayName.toLowerCase().includes(q) ||
        def.nodeType.toLowerCase().includes(q) ||
        def.description.toLowerCase().includes(q)
      );
    });
  }, [query, catFilter]);

  const categories = ["ALL", "TRIGGER", "CONDITION", "ACTION", "APPROVAL", "DELAY", "WAIT_EVENT", "LOOP", "DATA_LOOKUP", "TRANSFORM"];

  return (
    <aside
      aria-label="Workflow Node Library"
      className="flex h-full w-full flex-col border-r border-border bg-card lg:w-72 shrink-0"
    >
      <div className="border-b border-border p-3 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Node Library
          </h2>
          {onSelectTemplateQuickLink ? (
            <button
              type="button"
              onClick={onSelectTemplateQuickLink}
              className="text-xs font-medium text-primary hover:underline"
            >
              Templates (50)
            </button>
          ) : null}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search triggers, actions..."
            className="w-full rounded-lg border border-border bg-background py-1.5 pl-8 pr-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {categories.slice(0, 6).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                catFilter === c
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {c === "ALL" ? "All" : c}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {filtered.map((def) => (
          <button
            key={def.nodeType}
            type="button"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("application/x-arclivo-node", def.nodeType);
            }}
            onClick={() => onAddNode(def)}
            className="flex w-full items-start justify-between gap-2 rounded-lg border border-border/70 bg-background p-2 text-left transition hover:border-primary/60 hover:bg-muted/40"
          >
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-foreground">{def.displayName}</div>
              <div className="truncate text-[10px] text-muted-foreground">{def.description}</div>
              <span className="mt-1 inline-block rounded bg-muted px-1 py-0.5 font-mono text-[9px] text-muted-foreground">
                {def.category}
              </span>
            </div>
            <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          </button>
        ))}
      </div>
    </aside>
  );
}

export function WorkflowToolbar({
  workflowName,
  status,
  canUndo,
  canRedo,
  busyAction,
  onNameChange,
  onUndo,
  onRedo,
  onSaveDraft,
  onValidate,
  onOpenTest,
  onToggleHistory,
  onPublish,
  onActivate,
  onPause,
}: {
  workflowName: string;
  status: AutomationWorkflowStatus;
  canUndo: boolean;
  canRedo: boolean;
  busyAction: string | null;
  onNameChange: (name: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSaveDraft: () => void;
  onValidate: () => void;
  onOpenTest: () => void;
  onToggleHistory: () => void;
  onPublish: () => void;
  onActivate: () => void;
  onPause: () => void;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <input
          type="text"
          aria-label="Workflow name"
          value={workflowName}
          onChange={(e) => onNameChange(e.target.value)}
          className="w-56 rounded-lg border border-border bg-background px-2.5 py-1 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary sm:w-72"
        />
        <Badge variant="outline">{status}</Badge>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button type="button" size="sm" variant="outline" disabled={!canUndo} onClick={onUndo}>
          <Undo2 className="h-3.5 w-3.5 mr-1" /> Undo
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={!canRedo} onClick={onRedo}>
          <Redo2 className="h-3.5 w-3.5 mr-1" /> Redo
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={Boolean(busyAction)} onClick={onSaveDraft}>
          <Save className="h-3.5 w-3.5 mr-1" /> {busyAction === "save" ? "Saving..." : "Save Draft"}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={Boolean(busyAction)} onClick={onValidate}>
          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Validate
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onOpenTest}>
          <Play className="h-3.5 w-3.5 mr-1" /> Test (Dry Run)
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onToggleHistory}>
          <History className="h-3.5 w-3.5 mr-1" /> Versions
        </Button>
        <Button type="button" size="sm" variant="secondary" disabled={Boolean(busyAction)} onClick={onPublish}>
          <Send className="h-3.5 w-3.5 mr-1" /> Publish
        </Button>
        {status === "ACTIVE" ? (
          <Button type="button" size="sm" variant="destructive" disabled={Boolean(busyAction)} onClick={onPause}>
            <Pause className="h-3.5 w-3.5 mr-1" /> Pause
          </Button>
        ) : (
          <Button type="button" size="sm" disabled={Boolean(busyAction)} onClick={onActivate}>
            <Zap className="h-3.5 w-3.5 mr-1" /> Activate
          </Button>
        )}
      </div>
    </header>
  );
}

export function VariablePicker({ onPick }: { onPick: (variableKey: string) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold text-muted-foreground">Safe Allowlisted Variables</div>
      <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
        {AUTOMATION_VARIABLE_REGISTRY.map((v) => (
          <button
            key={v.key}
            type="button"
            title={v.description}
            onClick={() => onPick(v.key)}
            className="rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] text-foreground hover:border-primary"
          >
            {v.key}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ExpressionBuilder({
  group,
  onChange,
}: {
  group: AutomationConditionGroup;
  onChange: (next: AutomationConditionGroup) => void;
}) {
  const addRule = () => {
    onChange({
      ...group,
      rules: [
        ...group.rules,
        { field: "invoice.outstanding_amount", operator: "GREATER_THAN", value: 0 },
      ],
    });
  };

  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <select
          aria-label="Condition combinator"
          value={group.combinator}
          onChange={(e) => onChange({ ...group, combinator: e.target.value as "AND" | "OR" })}
          className="rounded border border-border bg-background px-2 py-1 text-xs"
        >
          <option value="AND">Match ALL (AND)</option>
          <option value="OR">Match ANY (OR)</option>
        </select>
        <Button type="button" size="sm" variant="outline" onClick={addRule}>
          + Add Rule
        </Button>
      </div>
      <div className="space-y-1.5">
        {group.rules.map((r, idx) => {
          if ("combinator" in r) return null;
          return (
            <div key={idx} className="grid grid-cols-1 gap-1 sm:grid-cols-3">
              <input
                type="text"
                value={r.field}
                onChange={(e) => {
                  const next = [...group.rules];
                  next[idx] = { ...r, field: e.target.value };
                  onChange({ ...group, rules: next });
                }}
                placeholder="field path"
                className="rounded border border-border bg-background px-2 py-1 text-[11px]"
              />
              <select
                value={r.operator}
                onChange={(e) => {
                  const next = [...group.rules];
                  next[idx] = { ...r, operator: e.target.value as typeof r.operator };
                  onChange({ ...group, rules: next });
                }}
                className="rounded border border-border bg-background px-1.5 py-1 text-[11px]"
              >
                {AUTOMATION_CONDITION_OPERATORS.map((op) => (
                  <option key={op} value={op}>
                    {op}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={r.value === undefined ? "" : String(r.value)}
                onChange={(e) => {
                  const next = [...group.rules];
                  const raw = e.target.value;
                  const parsed = raw === "true" ? true : raw === "false" ? false : raw !== "" && !Number.isNaN(Number(raw)) ? Number(raw) : raw;
                  next[idx] = { ...r, value: parsed };
                  onChange({ ...group, rules: next });
                }}
                placeholder="expected value"
                className="rounded border border-border bg-background px-2 py-1 text-[11px]"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ScheduleBuilder({
  config,
  onChange,
}: {
  config: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-2.5 text-xs">
      <label className="block space-y-1">
        <span className="font-medium text-muted-foreground">Daily Clock (School Timezone)</span>
        <input
          type="time"
          value={typeof config.dailyTimeHm === "string" ? config.dailyTimeHm : "09:00"}
          onChange={(e) => onChange({ ...config, dailyTimeHm: e.target.value })}
          className="w-full rounded border border-border bg-background px-2 py-1 text-xs"
        />
      </label>
      <label className="block space-y-1">
        <span className="font-medium text-muted-foreground">Custom 5-Field Cron (Optional)</span>
        <input
          type="text"
          value={typeof config.cronExpression === "string" ? config.cronExpression : ""}
          placeholder="0 9 * * 1-5"
          onChange={(e) => onChange({ ...config, cronExpression: e.target.value })}
          className="w-full rounded border border-border bg-background px-2 py-1 font-mono text-xs"
        />
      </label>
      <label className="block space-y-1">
        <span className="font-medium text-muted-foreground">Missed Run Recovery Policy</span>
        <select
          value={typeof config.missedPolicy === "string" ? config.missedPolicy : "SKIP_MISSED"}
          onChange={(e) => onChange({ ...config, missedPolicy: e.target.value })}
          className="w-full rounded border border-border bg-background px-2 py-1 text-xs"
        >
          <option value="SKIP_MISSED">Skip missed executions</option>
          <option value="RUN_ONCE_AFTER_RECOVERY">Run once after recovery</option>
          <option value="CATCH_UP_BOUNDED">Bounded catch-up (max 3-5)</option>
          <option value="MANUAL_REVIEW">Require manual review</option>
        </select>
      </label>
    </div>
  );
}

export function WorkflowNodeInspector({
  node,
  allNodes,
  edges,
  onUpdateNode,
  onDeleteNode,
  onConnectEdge,
  onRemoveEdge,
}: {
  node: WorkflowGraphNode | null;
  allNodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
  onUpdateNode: (next: WorkflowGraphNode) => void;
  onDeleteNode: (nodeId: string) => void;
  onConnectEdge: (source: string, sourceHandle: string, target: string) => void;
  onRemoveEdge: (edgeId: string) => void;
}) {
  const [connectTarget, setConnectTarget] = useState("");
  const [connectHandle, setConnectHandle] = useState("default");

  if (!node) {
    return (
      <aside
        aria-label="Node Inspector"
        className="w-full border-l border-border bg-card p-4 text-xs text-muted-foreground lg:w-80 shrink-0"
      >
        Select any node on the canvas to configure its settings, conditions, retries, and edges.
      </aside>
    );
  }

  const def = AUTOMATION_NODE_REGISTRY.find((n) => n.nodeType === node.type);
  const outgoing = edges.filter((e) => e.source === node.id);

  return (
    <aside
      aria-label="Node Inspector"
      className="flex h-full w-full flex-col overflow-y-auto border-l border-border bg-card p-3.5 space-y-4 lg:w-80 shrink-0"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-foreground">{def?.displayName ?? node.type}</div>
          <div className="font-mono text-[10px] text-muted-foreground">{node.id}</div>
        </div>
        <Button type="button" size="sm" variant="destructive" onClick={() => onDeleteNode(node.id)}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <label className="block space-y-1 text-xs">
        <span className="font-medium text-muted-foreground">Display Label</span>
        <input
          type="text"
          value={node.label}
          onChange={(e) => onUpdateNode({ ...node, label: e.target.value })}
          className="w-full rounded border border-border bg-background px-2 py-1.5 text-xs"
        />
      </label>

      {node.type === "trigger.erp_event" ? (
        <label className="block space-y-1 text-xs">
          <span className="font-medium text-muted-foreground">Allowlisted ERP Event</span>
          <select
            value={String(node.config.eventName ?? "")}
            onChange={(e) =>
              onUpdateNode({ ...node, config: { ...node.config, eventName: e.target.value } })
            }
            className="w-full rounded border border-border bg-background px-2 py-1.5 text-xs"
          >
            <option value="">Select event...</option>
            {ERP_TRIGGER_EVENT_REGISTRY.map((ev) => (
              <option key={ev.eventName} value={ev.eventName}>
                {ev.eventName} ({ev.domain})
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {node.type.startsWith("schedule.") ? (
        <ScheduleBuilder
          config={node.config}
          onChange={(nextConfig) => onUpdateNode({ ...node, config: nextConfig })}
        />
      ) : null}

      {node.type === "condition.if_else" ? (
        <ExpressionBuilder
          group={
            (node.config.conditionGroup as AutomationConditionGroup | undefined) ?? {
              combinator: (node.config.combinator as "AND" | "OR") ?? "AND",
              rules: Array.isArray(node.config.rules)
                ? (node.config.rules as AutomationConditionGroup["rules"])
                : [{ field: "invoice.outstanding_amount", operator: "GREATER_THAN", value: 0 }],
            }
          }
          onChange={(group) =>
            onUpdateNode({ ...node, config: { ...node.config, conditionGroup: group } })
          }
        />
      ) : null}

      <div className="space-y-1.5 text-xs">
        <span className="font-medium text-muted-foreground">Configuration Parameters (JSON)</span>
        <textarea
          rows={4}
          value={JSON.stringify(node.config, null, 2)}
          onChange={(e) => {
            try {
              const parsed = JSON.parse(e.target.value);
              if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                onUpdateNode({ ...node, config: parsed });
              }
            } catch {
              // Keep editing freely until valid JSON
            }
          }}
          className="w-full rounded border border-border bg-background p-2 font-mono text-[11px]"
        />
      </div>

      <VariablePicker
        onPick={(varKey) =>
          onUpdateNode({
            ...node,
            config: { ...node.config, selectedVariableRef: `{{${varKey}}}` },
          })
        }
      />

      <div className="space-y-2 border-t border-border pt-3 text-xs">
        <div className="font-semibold text-foreground">Outgoing Connections</div>
        {outgoing.map((edge) => (
          <div key={edge.id} className="flex items-center justify-between rounded border border-border px-2 py-1">
            <span className="truncate text-[11px]">
              [{edge.sourceHandle ?? "default"}] &rarr; {edge.target}
            </span>
            <button
              type="button"
              onClick={() => onRemoveEdge(edge.id)}
              className="text-[11px] text-destructive hover:underline"
            >
              Remove
            </button>
          </div>
        ))}
        <div className="grid grid-cols-2 gap-1.5">
          <select
            value={connectHandle}
            onChange={(e) => setConnectHandle(e.target.value)}
            className="rounded border border-border bg-background px-1.5 py-1 text-[11px]"
          >
            {(def?.outputHandles ?? ["default"]).map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
          <select
            value={connectTarget}
            onChange={(e) => setConnectTarget(e.target.value)}
            className="rounded border border-border bg-background px-1.5 py-1 text-[11px]"
          >
            <option value="">Connect target...</option>
            {allNodes
              .filter((n) => n.id !== node.id)
              .map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label} ({n.id})
                </option>
              ))}
          </select>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!connectTarget}
          onClick={() => {
            if (!connectTarget) return;
            onConnectEdge(node.id, connectHandle, connectTarget);
            setConnectTarget("");
          }}
        >
          Connect Node
        </Button>
      </div>

      {def ? (
        <div className="space-y-1 border-t border-border pt-2 text-[11px] text-muted-foreground">
          <div>Side effects: {def.sideEffectClass}</div>
          <div>Permissions: {def.requiredPermissions.join(", ")}</div>
        </div>
      ) : null}
    </aside>
  );
}

export function WorkflowValidator({
  valid,
  errors,
  warnings,
}: {
  valid: boolean | null;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}) {
  if (valid === null && errors.length === 0 && warnings.length === 0) return null;
  return (
    <Card>
      <CardHeader className="py-3">
        <CardTitle className="text-sm flex items-center justify-between">
          <span>Server Validation Result</span>
          <Badge variant={valid ? "default" : "destructive"}>{valid ? "VALID DAG" : "ISSUES FOUND"}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {errors.map((e, i) => (
          <InlineAlert key={`err-${i}`} variant="destructive">
            [{e.code}] {e.nodeId ? `Node ${e.nodeId}: ` : ""}
            {e.message}
          </InlineAlert>
        ))}
        {warnings.map((w, i) => (
          <InlineAlert key={`warn-${i}`} variant="warning">
            [{w.code}] {w.message}
          </InlineAlert>
        ))}
        {valid && errors.length === 0 && warnings.length === 0 ? (
          <p className="text-emerald-600 dark:text-emerald-400">
            All triggers, handles, permissions, security rules, and DAG checks passed cleanly.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function WorkflowTestPanel({
  workflowId,
  onClose,
}: {
  workflowId: string;
  onClose: () => void;
}) {
  const [payloadText, setPayloadText] = useState(
    JSON.stringify({ invoice: { outstanding_amount: 4500 }, student: { status: "ACTIVE" } }, null, 2),
  );
  const [testResult, setTestResult] = useState<unknown>(null);
  const [running, setRunning] = useState(false);

  const runDryTest = async () => {
    setRunning(true);
    try {
      const payload = JSON.parse(payloadText);
      const res = await fetch(`/api/v1/school/automation/workflows/${workflowId}/test`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ payload }),
      });
      const json = await res.json();
      setTestResult(json);
    } catch (err) {
      setTestResult({ error: err instanceof Error ? err.message : "Invalid JSON test payload" });
    } finally {
      setRunning(false);
    }
  };

  return (
    <Card>
      <CardHeader className="py-3 flex flex-row items-center justify-between">
        <CardTitle className="text-sm">Isolated Dry-Run Workflow Test</CardTitle>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          Close
        </Button>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <p className="text-muted-foreground">
          Simulates graph branches & conditions using synthetic payload without dispatching real external WhatsApp/Email/SMS traffic.
        </p>
        <textarea
          rows={4}
          value={payloadText}
          onChange={(e) => setPayloadText(e.target.value)}
          className="w-full rounded border border-border bg-background p-2 font-mono text-[11px]"
        />
        <Button type="button" size="sm" disabled={running} onClick={runDryTest}>
          {running ? "Simulating..." : "Run Dry Test"}
        </Button>
        {testResult ? (
          <pre className="max-h-56 overflow-auto rounded border border-border bg-muted/40 p-2 text-[11px]">
            {JSON.stringify(testResult, null, 2)}
          </pre>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function WorkflowVersionHistory({
  versions,
  activeVersionId,
}: {
  versions: Array<{ id: string; versionNumber: number; status: string; graphSha256?: string | null; publishedAt?: string | null }>;
  activeVersionId: string | null;
}) {
  return (
    <Card>
      <CardHeader className="py-3">
        <CardTitle className="text-sm">Immutable Version History</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {versions.map((v) => (
          <div key={v.id} className="flex items-center justify-between rounded border border-border px-2.5 py-1.5">
            <div>
              <span className="font-semibold">v{v.versionNumber}</span>{" "}
              <span className="text-muted-foreground font-mono text-[10px]">
                {v.graphSha256 ? v.graphSha256.slice(0, 12) : "draft"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {v.id === activeVersionId ? <Badge>Active</Badge> : null}
              <Badge variant="outline">{v.status}</Badge>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
