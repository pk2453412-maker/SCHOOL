"use client";

import { useState } from "react";
import { useWebsiteEditorStore } from "../store/editor-context";
import { getContrastRatio } from "../../utils/contrast";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function ColorPicker({
  id,
  label,
  value,
  contrastAgainst,
  onChange,
  onReset,
}: {
  id: string;
  label: string;
  value?: string;
  contrastAgainst?: string;
  onChange: (nextHex: string) => void;
  onReset?: () => void;
}) {
  const themeColors = useWebsiteEditorStore((s) => s.document.theme.colors);
  const recentColors = useWebsiteEditorStore((s) => s.recentColors);
  const addRecentColor = useWebsiteEditorStore((s) => s.addRecentColor);

  const normalized = value && HEX_COLOR_RE.test(value) ? value.toUpperCase() : "";
  const [draftHex, setDraftHex] = useState(normalized);
  const [error, setError] = useState<string | null>(null);

  const themeSwatches = [
    { name: "Primary", hex: themeColors?.primary ?? "#172554" },
    { name: "Secondary", hex: themeColors?.secondary ?? "#FFFFFF" },
    { name: "Accent", hex: themeColors?.accent ?? "#D4A72C" },
    { name: "Surface", hex: themeColors?.surface ?? "#F8FAFC" },
    { name: "Background", hex: themeColors?.background ?? "#FFFFFF" },
    { name: "Heading", hex: themeColors?.heading ?? "#101828" },
    { name: "Text", hex: themeColors?.text ?? "#334155" },
  ];

  const commitHex = (raw: string) => {
    const candidate = raw.trim().startsWith("#") ? raw.trim() : `#${raw.trim()}`;
    if (!HEX_COLOR_RE.test(candidate)) {
      setError("Enter a valid 6-digit hex color (e.g. #172554).");
      return;
    }
    const upper = candidate.toUpperCase();
    setDraftHex(upper);
    setError(null);
    addRecentColor(upper);
    onChange(upper);
  };

  const ratio =
    normalized && contrastAgainst && HEX_COLOR_RE.test(contrastAgainst)
      ? getContrastRatio(normalized, contrastAgainst)
      : null;

  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <label htmlFor={id} className="wb-label" style={{ marginBottom: 0 }}>
          {label}
        </label>
        {onReset && normalized ? (
          <button
            type="button"
            className="wb-btn"
            style={{ height: 22, padding: "0 6px", fontSize: 10.5 }}
            onClick={() => {
              setDraftHex("");
              setError(null);
              onReset();
            }}
          >
            Reset
          </button>
        ) : null}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <input
          type="color"
          aria-label={`${label} color swatch`}
          value={normalized || "#172554"}
          onChange={(e) => commitHex(e.target.value)}
          style={{
            width: 32,
            height: 30,
            padding: 1,
            borderRadius: 6,
            border: "1px solid var(--wb-border-strong)",
            background: "var(--wb-panel)",
            cursor: "pointer",
          }}
        />
        <input
          id={id}
          type="text"
          className="wb-input"
          value={draftHex || normalized}
          placeholder="#172554"
          maxLength={7}
          onChange={(e) => {
            const val = e.target.value;
            setDraftHex(val);
            if (HEX_COLOR_RE.test(val.trim())) {
              const upper = val.trim().toUpperCase();
              setError(null);
              addRecentColor(upper);
              onChange(upper);
            }
          }}
          onBlur={() => {
            if (draftHex.trim() && !HEX_COLOR_RE.test(draftHex.trim())) {
              setError("Enter a valid 6-digit hex color (e.g. #172554).");
            }
          }}
          style={{ fontFamily: "monospace" }}
        />
      </div>

      {error ? (
        <span role="alert" style={{ fontSize: 11, color: "var(--wb-danger)" }}>
          {error}
        </span>
      ) : null}

      {ratio !== null ? (
        <div style={{ fontSize: 11, color: ratio >= 4.5 ? "var(--wb-success)" : "var(--wb-warn)" }}>
          Contrast ratio: <strong>{ratio}:1</strong> {ratio >= 4.5 ? "(AA Pass)" : "(Low contrast)"}
        </div>
      ) : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }} aria-label="Theme color swatches">
        {themeSwatches.map((swatch) => (
          <button
            key={swatch.name}
            type="button"
            title={`${swatch.name}: ${swatch.hex}`}
            aria-label={`Select ${swatch.name} (${swatch.hex})`}
            onClick={() => commitHex(swatch.hex)}
            style={{
              width: 20,
              height: 20,
              borderRadius: 4,
              border:
                normalized === swatch.hex.toUpperCase()
                  ? "2px solid var(--wb-accent)"
                  : "1px solid var(--wb-border-strong)",
              backgroundColor: swatch.hex,
              cursor: "pointer",
            }}
          />
        ))}
        {recentColors.slice(0, 5).map((hex) => (
          <button
            key={hex}
            type="button"
            title={`Recent: ${hex}`}
            aria-label={`Select recent color ${hex}`}
            onClick={() => commitHex(hex)}
            style={{
              width: 20,
              height: 20,
              borderRadius: 999,
              border: "1px solid var(--wb-border-strong)",
              backgroundColor: hex,
              cursor: "pointer",
            }}
          />
        ))}
      </div>
    </div>
  );
}
