"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import {
  Bookmark,
  Compass,
  FileText,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Palette,
  Shapes,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getWebsiteComponentDefinition } from "../registry/component-registry";
import type { PageLayoutKey, WebsitePageType, WebsiteSectionConfig, WebsiteTemplateKey } from "../types";
import { DraftConflictDialog } from "./autosave/DraftConflictDialog";
import { useAutosave, type DraftSaveResult } from "./autosave/useAutosave";
import { CanvasSectionScrollSync } from "./canvas/CanvasSectionScrollSync";
import { EditorCanvas } from "./canvas/EditorCanvas";
import { FullscreenPreview } from "./canvas/FullscreenPreview";
import {
  computeTargetIndexAfterReorder,
  parseSlotDropIndex,
  validateComponentDrop,
  type DragItemPayload,
} from "./drag-drop/dnd-helpers";
import { StudioPropertiesInspector } from "./inspector/StudioPropertiesInspector";
import { LayersPanel } from "./layers/LayersPanel";
import { MediaPickerPanel } from "./media/MediaPicker";
import { SavedSectionManager } from "./media/SavedSectionManager";
import { useEditorShortcuts } from "./shortcuts/useEditorShortcuts";
import { GlobalStylesPanel } from "./sidebar/GlobalStylesPanel";
import { NavigationEditor } from "./sidebar/NavigationEditor";
import { PageManager } from "./sidebar/PageManager";
import { SectionLibraryBrowser } from "./sidebar/SectionLibraryBrowser";
import { TemplatePicker } from "./sidebar/TemplatePicker";
import { WebsiteEditorStoreContext, useWebsiteEditorStore, useWebsiteEditorStoreApi } from "./store/editor-context";
import { createWebsiteEditorStore } from "./store/editor-store";
import type {
  EditorCheckpointRecord,
  EditorEntitlementContext,
  EditorLeftTab,
  EditorMediaAssetRecord,
  EditorPermissions,
  EditorSavedSectionRecord,
  EditorUiPreferences,
  WebsiteEditorDocument,
  WebsiteEditorPageDocument,
} from "./store/editor-types";
import { BuilderQuickHeaderBar } from "./toolbar/BuilderQuickHeaderBar";
import { EditorToolbar } from "./toolbar/EditorToolbar";
import { KeyboardShortcutsDialog } from "./toolbar/KeyboardShortcutsDialog";

export interface WebsiteBuilderAdapterCallbacks {
  onSaveDraft: (doc: WebsiteEditorDocument, activePageId: string) => Promise<DraftSaveResult>;
  onReloadLatestDraft: () => Promise<WebsiteEditorDocument>;
  onCreatePage?: (payload: {
    title: string;
    slug: string;
    pageType: WebsitePageType;
    layout: PageLayoutKey;
  }) => Promise<WebsiteEditorPageDocument | null>;
  onDuplicatePage?: (pageId: string) => Promise<WebsiteEditorPageDocument | null>;
  onArchivePage?: (pageId: string) => Promise<boolean>;
  onApplyTemplate?: (payload: {
    templateKey: WebsiteTemplateKey;
    preserveCustomText: boolean;
  }) => Promise<void>;
  onCreateCheckpoint?: (reason: string) => Promise<void>;
  onValidateRelease?: () => Promise<void>;
  onSubmitForApproval?: () => Promise<void>;
  publishingHref?: string;
  versionsHref?: string;
  releaseStatusBadge?: string;
  onUploadMedia?: (
    file: File,
    category: string,
    altText: string,
  ) => Promise<EditorMediaAssetRecord | null>;
  onSaveSavedSection?: (payload: {
    name: string;
    description: string;
    category: string;
    scope: "PERSONAL" | "SCHOOL" | "PLATFORM";
    componentKey: string;
    sectionConfig: WebsiteSectionConfig;
  }) => Promise<EditorSavedSectionRecord | null>;
  onDeleteSavedSection?: (savedSectionId: string) => Promise<void>;
  onSavePreferences?: (prefs: Partial<EditorUiPreferences>) => Promise<void>;
}

const LEFT_TABS: ReadonlyArray<{ id: EditorLeftTab; label: string; icon: typeof Shapes }> = [
  { id: "components", label: "Sections", icon: Shapes },
  { id: "layers", label: "Layers", icon: Layers },
  { id: "pages", label: "Pages", icon: FileText },
  { id: "saved", label: "Components", icon: Bookmark },
  { id: "templates", label: "Templates", icon: LayoutTemplate },
  { id: "theme", label: "Global Styles", icon: Palette },
  { id: "navigation", label: "Header & Nav", icon: Compass },
  { id: "media", label: "Media", icon: ImageIcon },
];

export function WebsiteBuilderShell({
  initialDocument,
  initialPageId,
  permissions,
  entitlements,
  preferences,
  savedSections,
  checkpoints,
  mediaLibrary,
  allowPlatformSavedSections = false,
  backHref,
  callbacks,
}: {
  initialDocument: WebsiteEditorDocument;
  initialPageId?: string;
  permissions?: Partial<EditorPermissions>;
  entitlements?: Partial<EditorEntitlementContext>;
  preferences?: Partial<EditorUiPreferences>;
  savedSections?: EditorSavedSectionRecord[];
  checkpoints?: EditorCheckpointRecord[];
  mediaLibrary?: EditorMediaAssetRecord[];
  allowPlatformSavedSections?: boolean;
  backHref: string;
  callbacks: WebsiteBuilderAdapterCallbacks;
}) {
  const store = useMemo(
    () =>
      createWebsiteEditorStore({
        initialDocument,
        initialPageId,
        permissions,
        entitlements,
        preferences,
        savedSections,
        checkpoints,
        mediaLibrary,
      }),
    // Only create store cleanly per website mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initialDocument.websiteId],
  );

  return (
    <WebsiteEditorStoreContext.Provider value={store}>
      <WebsiteBuilderInner
        allowPlatformSavedSections={allowPlatformSavedSections}
        backHref={backHref}
        callbacks={callbacks}
      />
    </WebsiteEditorStoreContext.Provider>
  );
}

function WebsiteBuilderInner({
  allowPlatformSavedSections,
  backHref,
  callbacks,
}: {
  allowPlatformSavedSections: boolean;
  backHref: string;
  callbacks: WebsiteBuilderAdapterCallbacks;
}) {
  const store = useWebsiteEditorStoreApi();
  const editorTheme = useWebsiteEditorStore((s) => s.editorTheme);
  const leftCollapsed = useWebsiteEditorStore((s) => s.leftCollapsed);
  const rightCollapsed = useWebsiteEditorStore((s) => s.rightCollapsed);
  const leftPanelWidth = useWebsiteEditorStore((s) => s.leftPanelWidth);
  const rightPanelWidth = useWebsiteEditorStore((s) => s.rightPanelWidth);
  const activeLeftTab = useWebsiteEditorStore((s) => s.activeLeftTab);
  const setActiveLeftTab = useWebsiteEditorStore((s) => s.setActiveLeftTab);
  const toggleLeftPanel = useWebsiteEditorStore((s) => s.toggleLeftPanel);
  const toggleRightPanel = useWebsiteEditorStore((s) => s.toggleRightPanel);
  const setPanelWidths = useWebsiteEditorStore((s) => s.setPanelWidths);
  const dragState = useWebsiteEditorStore((s) => s.dragState);
  const setDragState = useWebsiteEditorStore((s) => s.setDragState);
  const insertComponent = useWebsiteEditorStore((s) => s.insertComponent);
  const reorderSections = useWebsiteEditorStore((s) => s.reorderSections);
  const entitlements = useWebsiteEditorStore((s) => s.entitlements);
  const pages = useWebsiteEditorStore((s) => s.document.pages);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const lastActionNotice = useWebsiteEditorStore((s) => s.lastActionNotice);
  const setLastActionNotice = useWebsiteEditorStore((s) => s.setLastActionNotice);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [mediaModalCallback, setMediaModalCallback] = useState<((id: string) => void) | null>(null);

  const { flushSave } = useAutosave({
    onSaveDraft: callbacks.onSaveDraft,
    enabled: true,
  });

  useEditorShortcuts({
    onSaveDraft: () => void flushSave(),
    onFocusComponentSearch: () => searchInputRef.current?.focus(),
    enabled: true,
  });

  // Save harmless UI preferences cleanly on theme/panel layout change
  const onSavePreferences = callbacks.onSavePreferences;
  useEffect(() => {
    const t = setTimeout(() => {
      void onSavePreferences?.({
        theme: editorTheme,
        leftCollapsed,
        rightCollapsed,
        leftWidth: leftPanelWidth,
        rightWidth: rightPanelWidth,
      });
    }, 800);
    return () => clearTimeout(t);
  }, [onSavePreferences, editorTheme, leftCollapsed, leftPanelWidth, rightCollapsed, rightPanelWidth]);

  // Auto-dismiss transient feedback toast after 3.5s
  useEffect(() => {
    if (!lastActionNotice) return;
    const t = setTimeout(() => setLastActionNotice(null), 3500);
    return () => clearTimeout(t);
  }, [lastActionNotice, setLastActionNotice]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const payload = event.active.data.current as DragItemPayload | undefined;
      if (!payload) return;
      if (payload.kind === "new-component") {
        setDragState({
          isDragging: true,
          activeDragType: "new-component",
          activeComponentKey: payload.componentKey,
          activeSectionId: null,
        });
      } else if (payload.kind === "reorder-section") {
        setDragState({
          isDragging: true,
          activeDragType: "reorder-section",
          activeSectionId: payload.sectionId,
          activeComponentKey: null,
        });
      }
    },
    [setDragState],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setDragState({
        isDragging: false,
        activeDragType: null,
        activeComponentKey: null,
        activeSectionId: null,
      });

      const { active, over } = event;
      if (!over) return;
      const payload = active.data.current as DragItemPayload | undefined;
      if (!payload) return;

      const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
      const currentSections = [...(activePage?.content.sections ?? [])].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0),
      );

      if (payload.kind === "new-component") {
        const dropCheck = validateComponentDrop({
          componentKey: payload.componentKey,
          currentSections,
          entitlements,
        });
        if (!dropCheck.valid) {
          setLastActionNotice(dropCheck.reason ?? "Drop rejected.");
          return;
        }
        const slotIdx = parseSlotDropIndex(over.id);
        const overSectionIdx = currentSections.findIndex((s) => s.id === over.id);
        const insertIdx =
          slotIdx !== null
            ? slotIdx
            : overSectionIdx !== -1
              ? overSectionIdx + 1
              : currentSections.length;
        insertComponent(payload.componentKey, insertIdx);
      } else if (payload.kind === "reorder-section") {
        const computed = computeTargetIndexAfterReorder({
          sections: currentSections,
          activeSectionId: payload.sectionId,
          overId: String(over.id),
        });
        if (computed) {
          reorderSections(computed.fromIndex, computed.toIndex);
        }
      }
    },
    [activePageId, entitlements, insertComponent, pages, reorderSections, setDragState, setLastActionNotice],
  );

  const startResize = (side: "left" | "right", startX: number) => {
    const initLeft = leftPanelWidth;
    const initRight = rightPanelWidth;
    const onMove = (e: PointerEvent) => {
      const delta = e.clientX - startX;
      if (side === "left") {
        setPanelWidths(initLeft + delta, initRight);
      } else {
        setPanelWidths(initLeft, initRight - delta);
      }
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const openMediaPicker = useCallback(
    (onPicked: (assetId: string) => void) => {
      setMediaModalCallback(() => (pickedId: string) => {
        onPicked(pickedId);
        setMediaModalCallback(null);
      });
    },
    [],
  );

  const dragPreviewLabel = dragState.activeComponentKey
    ? getWebsiteComponentDefinition(dragState.activeComponentKey)?.displayName ?? dragState.activeComponentKey
    : dragState.activeSectionId
      ? "Moving section"
      : null;

  return (
    <div className="wb-editor-shell" data-editor-theme={editorTheme} data-testid="website-builder-shell">
      <EditorToolbar
        backHref={backHref}
        onSaveDraft={() => void flushSave()}
        onCreateCheckpoint={
          callbacks.onCreateCheckpoint
            ? () => void callbacks.onCreateCheckpoint?.("Manual designer checkpoint")
            : undefined
        }
        onValidateRelease={
          callbacks.onValidateRelease ? () => void callbacks.onValidateRelease?.() : undefined
        }
        onSubmitForApproval={
          callbacks.onSubmitForApproval ? () => void callbacks.onSubmitForApproval?.() : undefined
        }
        publishingHref={callbacks.publishingHref}
        versionsHref={callbacks.versionsHref}
        releaseStatusBadge={callbacks.releaseStatusBadge}
      />

      <BuilderQuickHeaderBar
        onOpenMobileLeft={toggleLeftPanel}
        onOpenMobileRight={toggleRightPanel}
        leftCollapsed={leftCollapsed}
        rightCollapsed={rightCollapsed}
      />

      <CanvasSectionScrollSync />

      <div className="wb-mobile-bar" aria-label="Mobile panel switcher">
        <button type="button" className="wb-btn" onClick={toggleLeftPanel}>
          {leftCollapsed ? "Open Elements & Pages" : "Close Elements"}
        </button>
        <button type="button" className="wb-btn" onClick={toggleRightPanel}>
          {rightCollapsed ? "Open Inspector" : "Close Inspector"}
        </button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() =>
          setDragState({
            isDragging: false,
            activeDragType: null,
            activeComponentKey: null,
            activeSectionId: null,
          })
        }
      >
        <div className="wb-workspace">
          {!leftCollapsed ? (
            <aside
              className="wb-sidebar-left"
              style={{ width: leftPanelWidth }}
              aria-label="Builder sidebar"
            >
              <div className="wb-nav-rail" role="tablist" aria-label="Sidebar toolset">
                {LEFT_TABS.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeLeftTab === tab.id}
                      className={`wb-tab-pill ${activeLeftTab === tab.id ? "active" : ""}`}
                      onClick={() => setActiveLeftTab(tab.id)}
                      data-testid={`left-tab-${tab.id}`}
                    >
                      <Icon size={12} aria-hidden="true" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="wb-panel-scroll">
                {activeLeftTab === "components" ? (
                  <SectionLibraryBrowser searchInputRef={searchInputRef} />
                ) : null}
                {activeLeftTab === "layers" ? <LayersPanel /> : null}
                {activeLeftTab === "pages" ? (
                  <PageManager
                    onCreatePage={callbacks.onCreatePage}
                    onDuplicatePage={callbacks.onDuplicatePage}
                    onArchivePage={callbacks.onArchivePage}
                  />
                ) : null}
                {activeLeftTab === "templates" ? (
                  <TemplatePicker onApplyTemplate={callbacks.onApplyTemplate} />
                ) : null}
                {activeLeftTab === "theme" ? <GlobalStylesPanel /> : null}
                {activeLeftTab === "navigation" ? <NavigationEditor /> : null}
                {activeLeftTab === "media" ? (
                  <MediaPickerPanel onUploadFile={callbacks.onUploadMedia} />
                ) : null}
                {activeLeftTab === "saved" ? (
                  <SavedSectionManager
                    allowPlatformScope={allowPlatformSavedSections}
                    onSaveSection={callbacks.onSaveSavedSection}
                    onDeleteSavedSection={callbacks.onDeleteSavedSection}
                  />
                ) : null}
              </div>
            </aside>
          ) : null}

          {!leftCollapsed ? (
            <div
              role="separator"
              aria-orientation="vertical"
              className="wb-resizer"
              onPointerDown={(e) => startResize("left", e.clientX)}
            />
          ) : null}

          <EditorCanvas />

          {!rightCollapsed ? (
            <div
              role="separator"
              aria-orientation="vertical"
              className="wb-resizer"
              onPointerDown={(e) => startResize("right", e.clientX)}
            />
          ) : null}

          {!rightCollapsed ? (
            <aside
              className="wb-inspector-right"
              style={{ width: rightPanelWidth }}
              aria-label="Properties inspector"
            >
              <StudioPropertiesInspector onOpenMediaPicker={openMediaPicker} />
            </aside>
          ) : null}
        </div>

        <DragOverlay>
          {dragPreviewLabel ? (
            <div
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                background: "#1e293b",
                color: "#f8fafc",
                fontSize: 12,
                fontWeight: 600,
                boxShadow: "0 8px 20px rgba(15, 23, 42, 0.25)",
              }}
            >
              {dragPreviewLabel}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {lastActionNotice ? (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            bottom: 14,
            left: "50%",
            transform: "translateX(-50%)",
            padding: "6px 14px",
            borderRadius: 99,
            background: "#0f172a",
            color: "#f8fafc",
            fontSize: 12,
            fontWeight: 500,
            zIndex: 70,
            boxShadow: "var(--wb-shadow-md)",
          }}
        >
          {lastActionNotice}
        </div>
      ) : null}

      {mediaModalCallback ? (
        <div className="wb-modal-backdrop" role="dialog" aria-modal="true" aria-label="Choose school media">
          <div className="wb-modal">
            <MediaPickerPanel
              onSelectAsset={(id) => mediaModalCallback(id)}
              onUploadFile={callbacks.onUploadMedia}
              onClose={() => setMediaModalCallback(null)}
            />
          </div>
        </div>
      ) : null}

      <DraftConflictDialog
        onReloadLatest={async () => {
          const fresh = await callbacks.onReloadLatestDraft();
          store.getState().resolveConflictReloadServer(fresh);
        }}
        onForceSaveWithLatestVersion={async (serverDraftVersion, serverPageDraftVersion) => {
          store.getState().resolveConflictUpdateVersions(serverDraftVersion, serverPageDraftVersion);
          await flushSave();
        }}
      />

      <KeyboardShortcutsDialog />
      <FullscreenPreview />
    </div>
  );
}
