"use client";

import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { EDITOR_LIMITS } from "../../policies/editor-limits";
import type { EditorFieldDefinition } from "../../types";
import { SchemaFieldRenderer } from "./SchemaFieldRenderer";

function createDefaultItem(itemFields: readonly EditorFieldDefinition[]): Record<string, unknown> {
  const item: Record<string, unknown> = {};
  for (const field of itemFields) {
    if (field.defaultValue !== undefined) {
      item[field.name] = field.defaultValue;
    } else if (field.type === "text" && field.required) {
      item[field.name] = `New ${field.label}`;
    } else if (field.type === "long-text" && field.required) {
      item[field.name] = `Enter ${field.label.toLowerCase()}`;
    } else if (field.type === "link" && field.required) {
      item[field.name] = "/";
    } else if (field.type === "select" && field.options?.[0]) {
      item[field.name] = field.options[0].value;
    }
  }
  return item;
}

export function RepeaterField({
  field,
  items,
  onChange,
  onOpenMediaPicker,
}: {
  field: EditorFieldDefinition;
  items: Record<string, unknown>[];
  onChange: (nextItems: Record<string, unknown>[]) => void;
  onOpenMediaPicker: (onPicked: (assetId: string) => void) => void;
}) {
  const itemFields = field.itemFields ?? [];
  const maxItems = field.validation?.max ?? EDITOR_LIMITS.MAX_REPEATER_ITEMS;
  const minItems = field.validation?.min ?? 0;

  const [collapsedKeys, setCollapsedKeys] = useState<Record<string, boolean>>({});

  const handleAdd = () => {
    if (items.length >= maxItems) return;
    const created = createDefaultItem(itemFields);
    onChange([...items, created]);
  };

  const handleRemove = (idx: number) => {
    if (items.length <= minItems) return;
    const next = items.filter((_, i) => i !== idx);
    onChange(next);
  };

  const handleDuplicate = (idx: number) => {
    if (items.length >= maxItems) return;
    const source = items[idx];
    if (!source) return;
    const cloned = JSON.parse(JSON.stringify(source)) as Record<string, unknown>;
    const copy = [...items];
    copy.splice(idx + 1, 0, cloned);
    onChange(copy);
  };

  const handleMove = (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    if (!moved) return;
    copy.splice(targetIdx, 0, moved);
    onChange(copy);
  };

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <span className="wb-label" style={{ marginBottom: 0 }}>
          {field.label} ({items.length}/{maxItems})
        </span>
        <button
          type="button"
          className="wb-btn"
          style={{ height: 26, padding: "0 8px", fontSize: 11.5 }}
          disabled={items.length >= maxItems}
          onClick={handleAdd}
          data-testid={`repeater-add-${field.name}`}
        >
          <Plus size={12} aria-hidden="true" />
          <span>Add Item</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="wb-card" style={{ fontSize: 12, color: "var(--wb-muted)" }}>
          No items yet. Click Add Item to create an entry.
        </div>
      ) : null}

      {items.map((item, idx) => {
        const stableKey = `${field.name}-${idx}`;
        const collapsed = Boolean(collapsedKeys[stableKey]);
        const summaryTitle = String(
          item.title ?? item.heading ?? item.question ?? item.author ?? item.label ?? `Item ${idx + 1}`,
        );

        return (
          <div key={stableKey} className="wb-card" style={{ padding: 8, display: "grid", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              <button
                type="button"
                className="wb-btn"
                style={{
                  border: "none",
                  background: "transparent",
                  padding: "0 4px",
                  height: 24,
                  fontWeight: 600,
                  minWidth: 0,
                  flex: 1,
                  justifyContent: "flex-start",
                }}
                onClick={() =>
                  setCollapsedKeys((prev) => ({ ...prev, [stableKey]: !prev[stableKey] }))
                }
                aria-expanded={!collapsed}
              >
                {collapsed ? (
                  <ChevronRight size={13} aria-hidden="true" />
                ) : (
                  <ChevronDown size={13} aria-hidden="true" />
                )}
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                  {summaryTitle}
                </span>
              </button>

              <div style={{ display: "flex", gap: 2 }}>
                <button
                  type="button"
                  className="wb-btn wb-btn-icon"
                  style={{ width: 24, height: 24 }}
                  disabled={idx === 0}
                  onClick={() => handleMove(idx, -1)}
                  aria-label={`Move item ${idx + 1} up`}
                >
                  <ArrowUp size={12} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="wb-btn wb-btn-icon"
                  style={{ width: 24, height: 24 }}
                  disabled={idx === items.length - 1}
                  onClick={() => handleMove(idx, 1)}
                  aria-label={`Move item ${idx + 1} down`}
                >
                  <ArrowDown size={12} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="wb-btn wb-btn-icon"
                  style={{ width: 24, height: 24 }}
                  disabled={items.length >= maxItems}
                  onClick={() => handleDuplicate(idx)}
                  aria-label={`Duplicate item ${idx + 1}`}
                >
                  <Copy size={12} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="wb-btn wb-btn-icon wb-btn-danger"
                  style={{ width: 24, height: 24 }}
                  disabled={items.length <= minItems}
                  onClick={() => handleRemove(idx)}
                  aria-label={`Remove item ${idx + 1}`}
                  data-testid={`repeater-remove-${field.name}-${idx}`}
                >
                  <Trash2 size={12} aria-hidden="true" />
                </button>
              </div>
            </div>

            {!collapsed ? (
              <div style={{ display: "grid", gap: 8, paddingTop: 4, borderTop: "1px solid var(--wb-border)" }}>
                {itemFields.map((subField) => (
                  <SchemaFieldRenderer
                    key={`${stableKey}-${subField.name}`}
                    field={subField}
                    value={item[subField.name]}
                    allValues={item}
                    onChange={(nextVal) => {
                      const updatedItem = { ...item };
                      if (nextVal === undefined) {
                        delete updatedItem[subField.name];
                      } else {
                        updatedItem[subField.name] = nextVal;
                      }
                      const nextItems = [...items];
                      nextItems[idx] = updatedItem;
                      onChange(nextItems);
                    }}
                    onOpenMediaPicker={onOpenMediaPicker}
                  />
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
