"use client";

import { ImageIcon, RotateCcw } from "lucide-react";
import { useId } from "react";
import { useWebsiteEditorStore } from "../store/editor-context";
import type { EditorFieldDefinition } from "../../types";
import { isSafeHref } from "../../utils/safety";
import { ColorPicker } from "./ColorPicker";
import { RepeaterField } from "./RepeaterField";

const APPROVED_ICONS = [
  "award",
  "book",
  "building",
  "calendar",
  "check",
  "globe",
  "graduation",
  "heart",
  "library",
  "microscope",
  "palette",
  "shield",
  "sparkles",
  "star",
  "trophy",
  "users",
];

export function SchemaFieldRenderer({
  field,
  value,
  allValues,
  onChange,
  onReset,
  onOpenMediaPicker,
}: {
  field: EditorFieldDefinition;
  value: unknown;
  allValues: Record<string, unknown>;
  onChange: (nextValue: unknown) => void;
  onReset?: () => void;
  onOpenMediaPicker: (onPicked: (assetId: string) => void) => void;
}) {
  const reactId = useId();
  const fieldId = `wb-field-${field.name}-${reactId}`;
  const mediaMap = useWebsiteEditorStore((s) => s.document.media);

  if (field.visibleWhen) {
    const depVal = allValues[field.visibleWhen.field];
    if (depVal !== field.visibleWhen.equals) {
      return null;
    }
  }

  if (field.type === "repeater") {
    return (
      <RepeaterField
        field={field}
        items={Array.isArray(value) ? (value as Record<string, unknown>[]) : []}
        onChange={(nextItems) => onChange(nextItems)}
        onOpenMediaPicker={onOpenMediaPicker}
      />
    );
  }

  if (field.type === "color") {
    return (
      <ColorPicker
        id={fieldId}
        label={field.label}
        value={typeof value === "string" ? value : undefined}
        onChange={(hex) => onChange(hex)}
        onReset={onReset}
      />
    );
  }

  if (field.type === "boolean" || field.type === "visibility") {
    const checked = Boolean(value ?? field.defaultValue ?? false);
    return (
      <label
        htmlFor={fieldId}
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 8,
          cursor: "pointer",
        }}
      >
        <div>
          <span className="wb-label" style={{ marginBottom: 0 }}>
            {field.label}
          </span>
          {field.description ? <p className="wb-help">{field.description}</p> : null}
        </div>
        <input
          id={fieldId}
          type="checkbox"
          checked={checked}
          disabled={field.readOnly}
          onChange={(e) => onChange(e.target.checked)}
          data-testid={`field-${field.name}`}
        />
      </label>
    );
  }

  if (field.type === "image" || field.type === "media-reference") {
    const assetId = typeof value === "string" ? value : "";
    const resolved = assetId ? mediaMap[assetId] : undefined;
    return (
      <div style={{ display: "grid", gap: 6 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <label className="wb-label" style={{ marginBottom: 0 }}>
            {field.label}
          </label>
          {assetId ? (
            <button
              type="button"
              className="wb-btn"
              style={{ height: 22, padding: "0 6px", fontSize: 11 }}
              onClick={() => onChange(undefined)}
            >
              Clear
            </button>
          ) : null}
        </div>
        <div className="wb-card" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {resolved?.url ? (
            <img
              src={resolved.url}
              alt={resolved.alt || "Selected asset"}
              style={{ width: 44, height: 34, objectFit: "cover", borderRadius: 4 }}
            />
          ) : (
            <div
              style={{
                width: 44,
                height: 34,
                borderRadius: 4,
                background: "var(--wb-border)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <ImageIcon size={14} aria-hidden="true" />
            </div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11.5, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis" }}>
              {resolved ? resolved.alt || resolved.assetId : "No image selected"}
            </div>
            <button
              type="button"
              className="wb-btn"
              style={{ height: 24, marginTop: 4, fontSize: 11 }}
              onClick={() => onOpenMediaPicker((pickedId) => onChange(pickedId))}
              data-testid={`pick-media-${field.name}`}
            >
              Choose Approved Media
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (field.type === "icon") {
    const current = typeof value === "string" ? value : String(field.defaultValue ?? "star");
    return (
      <div>
        <label htmlFor={fieldId} className="wb-label">
          {field.label}
        </label>
        <select
          id={fieldId}
          className="wb-select"
          value={current}
          onChange={(e) => onChange(e.target.value)}
        >
          {APPROVED_ICONS.map((icon) => (
            <option key={icon} value={icon}>
              {icon}
            </option>
          ))}
        </select>
      </div>
    );
  }

  if (
    field.type === "select" ||
    field.type === "layout-preset" ||
    field.type === "spacing-preset" ||
    field.type === "alignment" ||
    field.type === "border-radius" ||
    field.type === "animation"
  ) {
    const stringVal = value !== undefined && value !== null ? String(value) : String(field.defaultValue ?? "");
    return (
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
          <label htmlFor={fieldId} className="wb-label" style={{ marginBottom: 0 }}>
            {field.label}
          </label>
          {onReset ? (
            <button
              type="button"
              title="Reset to default"
              className="wb-btn wb-btn-icon"
              style={{ width: 20, height: 20, border: "none" }}
              onClick={onReset}
              aria-label={`Reset ${field.label}`}
            >
              <RotateCcw size={11} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <select
          id={fieldId}
          className="wb-select"
          value={stringVal}
          disabled={field.readOnly}
          onChange={(e) => {
            const raw = e.target.value;
            // Preserve numeric option values (e.g. columns = 2 | 3 | 4)
            if (typeof field.defaultValue === "number" && /^\d+$/.test(raw)) {
              onChange(Number(raw));
            } else {
              onChange(raw);
            }
          }}
          data-testid={`field-${field.name}`}
        >
          {(field.options ?? []).map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {field.description ? <p className="wb-help">{field.description}</p> : null}
      </div>
    );
  }

  if (field.type === "radio") {
    const current = String(value ?? field.defaultValue ?? "");
    return (
      <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
        <legend className="wb-label">{field.label}</legend>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {(field.options ?? []).map((opt) => (
            <label
              key={opt.value}
              style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12 }}
            >
              <input
                type="radio"
                name={fieldId}
                checked={current === opt.value}
                onChange={() => onChange(opt.value)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  if (field.type === "multi-select") {
    const selectedArr = Array.isArray(value) ? value.map(String) : [];
    return (
      <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
        <legend className="wb-label">{field.label}</legend>
        <div style={{ display: "grid", gap: 4 }}>
          {(field.options ?? []).map((opt) => {
            const checked = selectedArr.includes(opt.value);
            return (
              <label key={opt.value} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...selectedArr, opt.value]
                      : selectedArr.filter((v) => v !== opt.value);
                    onChange(next);
                  }}
                />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }

  if (field.type === "link") {
    const strVal = typeof value === "string" ? value : "";
    const invalid = strVal.length > 0 && !isSafeHref(strVal);
    return (
      <div>
        <label htmlFor={fieldId} className="wb-label">
          {field.label}
        </label>
        <input
          id={fieldId}
          type="text"
          className="wb-input"
          value={strVal}
          placeholder="/admissions or https://..."
          onChange={(e) => onChange(e.target.value)}
          data-testid={`field-${field.name}`}
        />
        {invalid ? (
          <p role="alert" style={{ fontSize: 11, color: "var(--wb-danger)", marginTop: 3 }}>
            Links must start with `/`, `#`, or `https://` (JavaScript URLs are blocked).
          </p>
        ) : (
          <p className="wb-help">Use internal `/page` paths or approved `https://` links.</p>
        )}
      </div>
    );
  }

  if (field.type === "number") {
    const numVal = typeof value === "number" ? value : Number(field.defaultValue ?? 0);
    return (
      <div>
        <label htmlFor={fieldId} className="wb-label">
          {field.label}
        </label>
        <input
          id={fieldId}
          type="number"
          className="wb-input"
          value={Number.isFinite(numVal) ? numVal : 0}
          min={field.validation?.min}
          max={field.validation?.max}
          onChange={(e) => onChange(Number(e.target.value))}
          data-testid={`field-${field.name}`}
        />
      </div>
    );
  }

  if (field.type === "long-text" || field.type === "rich-text") {
    const strVal = typeof value === "string" ? value : "";
    return (
      <div>
        <label htmlFor={fieldId} className="wb-label">
          {field.label}
          {field.required ? <span style={{ color: "var(--wb-danger)" }}> *</span> : null}
        </label>
        <textarea
          id={fieldId}
          rows={field.type === "rich-text" ? 6 : 3}
          className="wb-textarea"
          value={strVal}
          maxLength={field.validation?.maxLength ?? 4000}
          disabled={field.readOnly}
          placeholder={
            field.type === "rich-text"
              ? "Structured paragraphs or - bullet lines (no raw HTML/scripts)..."
              : field.placeholder
          }
          onChange={(e) => onChange(e.target.value)}
          data-testid={`field-${field.name}`}
        />
        {field.type === "rich-text" ? (
          <p className="wb-help">Markdown headings (`##`) and bullets (`- `) render safely without HTML injection.</p>
        ) : null}
      </div>
    );
  }

  // Default: text field
  const textVal = typeof value === "string" ? value : "";
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <label htmlFor={fieldId} className="wb-label" style={{ marginBottom: 0 }}>
          {field.label}
          {field.required ? <span style={{ color: "var(--wb-danger)" }}> *</span> : null}
        </label>
        {onReset ? (
          <button
            type="button"
            className="wb-btn wb-btn-icon"
            style={{ width: 20, height: 20, border: "none" }}
            onClick={onReset}
            aria-label={`Reset ${field.label}`}
          >
            <RotateCcw size={11} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <input
        id={fieldId}
        type="text"
        className="wb-input"
        value={textVal}
        disabled={field.readOnly}
        placeholder={field.placeholder}
        maxLength={field.validation?.maxLength ?? 500}
        onChange={(e) => onChange(e.target.value)}
        data-testid={`field-${field.name}`}
      />
      {field.description ? <p className="wb-help">{field.description}</p> : null}
    </div>
  );
}
