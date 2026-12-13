"use client";

import { Laptop, Monitor, Smartphone, Tablet } from "lucide-react";
import { useWebsiteEditorStore } from "../store/editor-context";
import { DEVICE_VIEWPORT_WIDTHS, type WebsiteDevicePreset } from "../store/editor-types";

const DEVICE_OPTIONS: ReadonlyArray<{
  id: WebsiteDevicePreset;
  label: string;
  width: number;
  icon: typeof Monitor;
}> = [
  { id: "desktop", label: "Desktop", width: DEVICE_VIEWPORT_WIDTHS.desktop, icon: Monitor },
  { id: "laptop", label: "Laptop", width: DEVICE_VIEWPORT_WIDTHS.laptop, icon: Laptop },
  { id: "tablet", label: "Tablet", width: DEVICE_VIEWPORT_WIDTHS.tablet, icon: Tablet },
  { id: "mobile", label: "Mobile", width: DEVICE_VIEWPORT_WIDTHS.mobile, icon: Smartphone },
  {
    id: "small-mobile",
    label: "Small Mobile",
    width: DEVICE_VIEWPORT_WIDTHS["small-mobile"],
    icon: Smartphone,
  },
];

export function DeviceSwitcher() {
  const activeDevice = useWebsiteEditorStore((s) => s.activeDevice);
  const setActiveDevice = useWebsiteEditorStore((s) => s.setActiveDevice);

  return (
    <div role="group" aria-label="Preview viewport size" className="wb-toolbar-group">
      {DEVICE_OPTIONS.map((item) => {
        const Icon = item.icon;
        const selected = activeDevice === item.id;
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
      <span style={{ fontSize: "11px", color: "var(--wb-muted)", marginLeft: 4 }}>
        {DEVICE_VIEWPORT_WIDTHS[activeDevice]}px
      </span>
    </div>
  );
}
