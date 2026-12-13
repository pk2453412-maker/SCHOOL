"use client";

import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Lock,
  Pencil,
  RotateCcw,
  Trash2,
  Unlock,
} from "lucide-react";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";
import type { DraggableAttributes } from "@dnd-kit/core";

export function SectionActionToolbar({
  sectionLabel,
  index,
  totalCount,
  locked,
  hidden,
  canEditInline,
  dragAttributes,
  dragListeners,
  onEditInline,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onToggleVisibility,
  onToggleLock,
  onReset,
  onSaveAsReusable,
  onRemove,
}: {
  sectionLabel: string;
  index: number;
  totalCount: number;
  locked: boolean;
  hidden: boolean;
  canEditInline: boolean;
  dragAttributes?: DraggableAttributes;
  dragListeners?: SyntheticListenerMap;
  onEditInline: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onToggleVisibility: () => void;
  onToggleLock: () => void;
  onReset: () => void;
  onSaveAsReusable?: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="wb-section-badge-bar" data-testid="section-action-toolbar">
      <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
        <button
          type="button"
          {...(locked ? {} : dragAttributes)}
          {...(locked ? {} : dragListeners)}
          disabled={locked}
          style={{
            background: "transparent",
            border: "none",
            color: "#e2e8f0",
            cursor: locked ? "not-allowed" : "grab",
            display: "inline-flex",
            padding: 2,
          }}
          aria-label={`Drag section ${sectionLabel}`}
        >
          <GripVertical size={13} aria-hidden="true" />
        </button>
        <span style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis" }}>
          {sectionLabel}
        </span>
        {hidden ? <span style={{ color: "#fbbf24" }}>(Hidden)</span> : null}
        {locked ? <span style={{ color: "#fbbf24" }}>(Locked)</span> : null}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
        {canEditInline && !locked ? (
          <ToolbarIconBtn label="Quick inline edit" onClick={onEditInline}>
            <Pencil size={12} aria-hidden="true" />
          </ToolbarIconBtn>
        ) : null}
        <ToolbarIconBtn
          label="Move section up"
          disabled={locked || index === 0}
          onClick={onMoveUp}
          testId="section-move-up"
        >
          <ArrowUp size={12} aria-hidden="true" />
        </ToolbarIconBtn>
        <ToolbarIconBtn
          label="Move section down"
          disabled={locked || index === totalCount - 1}
          onClick={onMoveDown}
          testId="section-move-down"
        >
          <ArrowDown size={12} aria-hidden="true" />
        </ToolbarIconBtn>
        <ToolbarIconBtn label="Duplicate section" onClick={onDuplicate} testId="section-duplicate">
          <Copy size={12} aria-hidden="true" />
        </ToolbarIconBtn>
        <ToolbarIconBtn
          label={hidden ? "Show section" : "Hide section"}
          onClick={onToggleVisibility}
        >
          {hidden ? <EyeOff size={12} aria-hidden="true" /> : <Eye size={12} aria-hidden="true" />}
        </ToolbarIconBtn>
        <ToolbarIconBtn label={locked ? "Unlock section" : "Lock section"} onClick={onToggleLock}>
          {locked ? <Lock size={12} aria-hidden="true" /> : <Unlock size={12} aria-hidden="true" />}
        </ToolbarIconBtn>
        {onSaveAsReusable ? (
          <ToolbarIconBtn label="Save as reusable section" onClick={onSaveAsReusable}>
            <BookmarkPlus size={12} aria-hidden="true" />
          </ToolbarIconBtn>
        ) : null}
        <ToolbarIconBtn label="Reset section" disabled={locked} onClick={onReset}>
          <RotateCcw size={12} aria-hidden="true" />
        </ToolbarIconBtn>
        <ToolbarIconBtn
          label="Remove section"
          disabled={locked}
          onClick={onRemove}
          danger
          testId="section-remove"
        >
          <Trash2 size={12} aria-hidden="true" />
        </ToolbarIconBtn>
      </div>
    </div>
  );
}

function ToolbarIconBtn({
  label,
  disabled,
  onClick,
  danger,
  testId,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  danger?: boolean;
  testId?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      data-testid={testId}
      style={{
        background: "transparent",
        border: "none",
        color: danger ? "#fca5a5" : "#f8fafc",
        opacity: disabled ? 0.35 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
        width: 24,
        height: 22,
        display: "inline-grid",
        placeItems: "center",
        borderRadius: 4,
      }}
    >
      {children}
    </button>
  );
}
