# Visual Workflow Builder Studio

Located at `/portal/automation/builder/[workflowId]`, the three-panel workflow studio uses existing shared UI components (`@arclivo/ui`, Tailwind CSS, Lucide React, `@dnd-kit/core` compatibility) with full keyboard navigation alternatives.

- Note: `@xyflow/react` is not installed in offline workspace `node_modules`; `WorkflowCanvas` provides a self-contained SVG Bezier connector canvas supporting node drag-and-drop, zoom/pan controls, multi-selection, port connection handles, undo/redo stacks, and accessible keyboard buttons while persisting React Flow-compatible `nodes` and `edges` JSON shapes.
- Left panel: `WorkflowNodeLibrary` with search, category filters, draggable cards, and click-to-add buttons.
- Center canvas: Grid canvas with interactive SVG edge connectors (`WorkflowConnection`) and typed node renderers (`TriggerNode`, `ConditionNode`, `ActionNode`, `ApprovalNode`, `DelayNode`, `LoopNode`).
- Right panel: `WorkflowNodeInspector` with JSON parameters, `ExpressionBuilder`, `ScheduleBuilder`, `VariablePicker`, and keyboard edge connector.
