"use client";

import { Lock, RotateCcw, SlidersHorizontal } from "lucide-react";
import { getWebsiteComponentDefinition } from "../../registry/component-registry";
import {
  WEBSITE_ADVANCED_INSPECTOR_FIELDS,
  WEBSITE_LAYOUT_INSPECTOR_FIELDS,
  WEBSITE_STYLE_INSPECTOR_FIELDS,
} from "../../registry/style-fields";
import type { EditorFieldDefinition, WebsiteSectionStyle } from "../../types";
import { useWebsiteEditorStore } from "../store/editor-context";
import type { EditorInspectorTab } from "../store/editor-types";
import { ResponsiveInspector } from "./ResponsiveInspector";
import { SchemaFieldRenderer } from "./SchemaFieldRenderer";

const TABS: ReadonlyArray<{ id: EditorInspectorTab; label: string }> = [
  { id: "content", label: "Content" },
  { id: "style", label: "Style" },
  { id: "layout", label: "Layout" },
  { id: "responsive", label: "Responsive" },
  { id: "advanced", label: "Advanced" },
];

export function PropertiesInspector({
  onOpenMediaPicker,
}: {
  onOpenMediaPicker: (onPicked: (assetId: string) => void) => void;
}) {
  const pages = useWebsiteEditorStore((s) => s.document.pages);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const selectedSectionId = useWebsiteEditorStore((s) => s.selectedSectionId);
  const activeTab = useWebsiteEditorStore((s) => s.activeInspectorTab);
  const setActiveTab = useWebsiteEditorStore((s) => s.setActiveInspectorTab);
  const permissions = useWebsiteEditorStore((s) => s.permissions);
  const updateSectionProps = useWebsiteEditorStore((s) => s.updateSectionProps);
  const updateSectionStyle = useWebsiteEditorStore((s) => s.updateSectionStyle);
  const resetSectionConfig = useWebsiteEditorStore((s) => s.resetSectionConfig);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const section = activePage?.content.sections.find((s) => s.id === selectedSectionId) ?? null;

  if (!section) {
    return (
      <div className="wb-panel-scroll" style={{ display: "grid", placeItems: "center", textAlign: "center" }}>
        <div style={{ maxWidth: 240, display: "grid", gap: 8 }}>
          <SlidersHorizontal size={22} style={{ margin: "0 auto", color: "var(--wb-muted)" }} aria-hidden="true" />
          <div style={{ fontWeight: 600 }}>No section selected</div>
          <p className="wb-help" style={{ margin: 0 }}>
            Select any section on the canvas or in Layers to customize its content, typography, layout, and mobile behavior.
          </p>
        </div>
      </div>
    );
  }

  const componentKey = section.component ?? section.componentId ?? "";
  const definition = getWebsiteComponentDefinition(componentKey);
  if (!definition) {
    return (
      <div className="wb-panel-scroll">
        <div className="wb-card" style={{ borderColor: "var(--wb-danger)" }}>
          <div style={{ fontWeight: 600, color: "var(--wb-danger)" }}>Unsupported Component</div>
          <p className="wb-help">
            Component key &ldquo;{componentKey}&rdquo; is not in the approved component registry. Remove or replace this section cleanly.
          </p>
        </div>
      </div>
    );
  }

  const propsRecord = (section.props ?? section.config ?? {}) as Record<string, unknown>;
  const styleRecord = (section.style ?? {}) as Record<string, unknown>;
  const contentFields = definition.editorFields.filter((f) => !f.name.startsWith("style."));

  const renderFieldList = (
    fields: readonly EditorFieldDefinition[],
    source: "props" | "style",
  ) => {
    const grouped = new Map<string, EditorFieldDefinition[]>();
    for (const f of fields) {
      const grp = f.group ?? "General";
      grouped.set(grp, [...(grouped.get(grp) ?? []), f]);
    }

    return Array.from(grouped.entries()).map(([groupName, groupFields]) => (
      <div key={groupName} className="wb-card" style={{ display: "grid", gap: 10 }}>
        <div
          style={{
            fontSize: 11,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            color: "var(--wb-muted)",
            fontWeight: 700,
          }}
        >
          {groupName}
        </div>
        {groupFields.map((field) => {
          const cleanKey = source === "style" ? field.name.replace("style.", "") : field.name;
          const currentVal = source === "style" ? styleRecord[cleanKey] : propsRecord[cleanKey];
          return (
            <SchemaFieldRenderer
              key={field.name}
              field={field}
              value={currentVal}
              allValues={source === "style" ? styleRecord : propsRecord}
              onChange={(nextVal) => {
                if (source === "style") {
                  updateSectionStyle(
                    section.id,
                    { [cleanKey]: nextVal } as Partial<WebsiteSectionStyle>,
                    { groupKey: `style-${cleanKey}-${section.id}` },
                  );
                } else {
                  updateSectionProps(
                    section.id,
                    { [cleanKey]: nextVal },
                    { groupKey: `prop-${cleanKey}-${section.id}`, label: `Update ${field.label}` },
                  );
                }
              }}
              onReset={
                field.defaultValue !== undefined
                  ? () => {
                      if (source === "style") {
                        updateSectionStyle(section.id, {
                          [cleanKey]: undefined,
                        } as Partial<WebsiteSectionStyle>);
                      } else {
                        updateSectionProps(section.id, { [cleanKey]: field.defaultValue });
                      }
                    }
                  : undefined
              }
              onOpenMediaPicker={onOpenMediaPicker}
            />
          );
        })}
      </div>
    ));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
      <div
        style={{
          padding: "10px 12px",
          borderBottom: "1px solid var(--wb-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 11, color: "var(--wb-muted)" }}>{definition.category}</div>
          <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis" }}>
            {section.style?.layerName || definition.displayName}
          </div>
        </div>
        <button
          type="button"
          className="wb-btn"
          style={{ height: 26, padding: "0 8px", fontSize: 11 }}
          onClick={() => resetSectionConfig(section.id)}
          title="Reset all section fields to defaults"
        >
          <RotateCcw size={11} aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {section.style?.locked ? (
        <div
          style={{
            padding: "8px 12px",
            background: "var(--wb-panel-alt)",
            borderBottom: "1px solid var(--wb-border)",
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 11.5,
            color: "var(--wb-warn)",
          }}
        >
          <Lock size={12} aria-hidden="true" />
          <span>Section locked — unlock in Layers or Advanced to edit content.</span>
        </div>
      ) : null}

      <div className="wb-nav-rail" role="tablist" aria-label="Section properties">
        {TABS.map((tab) => {
          const disabled =
            (tab.id === "style" || tab.id === "layout" || tab.id === "responsive") &&
            !permissions.canEditDesign;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              disabled={disabled}
              aria-selected={activeTab === tab.id}
              className={`wb-tab-pill ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
              data-testid={`inspector-tab-${tab.id}`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="wb-panel-scroll" style={{ display: "grid", gap: 10, alignContent: "start" }}>
        {activeTab === "content" ? renderFieldList(contentFields, "props") : null}
        {activeTab === "style" ? renderFieldList(WEBSITE_STYLE_INSPECTOR_FIELDS, "style") : null}
        {activeTab === "layout" ? renderFieldList(WEBSITE_LAYOUT_INSPECTOR_FIELDS, "style") : null}
        {activeTab === "responsive" ? (
          <ResponsiveInspector section={section} onOpenMediaPicker={onOpenMediaPicker} />
        ) : null}
        {activeTab === "advanced" ? renderFieldList(WEBSITE_ADVANCED_INSPECTOR_FIELDS, "style") : null}
      </div>
    </div>
  );
}
