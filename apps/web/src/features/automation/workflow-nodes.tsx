"use client";

import React from "react";
import {
  Clock,
  GitBranch,
  Play,
  Repeat,
  ShieldCheck,
  Timer,
  UserCheck,
  Zap,
} from "lucide-react";
import { Badge } from "@arclivo/ui";
import type { WorkflowGraphEdge, WorkflowGraphNode } from "@arclivo/automation/types";

export interface VisualWorkflowNodeProps {
  node: WorkflowGraphNode;
  selected: boolean;
  executionStatus?: string;
  onSelect: (id: string, additive?: boolean) => void;
  onStartDrag: (id: string, clientX: number, clientY: number) => void;
  onPortConnectStart?: (nodeId: string, handle: string) => void;
  onPortConnectEnd?: (nodeId: string) => void;
}

const NODE_STYLE_BY_CATEGORY: Record<string, { border: string; badge: string; accent: string }> = {
  trigger: {
    border: "border-emerald-500/50 dark:border-emerald-400/50",
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    accent: "bg-emerald-500",
  },
  condition: {
    border: "border-amber-500/50 dark:border-amber-400/50",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    accent: "bg-amber-500",
  },
  approval: {
    border: "border-purple-500/50 dark:border-purple-400/50",
    badge: "bg-purple-500/15 text-purple-700 dark:text-purple-300",
    accent: "bg-purple-500",
  },
  delay: {
    border: "border-sky-500/50 dark:border-sky-400/50",
    badge: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
    accent: "bg-sky-500",
  },
  loop: {
    border: "border-indigo-500/50 dark:border-indigo-400/50",
    badge: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
    accent: "bg-indigo-500",
  },
  action: {
    border: "border-blue-500/50 dark:border-blue-400/50",
    badge: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
    accent: "bg-blue-500",
  },
};

function NodeShell({
  categoryKey,
  icon,
  handles,
  props,
  tag,
}: {
  categoryKey: keyof typeof NODE_STYLE_BY_CATEGORY;
  icon: React.ReactNode;
  handles: string[];
  props: VisualWorkflowNodeProps;
  tag: string;
}) {
  const palette = NODE_STYLE_BY_CATEGORY[categoryKey] ?? NODE_STYLE_BY_CATEGORY.action!;
  const pos = props.node.position ?? { x: 80, y: 120 };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${tag}: ${props.node.label}`}
      onClick={(e) => {
        e.stopPropagation();
        props.onSelect(props.node.id, e.shiftKey || e.metaKey || e.ctrlKey);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          props.onSelect(props.node.id, e.shiftKey);
        }
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("[data-port-handle]")) return;
        props.onStartDrag(props.node.id, e.clientX, e.clientY);
      }}
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
      }}
      className={`group absolute w-60 select-none rounded-xl border bg-card text-card-foreground shadow-sm transition-shadow cursor-grab active:cursor-grabbing ${
        palette.border
      } ${
        props.selected
          ? "ring-2 ring-primary ring-offset-2 ring-offset-background shadow-md"
          : "hover:shadow-md"
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/60 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${palette.badge}`}>
            {icon}
          </span>
          <span className="truncate text-xs font-semibold">{props.node.label}</span>
        </div>
        <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground bg-muted">
          {tag}
        </span>
      </div>
      <div className="space-y-1.5 px-3 py-2 text-[11px] text-muted-foreground">
        <div className="truncate font-mono text-[10px]">{props.node.type}</div>
        {props.executionStatus ? (
          <Badge variant="outline" className="text-[10px]">
            {props.executionStatus}
          </Badge>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
          {props.onPortConnectEnd ? (
            <button
              type="button"
              data-port-handle="in"
              onClick={(e) => {
                e.stopPropagation();
                props.onPortConnectEnd?.(props.node.id);
              }}
              className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] hover:border-primary"
            >
              In
            </button>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap gap-1">
            {handles.map((handle) => (
              <button
                key={handle}
                type="button"
                data-port-handle={handle}
                onClick={(e) => {
                  e.stopPropagation();
                  props.onPortConnectStart?.(props.node.id, handle);
                }}
                className="rounded border border-border bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium text-foreground hover:border-primary"
              >
                {handle} &rarr;
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TriggerNode(props: VisualWorkflowNodeProps) {
  const isSchedule = props.node.type.startsWith("schedule.");
  return (
    <NodeShell
      categoryKey="trigger"
      icon={isSchedule ? <Clock className="h-3.5 w-3.5" /> : props.node.type === "trigger.manual" ? <Play className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
      handles={["default"]}
      props={props}
      tag="Trigger"
    />
  );
}

export function ConditionNode(props: VisualWorkflowNodeProps) {
  const isSwitch = props.node.type === "condition.switch";
  return (
    <NodeShell
      categoryKey="condition"
      icon={<GitBranch className="h-3.5 w-3.5" />}
      handles={props.node.type === "flow.stop" ? [] : isSwitch ? ["case_1", "case_2", "default"] : ["true", "false"]}
      props={props}
      tag="Branch"
    />
  );
}

export function ApprovalNode(props: VisualWorkflowNodeProps) {
  return (
    <NodeShell
      categoryKey="approval"
      icon={<UserCheck className="h-3.5 w-3.5" />}
      handles={["approved", "rejected"]}
      props={props}
      tag="Approval"
    />
  );
}

export function DelayNode(props: VisualWorkflowNodeProps) {
  const isWaitEvent = props.node.type === "wait.for_event";
  return (
    <NodeShell
      categoryKey="delay"
      icon={<Timer className="h-3.5 w-3.5" />}
      handles={isWaitEvent ? ["resumed", "timeout"] : ["default"]}
      props={props}
      tag={isWaitEvent ? "Wait Event" : "Delay"}
    />
  );
}

export function LoopNode(props: VisualWorkflowNodeProps) {
  return (
    <NodeShell
      categoryKey="loop"
      icon={<Repeat className="h-3.5 w-3.5" />}
      handles={["item", "done"]}
      props={props}
      tag="Loop"
    />
  );
}

export function ActionNode(props: VisualWorkflowNodeProps) {
  return (
    <NodeShell
      categoryKey="action"
      icon={<ShieldCheck className="h-3.5 w-3.5" />}
      handles={["default"]}
      props={props}
      tag="Action"
    />
  );
}

export function WorkflowConnection({
  edge,
  sourceNode,
  targetNode,
  selected,
  onSelectEdge,
}: {
  edge: WorkflowGraphEdge;
  sourceNode?: WorkflowGraphNode;
  targetNode?: WorkflowGraphNode;
  selected?: boolean;
  onSelectEdge?: (edgeId: string) => void;
}) {
  if (!sourceNode || !targetNode) return null;
  const sx = (sourceNode.position?.x ?? 0) + 236;
  const sy = (sourceNode.position?.y ?? 0) + 52;
  const tx = targetNode.position?.x ?? 0;
  const ty = (targetNode.position?.y ?? 0) + 52;
  const dx = Math.max(48, Math.abs(tx - sx) * 0.5);
  const path = `M ${sx} ${sy} C ${sx + dx} ${sy}, ${tx - dx} ${ty}, ${tx} ${ty}`;
  const midX = (sx + tx) / 2;
  const midY = (sy + ty) / 2;

  return (
    <g
      className="cursor-pointer"
      onClick={(e) => {
        e.stopPropagation();
        onSelectEdge?.(edge.id);
      }}
    >
      <path
        d={path}
        fill="none"
        stroke={selected ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))"}
        strokeWidth={selected ? 3 : 2}
        strokeOpacity={selected ? 1 : 0.65}
        markerEnd="url(#wf-arrow)"
      />
      {edge.sourceHandle && edge.sourceHandle !== "default" ? (
        <g transform={`translate(${midX}, ${midY})`}>
          <rect
            x={-26}
            y={-10}
            width={52}
            height={20}
            rx={6}
            className="fill-background stroke-border"
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-foreground text-[10px] font-medium"
          >
            {edge.sourceHandle}
          </text>
        </g>
      ) : null}
    </g>
  );
}
