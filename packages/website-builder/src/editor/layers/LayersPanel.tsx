"use client";

import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { LayoutPanelTop, PanelBottom } from "lucide-react";
import { useWebsiteEditorStore } from "../store/editor-context";
import { LayerTreeItem } from "./LayerTreeItem";

export function LayersPanel() {
  const pages = useWebsiteEditorStore((s) => s.document.pages);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const headerVariant = useWebsiteEditorStore((s) => s.document.header.variant);
  const footerVariant = useWebsiteEditorStore((s) => s.document.footer.variant);
  const selectedSectionId = useWebsiteEditorStore((s) => s.selectedSectionId);
  const selectSection = useWebsiteEditorStore((s) => s.selectSection);
  const setActiveLeftTab = useWebsiteEditorStore((s) => s.setActiveLeftTab);
  const moveSectionByOffset = useWebsiteEditorStore((s) => s.moveSectionByOffset);
  const toggleSectionVisibility = useWebsiteEditorStore((s) => s.toggleSectionVisibility);
  const toggleSectionLock = useWebsiteEditorStore((s) => s.toggleSectionLock);
  const renameSectionLayer = useWebsiteEditorStore((s) => s.renameSectionLayer);
  const duplicateSection = useWebsiteEditorStore((s) => s.duplicateSection);
  const removeSection = useWebsiteEditorStore((s) => s.removeSection);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const sections = [...(activePage?.content.sections ?? [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  );

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--wb-muted)", textTransform: "uppercase" }}>
        Page Layer Hierarchy
      </div>

      <button
        type="button"
        className="wb-card"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          cursor: "pointer",
          textAlign: "left",
        }}
        onClick={() => setActiveLeftTab("theme")}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
          <LayoutPanelTop size={13} aria-hidden="true" />
          Global Header ({headerVariant})
        </span>
        <span style={{ fontSize: 10.5, color: "var(--wb-muted)" }}>Shared</span>
      </button>

      {sections.length === 0 ? (
        <div className="wb-card" style={{ color: "var(--wb-muted)", textAlign: "center" }}>
          This page has no sections yet. Drag or click any component to add one.
        </div>
      ) : (
        <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <div style={{ display: "grid", gap: 6 }}>
            {sections.map((section, idx) => (
              <LayerTreeItem
                key={section.id}
                section={section}
                index={idx}
                totalCount={sections.length}
                selected={selectedSectionId === section.id}
                onSelect={() => selectSection(section.id)}
                onMoveOffset={(delta) => moveSectionByOffset(section.id, delta)}
                onToggleVisibility={() => toggleSectionVisibility(section.id)}
                onToggleLock={() => toggleSectionLock(section.id)}
                onRename={(name) => renameSectionLayer(section.id, name)}
                onDuplicate={() => duplicateSection(section.id)}
                onRemove={() => removeSection(section.id)}
              />
            ))}
          </div>
        </SortableContext>
      )}

      <button
        type="button"
        className="wb-card"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          cursor: "pointer",
          textAlign: "left",
        }}
        onClick={() => setActiveLeftTab("theme")}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
          <PanelBottom size={13} aria-hidden="true" />
          Global Footer ({footerVariant})
        </span>
        <span style={{ fontSize: 10.5, color: "var(--wb-muted)" }}>Shared</span>
      </button>
    </div>
  );
}
