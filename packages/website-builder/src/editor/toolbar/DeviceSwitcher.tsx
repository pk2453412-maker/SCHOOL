"use client";

import { useState } from "react";
import { Laptop, Monitor, RotateCw, Smartphone, Tablet } from "lucide-react";
import {
  previewViewportPresets,
  resolvePreviewDimensions,
} from "../../preview/preview-presets";
import { useWebsiteEditorStore } from "../store/editor-context";
import { DEVICE_VIEWPORT_WIDTHS, type WebsiteDevicePreset } from "../store/editor-types";

const QUICK_DEVICE_OPTIONS: ReadonlyArray<{
  id: WebsiteDevicePreset;
  label: string;
  width: number;
  icon: typeof Monitor;
}> = [
  { id: "desktop", label: "Desktop", width: DEVICE_VIEWPORT_WIDTHS.desktop, icon: Monitor },
  { id: "laptop", label: "Laptop", width: DEVICE_VIEWPORT_WIDTHS.laptop, icon: Laptop },
  { id: "tablet", label: "Tablet Portrait", width: DEVICE_VIEWPORT_WIDTHS.tablet, icon: Tablet },
  { id: "mobile", label: "Mobile", width: DEVICE_VIEWPORT_WIDTHS.mobile, icon: Smartphone },
  {
    id: "small-mobile",
    label: "Compact Mobile",
    width: DEVICE_VIEWPORT_WIDTHS["small-mobile"],
    icon: Smartphone,
  },
];

export function DeviceSwitcher() {
  const activeDevice = useWebsiteEditorStore((s) => s.activeDevice);
  const setActiveDevice = useWebsiteEditorStore((s) => s.setActiveDevice);
  const orientation = useWebsiteEditorStore((s) => s.previewOrientation);
  const setOrientation = useWebsiteEditorStore((s) => s.setPreviewOrientation);
  const customWidth = useWebsiteEditorStore((s) => s.customPreviewWidth);
  const customHeight = useWebsiteEditorStore((s) => s.customPreviewHeight);
  const setCustomDimensions = useWebsiteEditorStore((s) => s.setCustomPreviewDimensions);
  const previewRenderMode = useWebsiteEditorStore((s) => s.previewRenderMode);
  const setPreviewRenderMode = useWebsiteEditorStore((s) => s.setPreviewRenderMode);
  const [editingCustom, setEditingCustom] = useState(false);

  const dims = resolvePreviewDimensions({
    presetKey: activeDevice,
    orientation,
    customWidthPx: customWidth,
    customHeightPx: customHeight,
  });

  return (
    <div role="group" aria-label="Preview viewport size" className="wb-toolbar-group" style={{ position: "relative", gap: 4 }}>
      {QUICK_DEVICE_OPTIONS.map((item) => {
        const Icon = item.icon;
        const selected = activeDevice === item.id && !customWidth;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveDevice(item.id)}
            aria-pressed={selected}
            title={`${item.label} (${item.width}px)`}
            className={`wb-btn wb-btn-icon ${selected ? "wb-btn-active" : ""}`}
            data-testid={`device-${item.id}`}
          >
            <Icon size={14} aria-hidden="true" />
            <span className="sr-only">{item.label}</span>
          </button>
        );
      })}

      <select
        aria-label="All device viewport presets"
        className="wb-select"
        style={{ width: 132, height: 30, padding: "2px 6px", fontSize: 11.5 }}
        value={activeDevice}
        onChange={(e) => setActiveDevice(e.target.value as WebsiteDevicePreset)}
        data-testid="device-preset-select"
      >
        {previewViewportPresets.map((preset) => (
          <option key={preset.key} value={preset.key}>
            {preset.label} ({preset.widthPx}px)
          </option>
        ))}
      </select>

      <button
        type="button"
        className={`wb-btn wb-btn-icon ${orientation === "landscape" ? "wb-btn-active" : ""}`}
        onClick={() => setOrientation(orientation === "portrait" ? "landscape" : "portrait")}
        title={`Toggle orientation (${orientation})`}
        aria-label={`Toggle orientation (${orientation})`}
        data-testid="device-orientation-toggle"
      >
        <RotateCw size={13} aria-hidden="true" />
      </button>

      <button
        type="button"
        className={`wb-btn ${editingCustom || customWidth ? "wb-btn-active" : ""}`}
        style={{ height: 30, padding: "0 8px", fontSize: 11, fontVariantNumeric: "tabular-nums" }}
        onClick={() => setEditingCustom((v) => !v)}
        title="Custom viewport dimensions"
        data-testid="custom-dimensions-toggle"
      >
        {dims.widthPx}×{dims.heightPx}
      </button>

      <button
        type="button"
        className={`wb-btn ${previewRenderMode === "iframe" ? "wb-btn-active" : ""}`}
        style={{ height: 30, padding: "0 8px", fontSize: 11 }}
        onClick={() => setPreviewRenderMode(previewRenderMode === "iframe" ? "container" : "iframe")}
        title={previewRenderMode === "iframe" ? "Switch back to interactive editing canvas" : "Preview inside isolated iframe viewport"}
        data-testid="preview-render-mode-toggle"
      >
        {previewRenderMode === "iframe" ? "Iframe On" : "Iframe"}
      </button>

      {editingCustom ? (
        <div
          className="wb-card"
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            marginTop: 6,
            zIndex: 55,
            display: "flex",
            alignItems: "center",
            gap: 6,
            boxShadow: "var(--wb-shadow-md)",
            background: "var(--wb-panel)",
          }}
        >
          <label style={{ fontSize: 11 }}>
            W
            <input
              type="number"
              min={280}
              max={2560}
              className="wb-input"
              style={{ width: 68, marginLeft: 4 }}
              value={dims.widthPx}
              onChange={(e) => setCustomDimensions({ widthPx: Number(e.target.value) || null })}
              data-testid="custom-width-input"
            />
          </label>
          <label style={{ fontSize: 11 }}>
            H
            <input
              type="number"
              min={360}
              max={2000}
              className="wb-input"
              style={{ width: 68, marginLeft: 4 }}
              value={dims.heightPx}
              onChange={(e) => setCustomDimensions({ heightPx: Number(e.target.value) || null })}
              data-testid="custom-height-input"
            />
          </label>
          <button
            type="button"
            className="wb-btn"
            style={{ height: 26, fontSize: 11 }}
            onClick={() => {
              setCustomDimensions({ widthPx: null, heightPx: null });
              setEditingCustom(false);
            }}
          >
            Reset
          </button>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", paddingLeft: 4 }}>
            {[1440, 1280, 1024, 768, 430, 390, 375, 320].map((presetW) => (
              <button
                key={presetW}
                type="button"
                className={`wb-btn ${dims.widthPx === presetW ? "wb-btn-active" : ""}`}
                style={{ height: 24, padding: "0 6px", fontSize: 10.5 }}
                onClick={() => setCustomDimensions({ widthPx: presetW })}
                data-testid={`quick-width-${presetW}`}
              >
                {presetW}px
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
