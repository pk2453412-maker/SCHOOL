"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import type { WebsiteSectionConfig } from "../../types";
import { useWebsiteEditorStore } from "../store/editor-context";

/**
 * Strips potentially unsafe HTML brackets from pasted/typed text so
 * raw HTML injection is never stored inside structured text properties.
 */
function sanitizeInlineInput(raw: string): string {
  return raw.replace(/[<>]/g, "").slice(0, 4000);
}

export function InlineTextEditor({ section }: { section: WebsiteSectionConfig }) {
  const inlineEditing = useWebsiteEditorStore((s) => s.inlineEditing);
  const setInlineEditing = useWebsiteEditorStore((s) => s.setInlineEditing);
  const updateSectionProps = useWebsiteEditorStore((s) => s.updateSectionProps);

  const props = (section.props ?? section.config ?? {}) as Record<string, unknown>;
  const [heading, setHeading] = useState(typeof props.heading === "string" ? props.heading : "");
  const [description, setDescription] = useState(
    typeof props.description === "string"
      ? props.description
      : typeof props.body === "string"
        ? props.body
        : "",
  );
  const bodyKey = typeof props.body === "string" && typeof props.description !== "string"
    ? "body"
    : "description";

  if (!inlineEditing || inlineEditing.sectionId !== section.id) {
    return null;
  }

  const handleCommit = () => {
    const patch: Record<string, unknown> = {};
    if (typeof props.heading === "string" && heading.trim()) {
      patch.heading = sanitizeInlineInput(heading.trim());
    }
    if (typeof props[bodyKey] === "string") {
      patch[bodyKey] = sanitizeInlineInput(description);
    }
    if (Object.keys(patch).length > 0) {
      updateSectionProps(section.id, patch, {
        groupKey: `inline-${section.id}`,
        label: "Inline text edit",
      });
    }
    setInlineEditing(null);
  };

  return (
    <div
      className="wb-card"
      onClick={(e) => e.stopPropagation()}
      style={{
        margin: "8px 12px 12px",
        padding: 12,
        background: "var(--wb-panel)",
        borderColor: "var(--wb-accent)",
        boxShadow: "var(--wb-shadow-md)",
        display: "grid",
        gap: 8,
      }}
      data-testid="inline-text-editor"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--wb-accent)" }}>
          Safe Inline Text Editor (Plain / Structured Text Only)
        </span>
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className="wb-btn"
            style={{ height: 26, padding: "0 8px" }}
            onClick={() => setInlineEditing(null)}
          >
            <X size={12} aria-hidden="true" />
            <span>Cancel</span>
          </button>
          <button
            type="button"
            className="wb-btn wb-btn-primary"
            style={{ height: 26, padding: "0 8px" }}
            onClick={handleCommit}
            data-testid="inline-edit-commit"
          >
            <Check size={12} aria-hidden="true" />
            <span>Apply</span>
          </button>
        </div>
      </div>

      {typeof props.heading === "string" ? (
        <div>
          <label className="wb-label" htmlFor="inline-heading-input">Heading</label>
          <input
            id="inline-heading-input"
            type="text"
            className="wb-input"
            autoFocus
            maxLength={240}
            value={heading}
            onChange={(e) => setHeading(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleCommit();
              } else if (e.key === "Escape") {
                setInlineEditing(null);
              }
            }}
          />
        </div>
      ) : null}

      {typeof props.description === "string" || typeof props.body === "string" ? (
        <div>
          <label className="wb-label" htmlFor="inline-desc-input">
            {bodyKey === "body" ? "Body Text" : "Description"}
          </label>
          <textarea
            id="inline-desc-input"
            rows={3}
            className="wb-textarea"
            maxLength={4000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
      ) : null}
    </div>
  );
}
