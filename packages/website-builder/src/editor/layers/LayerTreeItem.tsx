"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, GripVertical, Lock, Trash2, Unlock } from "lucide-react";
import { useState } from "react";
import { getWebsiteComponentDefinition } from "../../registry/component-registry";
import type { WebsiteSectionConfig } from "../../types";

export function LayerTreeItem({
  section,
  index,
  totalCount,
  selected,
  onSelect,
  onMoveOffset,
  onToggleVisibility,
  onToggleLock,
  onRename,
  onDuplicate,
  onRemove,
}: {
  section: WebsiteSectionConfig;
  index: number;
  totalCount: number;
  selected: boolean;
  onSelect: () => void;
  onMoveOffset: (delta: -1 | 1) => void;
  onToggleVisibility: () => void;
  onToggleLock: () => void;
  onRename: (name: string) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const compKey = section.component ?? section.componentId ?? "unknown";
  const def = getWebsiteComponentDefinition(compKey);
  const label = section.style?.layerName || def?.displayName || compKey;
  const locked = Boolean(section.style?.locked);
  const hidden = section.enabled === false;
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(label);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
    disabled: locked,
    data: {
      kind: "reorder-section",
      sectionId: section.id,
      index,
    },
  });

  const sortableStyle = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={{
        ...sortableStyle,
        display: "flex",
        alignItems: "center",
        gap: 4,
        padding: "5px 6px",
        borderColor: selected ? "var(--wb-accent)" : undefined,
        background: selected ? "var(--wb-accent-soft)" : undefined,
      }}
      className="wb-card"
      data-testid={`layer-item-${section.id}`}
    >
      <button
        type="button"
        {...(locked ? {} : attributes)}
        {...(locked ? {} : listeners)}
        disabled={locked}
        className="wb-btn wb-btn-icon"
        style={{ width: 20, height: 22, border: "none", cursor: locked ? "not-allowed" : "grab" }}
        aria-label={`Drag layer ${label}`}
      >
        <GripVertical size={12} aria-hidden="true" />
      </button>

      <div style={{ flex: 1, minWidth: 0 }}>
        {renaming ? (
          <input
            type="text"
            className="wb-input"
            style={{ height: 24, padding: "2px 6px", fontSize: 11.5 }}
            autoFocus
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={() => {
              setRenaming(false);
              onRename(draftName);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setRenaming(false);
                onRename(draftName);
              } else if (e.key === "Escape") {
                setRenaming(false);
                setDraftName(label);
              }
            }}
          />
        ) : (
          <button
            type="button"
            onClick={onSelect}
            onDoubleClick={() => {
              setDraftName(label);
              setRenaming(true);
            }}
            style={{
              background: "transparent",
              border: "none",
              padding: 0,
              color: hidden ? "var(--wb-muted)" : "var(--wb-text)",
              textAlign: "left",
              fontSize: 12,
              fontWeight: selected ? 600 : 500,
              width: "100%",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              cursor: "pointer",
            }}
            title="Click to select, double-click to rename layer"
          >
            {index + 1}. {label}
          </button>
        )}
      </div>

      <div style={{ display: "flex", gap: 2 }}>
        <button
          type="button"
          className="wb-btn wb-btn-icon"
          style={{ width: 22, height: 22 }}
          disabled={locked || index === 0}
          onClick={() => onMoveOffset(-1)}
          aria-label={`Move ${label} up`}
        >
          <ArrowUp size={11} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="wb-btn wb-btn-icon"
          style={{ width: 22, height: 22 }}
          disabled={locked || index === totalCount - 1}
          onClick={() => onMoveOffset(1)}
          aria-label={`Move ${label} down`}
        >
          <ArrowDown size={11} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="wb-btn wb-btn-icon"
          style={{ width: 22, height: 22 }}
          onClick={onToggleVisibility}
          aria-label={hidden ? `Show ${label}` : `Hide ${label}`}
        >
          {hidden ? <EyeOff size={11} aria-hidden="true" /> : <Eye size={11} aria-hidden="true" />}
        </button>
        <button
          type="button"
          className="wb-btn wb-btn-icon"
          style={{ width: 22, height: 22 }}
          onClick={onToggleLock}
          aria-label={locked ? `Unlock ${label}` : `Lock ${label}`}
        >
          {locked ? <Lock size={11} aria-hidden="true" /> : <Unlock size={11} aria-hidden="true" />}
        </button>
        <button
          type="button"
          className="wb-btn wb-btn-icon"
          style={{ width: 22, height: 22 }}
          onClick={onDuplicate}
          aria-label={`Duplicate ${label}`}
        >
          <Copy size={11} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="wb-btn wb-btn-icon wb-btn-danger"
          style={{ width: 22, height: 22 }}
          disabled={locked}
          onClick={onRemove}
          aria-label={`Remove ${label}`}
        >
          <Trash2 size={11} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
