"use client";

import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { WebsiteRenderer } from "../../engine/WebsiteRenderer";
import { getWebsiteComponentDefinition } from "../../registry/component-registry";
import type { ReleaseSnapshot } from "../../schemas/page.schema";
import type { WebsiteSectionConfig } from "../../types";
import { useWebsiteEditorStore } from "../store/editor-context";
import {
  DEVICE_VIEWPORT_WIDTHS,
  buildPreviewSnapshotFromDocument,
  getBreakpointForDevice,
} from "../store/editor-types";
import { InlineTextEditor } from "./InlineTextEditor";
import { SectionActionToolbar } from "./SectionActionToolbar";
import { SectionDropZone } from "./SectionDropZone";

function SortableSectionCanvasFrame({
  section,
  index,
  totalCount,
  selected,
  hovered,
  activeBreakpoint,
  onSelect,
  onHover,
  onOpenInlineEdit,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onToggleVisibility,
  onToggleLock,
  onReset,
  onOpenSavedTab,
  onRemove,
  children,
}: {
  section: WebsiteSectionConfig;
  index: number;
  totalCount: number;
  selected: boolean;
  hovered: boolean;
  activeBreakpoint: "desktop" | "tablet" | "mobile";
  onSelect: () => void;
  onHover: (state: boolean) => void;
  onOpenInlineEdit: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onToggleVisibility: () => void;
  onToggleLock: () => void;
  onReset: () => void;
  onOpenSavedTab: () => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const locked = Boolean(section.style?.locked);
  const compKey = section.component ?? section.componentId ?? "unknown";
  const def = getWebsiteComponentDefinition(compKey);
  const label = section.style?.layerName || def?.displayName || compKey;

  const hiddenOnBreakpoint =
    section.enabled === false ||
    (activeBreakpoint === "mobile" &&
      Boolean(section.style?.hideOnMobile || section.style?.responsiveOverrides?.mobile?.hidden)) ||
    (activeBreakpoint === "tablet" &&
      Boolean(section.style?.hideOnTablet || section.style?.responsiveOverrides?.tablet?.hidden)) ||
    (activeBreakpoint === "desktop" &&
      Boolean(section.style?.hideOnDesktop || section.style?.responsiveOverrides?.desktop?.hidden));

  const propsRecord = (section.props ?? section.config ?? {}) as Record<string, unknown>;
  const canEditInline =
    typeof propsRecord.heading === "string" ||
    typeof propsRecord.description === "string" ||
    typeof propsRecord.body === "string";

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
    disabled: locked,
    data: { kind: "reorder-section", sectionId: section.id, index },
  });

  const dragTransform = transform
    ? { transform: CSS.Transform.toString(transform), transition }
    : undefined;

  return (
    <div>
      <div
        ref={setNodeRef}
        style={{ ...dragTransform, opacity: isDragging ? 0.45 : undefined }}
        className="wb-section-overlay"
        data-selected={selected ? "true" : "false"}
        data-hovered={hovered && !selected ? "true" : "false"}
        data-hidden={hiddenOnBreakpoint ? "true" : "false"}
        data-testid={`canvas-section-${section.id}`}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onSelect();
          if (canEditInline && !locked) {
            onOpenInlineEdit();
          }
        }}
        onMouseEnter={() => onHover(true)}
        onMouseLeave={() => onHover(false)}
      >
        {selected || hovered ? (
          <SectionActionToolbar
            sectionLabel={label}
            index={index}
            totalCount={totalCount}
            locked={locked}
            hidden={hiddenOnBreakpoint}
            canEditInline={canEditInline}
            dragAttributes={attributes}
            dragListeners={listeners}
            onEditInline={onOpenInlineEdit}
            onMoveUp={onMoveUp}
            onMoveDown={onMoveDown}
            onDuplicate={onDuplicate}
            onToggleVisibility={onToggleVisibility}
            onToggleLock={onToggleLock}
            onReset={onReset}
            onSaveAsReusable={onOpenSavedTab}
            onRemove={onRemove}
          />
        ) : null}

        {children}

        <InlineTextEditor section={section} />
      </div>

      <SectionDropZone slotIndex={index + 1} />
    </div>
  );
}

export function EditorCanvas() {
  const document = useWebsiteEditorStore((s) => s.document);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const activeDevice = useWebsiteEditorStore((s) => s.activeDevice);
  const zoom = useWebsiteEditorStore((s) => s.zoom);
  const selectedSectionId = useWebsiteEditorStore((s) => s.selectedSectionId);
  const hoveredSectionId = useWebsiteEditorStore((s) => s.hoveredSectionId);
  const selectSection = useWebsiteEditorStore((s) => s.selectSection);
  const setHoveredSection = useWebsiteEditorStore((s) => s.setHoveredSection);
  const setInlineEditing = useWebsiteEditorStore((s) => s.setInlineEditing);
  const moveSectionByOffset = useWebsiteEditorStore((s) => s.moveSectionByOffset);
  const duplicateSection = useWebsiteEditorStore((s) => s.duplicateSection);
  const toggleSectionVisibility = useWebsiteEditorStore((s) => s.toggleSectionVisibility);
  const toggleSectionLock = useWebsiteEditorStore((s) => s.toggleSectionLock);
  const resetSectionConfig = useWebsiteEditorStore((s) => s.resetSectionConfig);
  const removeSection = useWebsiteEditorStore((s) => s.removeSection);
  const setActiveLeftTab = useWebsiteEditorStore((s) => s.setActiveLeftTab);
  const insertComponent = useWebsiteEditorStore((s) => s.insertComponent);

  const activePage =
    document.pages.find((p) => p.id === activePageId) ?? document.pages[0];

  if (!activePage) {
    return (
      <div className="wb-canvas-stage" style={{ justifyContent: "center" }}>
        <div className="wb-card">No pages found in this school website draft.</div>
      </div>
    );
  }

  const orderedSections = [...activePage.content.sections].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  );
  const viewportWidth = DEVICE_VIEWPORT_WIDTHS[activeDevice];
  const breakpoint = getBreakpointForDevice(activeDevice);
  const numericScale = zoom === "fit" ? 1 : zoom;

  const snapshot = buildPreviewSnapshotFromDocument(document) as unknown as ReleaseSnapshot;

  return (
    <main
      className="wb-canvas-stage"
      aria-label="Visual Website Canvas"
      onClick={() => selectSection(null)}
      data-testid="editor-canvas-stage"
    >
      <div
        className="wb-canvas-viewport-frame"
        style={{
          width: zoom === "fit" ? "100%" : `${viewportWidth}px`,
          maxWidth: zoom === "fit" ? `${viewportWidth}px` : undefined,
          transform: numericScale !== 1 ? `scale(${numericScale})` : undefined,
        }}
        data-testid="canvas-viewport-frame"
        data-device={activeDevice}
        data-viewport-width={viewportWidth}
        onClickCapture={(e) => {
          // Block unintended link navigation & form submits inside design canvas
          const target = e.target as HTMLElement | null;
          if (target?.closest("a")) {
            e.preventDefault();
          }
        }}
        onSubmitCapture={(e) => {
          e.preventDefault();
        }}
      >
        <SortableContext
          items={orderedSections.map((s) => s.id)}
          strategy={verticalListSortingStrategy}
        >
          <SectionDropZone slotIndex={0} label="Drop at top of page" />
          <WebsiteRenderer
            snapshot={snapshot}
            schoolName={document.schoolName}
            pageSlug={activePage.slug}
            mode="preview"
            activeBreakpoint={breakpoint}
            includeDisabledSections={true}
            emptyState={
              <div
                style={{
                  padding: "4rem 1.5rem",
                  textAlign: "center",
                  border: "2px dashed #cbd5e1",
                  margin: "1.5rem",
                  borderRadius: 12,
                  background: "#f8fafc",
                }}
              >
                <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>
                  {activePage.title} has no sections yet
                </h2>
                <p style={{ margin: "0 0 16px", color: "#64748b", fontSize: 14 }}>
                  Drag a component from the left sidebar or insert a starter hero section.
                </p>
                <div style={{ display: "inline-flex", gap: 8 }}>
                  <button
                    type="button"
                    className="wb-btn wb-btn-primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      insertComponent("hero.split-image", 0);
                    }}
                  >
                    <Plus size={13} aria-hidden="true" />
                    <span>Add Starter Hero</span>
                  </button>
                  <button
                    type="button"
                    className="wb-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveLeftTab("components");
                    }}
                  >
                    Browse Component Library
                  </button>
                </div>
              </div>
            }
            renderSectionWrapper={(section, idx, renderedNode) => (
              <SortableSectionCanvasFrame
                key={section.id}
                section={section}
                index={idx}
                totalCount={orderedSections.length}
                selected={selectedSectionId === section.id}
                hovered={hoveredSectionId === section.id}
                activeBreakpoint={breakpoint}
                onSelect={() => selectSection(section.id)}
                onHover={(hovered) => setHoveredSection(hovered ? section.id : null)}
                onOpenInlineEdit={() =>
                  setInlineEditing({ sectionId: section.id, field: "heading" })
                }
                onMoveUp={() => moveSectionByOffset(section.id, -1)}
                onMoveDown={() => moveSectionByOffset(section.id, 1)}
                onDuplicate={() => duplicateSection(section.id)}
                onToggleVisibility={() => toggleSectionVisibility(section.id)}
                onToggleLock={() => toggleSectionLock(section.id)}
                onReset={() => resetSectionConfig(section.id)}
                onOpenSavedTab={() => {
                  selectSection(section.id);
                  setActiveLeftTab("saved");
                }}
                onRemove={() => removeSection(section.id)}
              >
                {renderedNode}
              </SortableSectionCanvasFrame>
            )}
          />
        </SortableContext>
      </div>
    </main>
  );
}
