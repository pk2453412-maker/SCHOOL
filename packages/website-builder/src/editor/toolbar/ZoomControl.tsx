"use client";

import { PREVIEW_ZOOM_PRESETS } from "../../preview/preview-presets";
import { useWebsiteEditorStore } from "../store/editor-context";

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
        {PREVIEW_ZOOM_PRESETS.map((choice) => (
          <option key={String(choice.value)} value={String(choice.value)}>
            {choice.value === "fit" ? "Fit width" : choice.label}
          </option>
        ))}
      </select>
    </label>
  );
}
