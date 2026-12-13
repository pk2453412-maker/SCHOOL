"use client";

import { useState } from "react";
import { WEBSITE_RESPONSIVE_INSPECTOR_FIELDS } from "../../registry/style-fields";
import type { WebsiteBreakpointMode, WebsiteSectionConfig } from "../../types";
import { useWebsiteEditorStore } from "../store/editor-context";
import { getBreakpointForDevice } from "../store/editor-types";
import { SchemaFieldRenderer } from "./SchemaFieldRenderer";

export function ResponsiveInspector({
  section,
  onOpenMediaPicker,
}: {
  section: WebsiteSectionConfig;
  onOpenMediaPicker: (onPicked: (assetId: string) => void) => void;
}) {
  const activeDevice = useWebsiteEditorStore((s) => s.activeDevice);
  const updateSectionStyle = useWebsiteEditorStore((s) => s.updateSectionStyle);
  const [targetBreakpoint, setTargetBreakpoint] = useState<WebsiteBreakpointMode>(
    getBreakpointForDevice(activeDevice),
  );

  const styleObj = section.style ?? {};
  const override = styleObj.responsiveOverrides?.[targetBreakpoint] ?? {};

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div className="wb-card" style={{ display: "grid", gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>Breakpoint Visibility</div>
        {WEBSITE_RESPONSIVE_INSPECTOR_FIELDS.map((field) => {
          const styleKey = field.name.replace("style.", "") as keyof NonNullable<WebsiteSectionConfig["style"]>;
          return (
            <SchemaFieldRenderer
              key={field.name}
              field={field}
              value={styleObj[styleKey]}
              allValues={styleObj as Record<string, unknown>}
              onChange={(val) =>
                updateSectionStyle(
                  section.id,
                  { [styleKey]: val },
                  { groupKey: `style-${styleKey}-${section.id}` },
                )
              }
              onOpenMediaPicker={onOpenMediaPicker}
            />
          );
        })}
      </div>

      <div className="wb-card" style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 12, fontWeight: 600 }}>Device Style Overrides</span>
          <span style={{ fontSize: 11, color: "var(--wb-muted)" }}>Independent per breakpoint</span>
        </div>

        <div className="wb-nav-rail" role="tablist" aria-label="Override target device">
          {(["desktop", "tablet", "mobile"] as const).map((bp) => (
            <button
              key={bp}
              type="button"
              role="tab"
              aria-selected={targetBreakpoint === bp}
              className={`wb-tab-pill ${targetBreakpoint === bp ? "active" : ""}`}
              onClick={() => setTargetBreakpoint(bp)}
              data-testid={`responsive-bp-${bp}`}
            >
              {bp.charAt(0).toUpperCase() + bp.slice(1)}
            </button>
          ))}
        </div>

        <div>
          <label className="wb-label" htmlFor={`bp-spacing-${targetBreakpoint}`}>
            {targetBreakpoint} Spacing Override
          </label>
          <select
            id={`bp-spacing-${targetBreakpoint}`}
            className="wb-select"
            value={override.spacing ?? ""}
            onChange={(e) =>
              updateSectionStyle(
                section.id,
                {
                  spacing: (e.target.value || undefined) as NonNullable<
                    WebsiteSectionConfig["style"]
                  >["spacing"],
                },
                { breakpoint: targetBreakpoint },
              )
            }
          >
            <option value="">Inherit base spacing</option>
            <option value="compact">Compact</option>
            <option value="standard">Standard</option>
            <option value="comfortable">Comfortable</option>
            <option value="large">Large</option>
          </select>
        </div>

        <div>
          <label className="wb-label" htmlFor={`bp-align-${targetBreakpoint}`}>
            {targetBreakpoint} Alignment Override
          </label>
          <select
            id={`bp-align-${targetBreakpoint}`}
            className="wb-select"
            value={override.alignment ?? ""}
            onChange={(e) =>
              updateSectionStyle(
                section.id,
                {
                  alignment: (e.target.value || undefined) as NonNullable<
                    WebsiteSectionConfig["style"]
                  >["alignment"],
                },
                { breakpoint: targetBreakpoint },
              )
            }
            data-testid={`override-alignment-${targetBreakpoint}`}
          >
            <option value="">Inherit base alignment</option>
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </div>

        <div>
          <label className="wb-label" htmlFor={`bp-padding-${targetBreakpoint}`}>
            {targetBreakpoint} Padding Override
          </label>
          <select
            id={`bp-padding-${targetBreakpoint}`}
            className="wb-select"
            value={override.paddingPreset ?? ""}
            onChange={(e) =>
              updateSectionStyle(
                section.id,
                {
                  paddingPreset: (e.target.value || undefined) as NonNullable<
                    WebsiteSectionConfig["style"]
                  >["paddingPreset"],
                },
                { breakpoint: targetBreakpoint },
              )
            }
          >
            <option value="">Inherit base padding</option>
            <option value="none">None</option>
            <option value="compact">Compact</option>
            <option value="standard">Standard</option>
            <option value="large">Large</option>
          </select>
        </div>
      </div>
    </div>
  );
}
