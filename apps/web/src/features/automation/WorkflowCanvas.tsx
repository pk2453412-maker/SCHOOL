"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { Button, InlineAlert } from "@arclivo/ui";
import { AUTOMATION_NODE_REGISTRY } from "@arclivo/automation/registry";
import type {
  AutomationWorkflowStatus,
  NodeRegistryDefinition,
  ValidationIssue,
  WorkflowGraphDefinition,
  WorkflowGraphEdge,
  WorkflowGraphNode,
} from "@arclivo/automation/types";
import {
  ActionNode,
  ApprovalNode,
  ConditionNode,
  DelayNode,
  LoopNode,
  TriggerNode,
  WorkflowConnection,
} from "./workflow-nodes";
import {
  WorkflowNodeInspector,
  WorkflowNodeLibrary,
  WorkflowTestPanel,
  WorkflowToolbar,
  WorkflowValidator,
  WorkflowVersionHistory,
} from "./workflow-builder-panels";

interface WorkflowVersionSummary {
  id: string;
  versionNumber: number;
  status: string;
  graphSha256?: string | null;
  publishedAt?: string | null;
  graphJson: WorkflowGraphDefinition;
}

export function WorkflowCanvas({
  workflowId,
  initialName,
  initialStatus,
  initialGraph,
  initialVersions = [],
  activeVersionId = null,
}: {
  workflowId: string;
  initialName: string;
  initialStatus: AutomationWorkflowStatus;
  initialGraph: WorkflowGraphDefinition;
  initialVersions?: WorkflowVersionSummary[];
  activeVersionId?: string | null;
}) {
  const [workflowName, setWorkflowName] = useState(initialName);
  const [status, setStatus] = useState<AutomationWorkflowStatus>(initialStatus);
  const [graph, setGraph] = useState<WorkflowGraphDefinition>(initialGraph);
  const [historyPast, setHistoryPast] = useState<WorkflowGraphDefinition[]>([]);
  const [historyFuture, setHistoryFuture] = useState<WorkflowGraphDefinition[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initialGraph.nodes[0] ? [initialGraph.nodes[0].id] : [],
  );
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [pendingConnect, setPendingConnect] = useState<{ nodeId: string; handle: string } | null>(
    null,
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [validationState, setValidationState] = useState<{
    valid: boolean | null;
    errors: ValidationIssue[];
    warnings: ValidationIssue[];
  }>({ valid: null, errors: [], warnings: [] });
  const [showTestPanel, setShowTestPanel] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const dragRef = useRef<{
    nodeId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const commitGraph = useCallback((nextGraph: WorkflowGraphDefinition) => {
    setHistoryPast((prev) => [...prev.slice(-24), graph]);
    setHistoryFuture([]);
    setGraph(nextGraph);
  }, [graph]);

  const handleUndo = () => {
    const prev = historyPast[historyPast.length - 1];
    if (!prev) return;
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [graph, ...f]);
    setGraph(prev);
  };

  const handleRedo = () => {
    const next = historyFuture[0];
    if (!next) return;
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p, graph]);
    setGraph(next);
  };

  const handleAddNode = (def: NodeRegistryDefinition, position?: { x: number; y: number }) => {
    const idx = graph.nodes.length + 1;
    const id = `${def.nodeType.split(".")[0]}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
    const pos = position ?? { x: 120 + (idx % 4) * 240, y: 110 + Math.floor(idx / 4) * 140 };
    const newNode: WorkflowGraphNode = {
      id,
      type: def.nodeType,
      label: def.displayName,
      config: {},
      position: pos,
    };
    const nextEdges = [...graph.edges];
    if (selectedIds.length === 1) {
      nextEdges.push({
        id: `edge-${Date.now()}`,
        source: selectedIds[0]!,
        sourceHandle: "default",
        target: id,
        targetHandle: "default",
      });
    }
    commitGraph({ ...graph, nodes: [...graph.nodes, newNode], edges: nextEdges });
    setSelectedIds([id]);
  };

  const handleStartDrag = (nodeId: string, clientX: number, clientY: number) => {
    const target = graph.nodes.find((n) => n.id === nodeId);
    if (!target) return;
    dragRef.current = {
      nodeId,
      startX: clientX,
      startY: clientY,
      origX: target.position?.x ?? 80,
      origY: target.position?.y ?? 120,
    };
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      const d = dragRef.current;
      const dx = (e.clientX - d.startX) / zoom;
      const dy = (e.clientY - d.startY) / zoom;
      setGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === d.nodeId
            ? { ...n, position: { x: Math.round(d.origX + dx), y: Math.round(d.origY + dy) } }
            : n,
        ),
      }));
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [zoom]);

  const handlePortConnectStart = (nodeId: string, handle: string) => {
    setPendingConnect({ nodeId, handle });
  };

  const handlePortConnectEnd = (targetNodeId: string) => {
    if (!pendingConnect || pendingConnect.nodeId === targetNodeId) {
      setPendingConnect(null);
      return;
    }
    const edge: WorkflowGraphEdge = {
      id: `edge-${pendingConnect.nodeId}-${targetNodeId}-${graph.edges.length}`,
      source: pendingConnect.nodeId,
      sourceHandle: pendingConnect.handle,
      target: targetNodeId,
      targetHandle: "default",
    };
    commitGraph({ ...graph, edges: [...graph.edges, edge] });
    setPendingConnect(null);
  };

  const selectedNode = useMemo(
    () => (selectedIds.length === 1 ? graph.nodes.find((n) => n.id === selectedIds[0]) ?? null : null),
    [graph.nodes, selectedIds],
  );

  const nodeById = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);

  const callApi = async (
    actionKey: string,
    url: string,
    method: "PATCH" | "POST",
    body?: unknown,
  ) => {
    setBusyAction(actionKey);
    setFeedback(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ kind: "error", text: json?.error?.message ?? "Operation failed." });
        return null;
      }
      return json.data;
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Network error" });
      return null;
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveDraft = async () => {
    const data = await callApi("save", `/api/v1/school/automation/workflows/${workflowId}`, "PATCH", {
      name: workflowName,
      graph: { ...graph, name: workflowName },
    });
    if (data?.validation) {
      setValidationState({
        valid: data.validation.valid,
        errors: data.validation.errors ?? [],
        warnings: data.validation.warnings ?? [],
      });
      setStatus(data.workflow?.status ?? status);
      setFeedback({ kind: "success", text: "Draft workflow graph saved." });
    }
  };

  const handleValidate = async () => {
    await handleSaveDraft();
    const data = await callApi(
      "validate",
      `/api/v1/school/automation/workflows/${workflowId}/validate`,
      "POST",
      {},
    );
    if (data) {
      setValidationState({
        valid: data.valid,
        errors: data.errors ?? [],
        warnings: data.warnings ?? [],
      });
    }
  };

  const handlePublish = async () => {
    const data = await callApi(
      "publish",
      `/api/v1/school/automation/workflows/${workflowId}/publish`,
      "POST",
      {},
    );
    if (data?.workflow) {
      setStatus(data.workflow.status);
      setFeedback({ kind: "success", text: "Immutable workflow version published." });
    }
  };

  const handleActivate = async () => {
    const data = await callApi(
      "activate",
      `/api/v1/school/automation/workflows/${workflowId}/activate`,
      "POST",
      {},
    );
    if (data?.status) {
      setStatus(data.status);
      setFeedback({ kind: "success", text: "Workflow activated for school production triggers." });
    }
  };

  const handlePause = async () => {
    const data = await callApi(
      "pause",
      `/api/v1/school/automation/workflows/${workflowId}/pause`,
      "POST",
      {},
    );
    if (data?.status) {
      setStatus(data.status);
      setFeedback({ kind: "success", text: "Workflow paused cleanly." });
    }
  };

  const renderTypedNode = (node: WorkflowGraphNode) => {
    const def = AUTOMATION_NODE_REGISTRY.find((d) => d.nodeType === node.type);
    const props = {
      node,
      selected: selectedIds.includes(node.id),
      onSelect: (id: string, additive?: boolean) => {
        setSelectedIds((prev) =>
          additive ? (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]) : [id],
        );
      },
      onStartDrag: handleStartDrag,
      onPortConnectStart: handlePortConnectStart,
      onPortConnectEnd: handlePortConnectEnd,
    };

    switch (def?.category) {
      case "TRIGGER":
        return <TriggerNode key={node.id} {...props} />;
      case "CONDITION":
        return <ConditionNode key={node.id} {...props} />;
      case "APPROVAL":
        return <ApprovalNode key={node.id} {...props} />;
      case "DELAY":
      case "WAIT_EVENT":
        return <DelayNode key={node.id} {...props} />;
      case "LOOP":
        return <LoopNode key={node.id} {...props} />;
      default:
        return <ActionNode key={node.id} {...props} />;
    }
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] min-h-[640px] flex-col rounded-xl border border-border bg-background overflow-hidden">
      <WorkflowToolbar
        workflowName={workflowName}
        status={status}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        busyAction={busyAction}
        onNameChange={setWorkflowName}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSaveDraft={handleSaveDraft}
        onValidate={handleValidate}
        onOpenTest={() => setShowTestPanel((v) => !v)}
        onToggleHistory={() => setShowHistory((v) => !v)}
        onPublish={handlePublish}
        onActivate={handleActivate}
        onPause={handlePause}
      />

      {feedback ? (
        <div className="border-b border-border px-4 py-2">
          <InlineAlert variant={feedback.kind === "error" ? "destructive" : "success"}>
            {feedback.text}
          </InlineAlert>
        </div>
      ) : null}

      <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
        <WorkflowNodeLibrary onAddNode={(def) => handleAddNode(def)} />

        <div className="relative flex-1 overflow-auto bg-muted/25">
          {pendingConnect ? (
            <div className="sticky top-2 z-20 mx-auto w-fit rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground shadow">
              Select target &ldquo;In&rdquo; port to connect from {pendingConnect.nodeId} [{pendingConnect.handle}] &bull;{" "}
              <button type="button" className="underline" onClick={() => setPendingConnect(null)}>
                Cancel
              </button>
            </div>
          ) : null}

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const nodeType = e.dataTransfer.getData("application/x-arclivo-node");
              const def = AUTOMATION_NODE_REGISTRY.find((d) => d.nodeType === nodeType);
              if (!def) return;
              const rect = e.currentTarget.getBoundingClientRect();
              handleAddNode(def, {
                x: Math.round((e.clientX - rect.left - pan.x) / zoom),
                y: Math.round((e.clientY - rect.top - pan.y) / zoom),
              });
            }}
            onClick={() => setSelectedIds([])}
            className="relative min-h-[600px] min-w-[1100px] h-full w-full"
            style={{
              backgroundImage:
                "radial-gradient(circle, rgba(120,120,140,0.18) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "0 0",
            }}
          >
            <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
              <defs>
                <marker
                  id="wf-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" className="fill-muted-foreground" />
                </marker>
              </defs>
              {graph.edges.map((edge) => (
                <WorkflowConnection
                  key={edge.id}
                  edge={edge}
                  sourceNode={nodeById.get(edge.source)}
                  targetNode={nodeById.get(edge.target)}
                />
              ))}
            </svg>

            {graph.nodes.map(renderTypedNode)}
          </div>

          {/* Canvas controls & Mini-map */}
          <div className="sticky bottom-3 left-3 z-20 flex w-fit items-center gap-1 rounded-lg border border-border bg-card/95 p-1 shadow-sm backdrop-blur">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.1) * 10) / 10))}
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
            <span className="px-1.5 text-[11px] font-mono">{Math.round(zoom * 100)}%</span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 10) / 10))}
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <WorkflowNodeInspector
          node={selectedNode}
          allNodes={graph.nodes}
          edges={graph.edges}
          onUpdateNode={(nextNode) => {
            commitGraph({
              ...graph,
              nodes: graph.nodes.map((n) => (n.id === nextNode.id ? nextNode : n)),
            });
          }}
          onDeleteNode={(nodeId) => {
            commitGraph({
              ...graph,
              nodes: graph.nodes.filter((n) => n.id !== nodeId),
              edges: graph.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
            });
            setSelectedIds([]);
          }}
          onConnectEdge={(source, sourceHandle, target) => {
            commitGraph({
              ...graph,
              edges: [
                ...graph.edges,
                { id: `edge-${Date.now()}`, source, sourceHandle, target, targetHandle: "default" },
              ],
            });
          }}
          onRemoveEdge={(edgeId) => {
            commitGraph({
              ...graph,
              edges: graph.edges.filter((e) => e.id !== edgeId),
            });
          }}
        />
      </div>

      {(validationState.valid !== null || showTestPanel || showHistory) ? (
        <div className="grid grid-cols-1 gap-3 border-t border-border bg-muted/15 p-3 lg:grid-cols-3 max-h-72 overflow-y-auto">
          {validationState.valid !== null ? (
            <WorkflowValidator
              valid={validationState.valid}
              errors={validationState.errors}
              warnings={validationState.warnings}
            />
          ) : null}
          {showTestPanel ? (
            <WorkflowTestPanel workflowId={workflowId} onClose={() => setShowTestPanel(false)} />
          ) : null}
          {showHistory ? (
            <WorkflowVersionHistory versions={initialVersions} activeVersionId={activeVersionId} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
