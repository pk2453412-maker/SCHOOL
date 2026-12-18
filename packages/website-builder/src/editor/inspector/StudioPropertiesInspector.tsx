"use client";

import { useState } from "react";
import { ClipboardCopy, ClipboardPaste, Lock, Palette, SlidersHorizontal, Sparkles } from "lucide-react";
import { getWebsiteComponentDefinition } from "../../registry/component-registry";
import type { EditorFieldDefinition } from "../../types";
import { generateSafeSchoolDraftCopy } from "../ai/school-content-assistant";
import { ColorPicker } from "./ColorPicker";
import { CmsBindingPanel, isCmsCapableComponent } from "./CmsBindingPanel";
import { PropertiesInspector } from "./PropertiesInspector";
import { SchemaFieldRenderer } from "./SchemaFieldRenderer";
import { useWebsiteEditorStore } from "../store/editor-context";

function readNestedValue(obj: Record<string, unknown>, path: string): unknown {
  if (!path.includes(".")) return obj[path];
  return path.split(".").reduce<unknown>((acc, seg) => {
    if (acc && typeof acc === "object") {
      return (acc as Record<string, unknown>)[seg];
    }
    return undefined;
  }, obj);
}

const EASY_LAYOUT_FIELDS: readonly EditorFieldDefinition[] = [
  {
    name: "style.background",
    label: "Background Surface",
    type: "layout-preset",
    defaultValue: "transparent",
    group: "Appearance",
    options: [
      { label: "Page Background", value: "transparent" },
      { label: "Soft Surface Band", value: "surface" },
      { label: "Primary Brand Color", value: "primary" },
      { label: "Accent Highlight", value: "accent" },
    ],
  },
  {
    name: "style.spacing",
    label: "Section Spacing",
    type: "spacing-preset",
    defaultValue: "comfortable",
    group: "Appearance",
    options: [
      { label: "Compact", value: "compact" },
      { label: "Standard", value: "standard" },
      { label: "Comfortable", value: "comfortable" },
      { label: "Large", value: "large" },
    ],
  },
  {
    name: "style.alignment",
    label: "Text Alignment",
    type: "alignment",
    defaultValue: "left",
    group: "Appearance",
    options: [
      { label: "Left", value: "left" },
      { label: "Center", value: "center" },
      { label: "Right", value: "right" },
    ],
  },
];

export function StudioPropertiesInspector({
  onOpenMediaPicker,
}: {
  onOpenMediaPicker: (onPicked: (assetId: string) => void) => void;
}) {
  const editorMode = useWebsiteEditorStore((s) => s.editorMode);
  const setEditorMode = useWebsiteEditorStore((s) => s.setEditorMode);
  const pages = useWebsiteEditorStore((s) => s.document.pages);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const selectedSectionId = useWebsiteEditorStore((s) => s.selectedSectionId);
  const doc = useWebsiteEditorStore((s) => s.document);
  const school = {
    schoolName: doc.schoolName,
    tagline: doc.header.config.announcement || undefined,
    logoAssetId: doc.header.config.logoAssetId ?? null,
    email: doc.footer.config.email,
    phone: doc.footer.config.phone,
    address: doc.footer.config.address,
    officeHours: doc.footer.config.officeHours,
    portalLoginHref: doc.header.config.loginHref,
  };
  const permissions = useWebsiteEditorStore((s) => s.permissions);
  const copiedSectionStyle = useWebsiteEditorStore((s) => s.copiedSectionStyle);
  const copySectionStyle = useWebsiteEditorStore((s) => s.copySectionStyle);
  const pasteSectionStyle = useWebsiteEditorStore((s) => s.pasteSectionStyle);
  const updateSectionProps = useWebsiteEditorStore((s) => s.updateSectionProps);
  const updateSectionStyle = useWebsiteEditorStore((s) => s.updateSectionStyle);
  const setLastActionNotice = useWebsiteEditorStore((s) => s.setLastActionNotice);

  const [easyTab, setEasyTab] = useState<"content" | "look">("content");
  const [assistantNote, setAssistantNote] = useState<string | null>(null);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const section = activePage?.content.sections.find((s) => s.id === selectedSectionId) ?? null;
  const componentKey = section ? section.component ?? section.componentId ?? "" : "";
  const definition = componentKey ? getWebsiteComponentDefinition(componentKey) : undefined;
  const sectionProps = (section?.props ?? section?.config ?? {}) as Record<string, unknown>;
  const sectionStyle = (section?.style ?? {}) as Record<string, unknown>;
  const isLocked = Boolean(section?.style?.locked);

  const handleApplyDraftSuggestion = () => {
    if (!section || isLocked || !permissions.canEditContent) return;
    const suggestion = generateSafeSchoolDraftCopy({
      componentKey,
      school,
      currentProps: sectionProps,
    });
    if (Object.keys(suggestion.patch).length > 0) {
      updateSectionProps(section.id, suggestion.patch, {
        groupKey: `assistant-${section.id}`,
        label: "Apply School Draft Assistant",
      });
      setAssistantNote(suggestion.note);
      setLastActionNotice("Applied editable school copy draft");
    }
  };

  // Advanced mode: preserve existing full 5-tab inspector plus CMS binding & draft helper
  if (editorMode === "advanced") {
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
        <div style={{ flex: 1, minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
          <PropertiesInspector onOpenMediaPicker={onOpenMediaPicker} />
        </div>
        {section && !isLocked ? (
          <div
            style={{
              padding: "8px 12px",
              borderTop: "1px solid var(--wb-border)",
              background: "var(--wb-surface-2, var(--wb-panel))",
              display: "grid",
              gap: 8,
              maxHeight: 260,
              overflowY: "auto",
            }}
          >
            {isCmsCapableComponent(componentKey) ? (
              <CmsBindingPanel section={section} />
            ) : null}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {permissions.canEditContent ? (
                <button
                  type="button"
                  className="wb-btn"
                  style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                  onClick={handleApplyDraftSuggestion}
                  data-testid="school-copy-assistant-btn"
                  title="Draft honest school copy from verified school profile (never invents claims)"
                >
                  <Sparkles size={11} aria-hidden="true" />
                  <span>School Copy Draft</span>
                </button>
              ) : null}
              {permissions.canEditDesign ? (
                <>
                  <button
                    type="button"
                    className="wb-btn"
                    style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                    onClick={() => copySectionStyle(section.id)}
                  >
                    <ClipboardCopy size={11} aria-hidden="true" />
                    <span>Copy Style</span>
                  </button>
                  {copiedSectionStyle ? (
                    <button
                      type="button"
                      className="wb-btn wb-btn-active"
                      style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                      onClick={() => pasteSectionStyle(section.id)}
                    >
                      <ClipboardPaste size={11} aria-hidden="true" />
                      <span>Paste Style</span>
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
            {assistantNote ? (
              <p style={{ margin: 0, fontSize: 11, color: "var(--wb-accent)" }}>{assistantNote}</p>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  // Easy Mode: guided non-technical editor focusing on text, images, colors & predefined layout
  if (!section || !definition) {
    return (
      <div style={{ padding: 16, display: "grid", gap: 10 }} data-testid="easy-mode-inspector">
        <div style={{ fontSize: 13, fontWeight: 700 }}>Easy Mode — Click Any Section to Edit</div>
        <p style={{ margin: 0, fontSize: 12, color: "var(--wb-muted)" }}>
          Select a section on your page canvas to update headlines, photos, buttons, colors, or connect live school notices, events, and faculty.
        </p>
        <button
          type="button"
          className="wb-btn"
          style={{ justifySelf: "start" }}
          onClick={() => setEditorMode("advanced")}
        >
          <SlidersHorizontal size={12} aria-hidden="true" />
          <span>Switch to Advanced Designer Mode</span>
        </button>
      </div>
    );
  }

  const contentFields = definition.editorFields.filter(
    (f) => !f.name.startsWith("style."),
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }} data-testid="easy-mode-inspector">
      <div
        style={{
          padding: "10px 12px",
          borderBottom: "1px solid var(--wb-border)",
          display: "grid",
          gap: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis" }}>
              {section.style?.layerName || definition.displayName}
            </div>
            <div style={{ fontSize: 11, color: "var(--wb-muted)" }}>
              Easy Mode · Guided editing
            </div>
          </div>
          {isLocked ? (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 11,
                color: "var(--wb-warn)",
                fontWeight: 600,
              }}
            >
              <Lock size={11} aria-hidden="true" />
              Locked
            </span>
          ) : null}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          <button
            type="button"
            className={`wb-btn ${easyTab === "content" ? "wb-btn-active" : ""}`}
            style={{ justifyContent: "center", fontSize: 12 }}
            onClick={() => setEasyTab("content")}
          >
            Content & Photos
          </button>
          <button
            type="button"
            className={`wb-btn ${easyTab === "look" ? "wb-btn-active" : ""}`}
            style={{ justifyContent: "center", fontSize: 12 }}
            onClick={() => setEasyTab("look")}
          >
            <Palette size={12} aria-hidden="true" />
            <span>Colors & Layout</span>
          </button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "grid", gap: 12, alignContent: "start" }}>
        {easyTab === "content" ? (
          <>
            {isCmsCapableComponent(componentKey) ? <CmsBindingPanel section={section} /> : null}

            {permissions.canEditContent && !isLocked ? (
              <div className="wb-card" style={{ display: "grid", gap: 6, padding: 10 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 600 }}>Quick School Copy Helper</span>
                  <button
                    type="button"
                    className="wb-btn"
                    style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                    onClick={handleApplyDraftSuggestion}
                    data-testid="school-copy-assistant-btn"
                  >
                    <Sparkles size={11} aria-hidden="true" />
                    <span>Fill Suggested Draft</span>
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: 10.5, color: "var(--wb-muted)" }}>
                  {assistantNote ??
                    "Pre-fills clean draft headlines using your official school name and profile without inventing facts."}
                </p>
              </div>
            ) : null}

            {contentFields.map((field) => {
              const val = readNestedValue(sectionProps, field.name) ?? field.defaultValue;
              const effectiveField =
                isLocked || !permissions.canEditContent ? { ...field, readOnly: true } : field;
              return (
                <SchemaFieldRenderer
                  key={field.name}
                  field={effectiveField}
                  value={val}
                  allValues={sectionProps}
                  onChange={(nextVal) =>
                    updateSectionProps(
                      section.id,
                      { [field.name]: nextVal },
                      {
                        groupKey: `${section.id}-${field.name}`,
                        label: `Update ${field.label}`,
                      },
                    )
                  }
                  onReset={() =>
                    updateSectionProps(
                      section.id,
                      {
                        [field.name]:
                          (definition.defaultConfig as Record<string, unknown>)[field.name] ??
                          field.defaultValue,
                      },
                      { label: `Reset ${field.label}` },
                    )
                  }
                  onOpenMediaPicker={onOpenMediaPicker}
                />
              );
            })}
          </>
        ) : (
          <>
            {EASY_LAYOUT_FIELDS.map((field) => {
              const styleKey = field.name.replace("style.", "");
              const val = sectionStyle[styleKey] ?? field.defaultValue;
              const effectiveField =
                !permissions.canEditDesign ? { ...field, readOnly: true } : field;
              return (
                <SchemaFieldRenderer
                  key={field.name}
                  field={effectiveField}
                  value={val}
                  allValues={sectionStyle}
                  onChange={(nextVal) =>
                    updateSectionStyle(
                      section.id,
                      { [styleKey]: nextVal },
                      { label: `Update ${field.label}` },
                    )
                  }
                  onOpenMediaPicker={onOpenMediaPicker}
                />
              );
            })}

            <ColorPicker
              id={`easy-bg-${section.id}`}
              label="Custom Section Background Color"
              value={typeof sectionStyle.backgroundColor === "string" ? sectionStyle.backgroundColor : undefined}
              onChange={(hex) =>
                updateSectionStyle(section.id, { backgroundColor: hex }, { label: "Background color" })
              }
              onReset={() =>
                updateSectionStyle(section.id, { backgroundColor: undefined }, { label: "Reset background color" })
              }
            />

            <ColorPicker
              id={`easy-text-${section.id}`}
              label="Section Text Color"
              value={typeof sectionStyle.textColor === "string" ? sectionStyle.textColor : undefined}
              contrastAgainst={
                typeof sectionStyle.backgroundColor === "string"
                  ? sectionStyle.backgroundColor
                  : undefined
              }
              onChange={(hex) =>
                updateSectionStyle(section.id, { textColor: hex }, { label: "Text color" })
              }
              onReset={() =>
                updateSectionStyle(section.id, { textColor: undefined }, { label: "Reset text color" })
              }
            />

            {permissions.canEditDesign ? (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="wb-btn"
                  onClick={() => copySectionStyle(section.id)}
                >
                  <ClipboardCopy size={12} aria-hidden="true" />
                  <span>Copy Section Style</span>
                </button>
                {copiedSectionStyle ? (
                  <button
                    type="button"
                    className="wb-btn wb-btn-active"
                    onClick={() => pasteSectionStyle(section.id)}
                  >
                    <ClipboardPaste size={12} aria-hidden="true" />
                    <span>Paste Style</span>
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="wb-card" style={{ padding: 10, display: "grid", gap: 6 }}>
              <div style={{ fontSize: 11.5, fontWeight: 600 }}>Need finer designer controls?</div>
              <p style={{ margin: 0, fontSize: 11, color: "var(--wb-muted)" }}>
                Switch to Advanced Mode for per-device hiding, inner padding, borders, shadows, and entrance animations.
              </p>
              <button
                type="button"
                className="wb-btn"
                style={{ justifySelf: "start", fontSize: 11.5 }}
                onClick={() => setEditorMode("advanced")}
              >
                <SlidersHorizontal size={12} aria-hidden="true" />
                <span>Switch to Advanced Mode</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
