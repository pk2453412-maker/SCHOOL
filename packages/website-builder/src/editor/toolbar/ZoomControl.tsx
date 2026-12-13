"use client";

import { useWebsiteEditorStore } from "../store/editor-context";

const ZOOM_CHOICES: ReadonlyArray<{ label: string; value: number | "fit" }> = [
  { label: "Fit width", value: "fit" },
  { label: "50%", value: 0.5 },
  { label: "75%", value: 0.75 },
  { label: "100%", value: 1 },
  { label: "125%", value: 1.25 },
];

export function ZoomControl() {
  const zoom = useWebsiteEditorStore((s) => s.zoom);
  const setZoom = useWebsiteEditorStore((s) => s.setZoom);

  return (
    <label className="wb-toolbar-group" aria-label="Canvas zoom level">
      <select
        aria-label="Canvas zoom"
        className="wb-select"
        style={{ width: 92, height: 30, padding: "2px 6px", fontSize: 12 }}
        value={zoom === "fit" ? "fit" : String(zoom)}
        onChange={(e) => {
          const val = e.target.value;
          setZoom(val === "fit" ? "fit" : Number(val));
        }}
        data-testid="zoom-selector"
      >
        {ZOOM_CHOICES.map((choice) => (
          <option key={String(choice.value)} value={String(choice.value)}>
            {choice.label}
          </option>
        ))}
      </select>
    </label>
  );
}
