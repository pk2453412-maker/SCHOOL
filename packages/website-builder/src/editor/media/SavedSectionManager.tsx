"use client";

import { BookmarkPlus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { getWebsiteComponentDefinition } from "../../registry/component-registry";
import type { WebsiteSectionConfig } from "../../types";
import { useWebsiteEditorStore } from "../store/editor-context";
import type { EditorSavedSectionRecord } from "../store/editor-types";

export function SavedSectionManager({
  allowPlatformScope = false,
  onSaveSection,
  onDeleteSavedSection,
}: {
  allowPlatformScope?: boolean;
  onSaveSection?: (payload: {
    name: string;
    description: string;
    category: string;
    scope: "PERSONAL" | "SCHOOL" | "PLATFORM";
    componentKey: string;
    sectionConfig: WebsiteSectionConfig;
  }) => Promise<EditorSavedSectionRecord | null>;
  onDeleteSavedSection?: (savedSectionId: string) => Promise<void>;
}) {
  const savedSections = useWebsiteEditorStore((s) => s.savedSections);
  const setSavedSections = useWebsiteEditorStore((s) => s.setSavedSections);
  const insertSavedSection = useWebsiteEditorStore((s) => s.insertSavedSection);
  const selectedSectionId = useWebsiteEditorStore((s) => s.selectedSectionId);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const pages = useWebsiteEditorStore((s) => s.document.pages);
  const permissions = useWebsiteEditorStore((s) => s.permissions);

  const [scopeFilter, setScopeFilter] = useState<"ALL" | "PERSONAL" | "SCHOOL" | "PLATFORM">("ALL");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [scope, setScope] = useState<"PERSONAL" | "SCHOOL" | "PLATFORM">("SCHOOL");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const selectedSection = activePage?.content.sections.find((s) => s.id === selectedSectionId) ?? null;

  const filtered = savedSections.filter((s) => scopeFilter === "ALL" || s.scope === scopeFilter);

  const handleSaveSelected = async () => {
    if (!selectedSection || !name.trim() || !onSaveSection) return;
    setSaving(true);
    setError(null);
    try {
      const compKey = selectedSection.component ?? selectedSection.componentId ?? "";
      const def = getWebsiteComponentDefinition(compKey);
      const created = await onSaveSection({
        name: name.trim(),
        description: description.trim(),
        category: def?.category ?? "content",
        scope: allowPlatformScope ? scope : scope === "PLATFORM" ? "SCHOOL" : scope,
        componentKey: compKey,
        sectionConfig: selectedSection,
      });
      if (created) {
        setSavedSections([created, ...savedSections]);
        setName("");
        setDescription("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save reusable section.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ fontWeight: 600 }}>Saved Reusable Sections</div>

      {permissions.canManageSavedSections && onSaveSection ? (
        <div className="wb-card" style={{ display: "grid", gap: 6 }}>
          <div style={{ fontSize: 12, fontWeight: 600 }}>Save Selected Section</div>
          {!selectedSection ? (
            <p className="wb-help" style={{ margin: 0 }}>
              Select any section on the canvas to save it as a reusable snippet.
            </p>
          ) : (
            <>
              <input
                type="text"
                className="wb-input"
                placeholder="Snippet name (e.g., Campus STEM Banner)"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <input
                type="text"
                className="wb-input"
                placeholder="Short description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <select
                aria-label="Saved section visibility scope"
                className="wb-select"
                value={scope}
                onChange={(e) =>
                  setScope(e.target.value as "PERSONAL" | "SCHOOL" | "PLATFORM")
                }
              >
                <option value="SCHOOL">School Library (This School)</option>
                <option value="PERSONAL">Personal Drafts</option>
                {allowPlatformScope ? (
                  <option value="PLATFORM">Platform Library (Neutral Content Only)</option>
                ) : null}
              </select>
              {scope === "PLATFORM" ? (
                <p className="wb-help" style={{ color: "var(--wb-warn)", margin: 0 }}>
                  Platform presets strip tenant-specific media references automatically.
                </p>
              ) : null}
              <button
                type="button"
                className="wb-btn wb-btn-primary"
                disabled={saving || !name.trim()}
                onClick={() => void handleSaveSelected()}
              >
                <BookmarkPlus size={13} aria-hidden="true" />
                <span>{saving ? "Saving…" : "Save Section Snapshot"}</span>
              </button>
              {error ? (
                <div role="alert" style={{ fontSize: 11, color: "var(--wb-danger)" }}>
                  {error}
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      <div className="wb-nav-rail" role="tablist" aria-label="Filter saved section scope">
        {(["ALL", "SCHOOL", "PERSONAL", "PLATFORM"] as const).map((sc) => (
          <button
            key={sc}
            type="button"
            role="tab"
            aria-selected={scopeFilter === sc}
            className={`wb-tab-pill ${scopeFilter === sc ? "active" : ""}`}
            onClick={() => setScopeFilter(sc)}
          >
            {sc}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="wb-card" style={{ color: "var(--wb-muted)", textAlign: "center" }}>
          No saved sections in this scope yet.
        </div>
      ) : (
        <div style={{ display: "grid", gap: 6 }}>
          {filtered.map((item) => (
            <div key={item.id} className="wb-card" style={{ display: "grid", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{item.name}</div>
                  <div style={{ fontSize: 10.5, color: "var(--wb-muted)" }}>
                    {item.scope} · {item.componentKey}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    type="button"
                    className="wb-btn wb-btn-primary"
                    style={{ height: 24, padding: "0 8px", fontSize: 11 }}
                    onClick={() => insertSavedSection(item)}
                  >
                    <Plus size={11} aria-hidden="true" />
                    <span>Insert</span>
                  </button>
                  {onDeleteSavedSection && item.scope !== "PLATFORM" ? (
                    <button
                      type="button"
                      className="wb-btn wb-btn-icon wb-btn-danger"
                      style={{ width: 24, height: 24 }}
                      onClick={() =>
                        void onDeleteSavedSection(item.id).then(() =>
                          setSavedSections(savedSections.filter((s) => s.id !== item.id)),
                        )
                      }
                      aria-label={`Archive ${item.name}`}
                    >
                      <Trash2 size={11} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </div>
              {item.description ? (
                <p style={{ margin: 0, fontSize: 11.5, color: "var(--wb-muted)" }}>
                  {item.description}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
