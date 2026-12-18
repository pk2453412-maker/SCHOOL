import { createStore } from "zustand/vanilla";
import { EDITOR_LIMITS, assertDraftComplexityWithinLimits } from "../../policies/editor-limits";
import { getWebsiteComponentDefinition } from "../../registry/component-registry";
import type { WebsiteSectionConfig } from "../../types";
import { createEmptyHistory, performRedo, performUndo, pushHistoryBeforeMutation } from "../history/history-engine";
import type {
  EditorEntitlementContext,
  EditorHistoryEntry,
  EditorPermissions,
  EditorUiPreferences,
  WebsiteEditorDocument,
  WebsiteEditorPageDocument,
  WebsiteEditorStoreState,
} from "./editor-types";

export const DEFAULT_EDITOR_PERMISSIONS: EditorPermissions = {
  canEditDesign: true,
  canEditContent: true,
  canManagePages: true,
  canManageNavigation: true,
  canManageTheme: true,
  canManageMedia: true,
  canApplyTemplate: true,
  canManageSavedSections: true,
  canPreview: true,
};

export const DEFAULT_EDITOR_ENTITLEMENTS: EditorEntitlementContext = {
  planCode: "ENTERPRISE",
  maxPages: 100,
  allowPremiumComponents: true,
  allowedTemplateKeys: null,
  storageUsedBytes: 0,
  storageLimitBytes: 10 * 1024 * 1024 * 1024,
};

let fallbackUuidCounter = 0;

export function generateSectionUuid(): string {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  fallbackUuidCounter += 1;
  const suffix = fallbackUuidCounter.toString(16).padStart(12, "0").slice(-12);
  return `00000000-0000-4000-8000-${suffix}`;
}

function cloneValue<T>(val: T): T {
  if (typeof globalThis.structuredClone === "function") {
    return globalThis.structuredClone(val);
  }
  return JSON.parse(JSON.stringify(val)) as T;
}

function normalizeSectionOrders(sections: WebsiteSectionConfig[]): WebsiteSectionConfig[] {
  return sections.map((section, idx) => ({
    ...section,
    order: idx,
  }));
}

function getActivePage(state: { document: WebsiteEditorDocument; activePageId: string }): WebsiteEditorPageDocument | undefined {
  return (
    state.document.pages.find((page) => page.id === state.activePageId) ??
    state.document.pages[0]
  );
}

function makeHistorySnapshot(
  state: Pick<WebsiteEditorStoreState, "document" | "activePageId">,
  label: string,
): EditorHistoryEntry {
  return {
    id: generateSectionUuid(),
    label,
    timestamp: Date.now(),
    document: cloneValue(state.document),
    activePageId: state.activePageId,
  };
}

function updateActivePageSections(
  doc: WebsiteEditorDocument,
  pageId: string,
  updater: (sections: WebsiteSectionConfig[]) => WebsiteSectionConfig[],
): WebsiteEditorDocument {
  return {
    ...doc,
    pages: doc.pages.map((page) => {
      if (page.id !== pageId) return page;
      const nextSections = normalizeSectionOrders(updater([...page.content.sections]));
      return {
        ...page,
        content: {
          version: 1,
          sections: nextSections,
        },
      };
    }),
  };
}

export function createWebsiteEditorStore(options: {
  initialDocument: WebsiteEditorDocument;
  initialPageId?: string;
  permissions?: Partial<EditorPermissions>;
  entitlements?: Partial<EditorEntitlementContext>;
  preferences?: Partial<EditorUiPreferences>;
  savedSections?: WebsiteEditorStoreState["savedSections"];
  checkpoints?: WebsiteEditorStoreState["checkpoints"];
  mediaLibrary?: WebsiteEditorStoreState["mediaLibrary"];
}) {
  const initialPageId =
    options.initialPageId &&
    options.initialDocument.pages.some((p) => p.id === options.initialPageId)
      ? options.initialPageId
      : (options.initialDocument.pages[0]?.id ?? "");

  const prefs = options.preferences ?? {};
  const mergedPermissions: EditorPermissions = {
    ...DEFAULT_EDITOR_PERMISSIONS,
    ...options.permissions,
  };
  const mergedEntitlements: EditorEntitlementContext = {
    ...DEFAULT_EDITOR_ENTITLEMENTS,
    ...options.entitlements,
  };

  return createStore<WebsiteEditorStoreState>((set, get) => ({
    document: cloneValue(options.initialDocument),
    activePageId: initialPageId,
    changeSequence: 0,
    isDirty: false,
    saveStatus: "SAVED",
    saveError: null,
    conflict: null,
    history: createEmptyHistory(),

    selectedSectionId: null,
    hoveredSectionId: null,
    editorMode: prefs.editorMode ?? "advanced",
    copiedSectionStyle: null,
    pendingInsertIndex: null,
    activeDevice: "desktop",
    previewOrientation: "portrait",
    customPreviewWidth: null,
    customPreviewHeight: null,
    previewRenderMode: "container",
    zoom: "fit",
    activeLeftTab: "components",
    activeInspectorTab: "content",
    leftCollapsed: prefs.leftCollapsed ?? false,
    rightCollapsed: prefs.rightCollapsed ?? false,
    leftPanelWidth: prefs.leftWidth ?? 272,
    rightPanelWidth: prefs.rightWidth ?? 308,
    editorTheme: prefs.theme ?? "light",
    componentSearchQuery: "",
    componentCategoryFilter: "all",
    recentComponentKeys: prefs.recentComponents ?? [],
    favoriteComponentKeys: prefs.favoriteComponents ?? [],
    recentColors: prefs.recentColors ?? ["#172554", "#FFFFFF", "#D4A72C", "#0F172A", "#166534"],
    inlineEditing: null,
    dragState: {
      isDragging: false,
      activeDragType: null,
      activeComponentKey: null,
      activeSectionId: null,
      overIndex: null,
    },
    isFullscreenPreview: false,
    isShortcutsOpen: false,
    lastActionNotice: null,

    savedSections: options.savedSections ?? [],
    checkpoints: options.checkpoints ?? [],
    mediaLibrary: options.mediaLibrary ?? [],

    permissions: mergedPermissions,
    entitlements: mergedEntitlements,

    insertComponent: (componentKey, insertIndex, insertOpts) => {
      const state = get();
      if (!state.permissions.canEditContent && !state.permissions.canEditDesign) {
        return { ok: false, error: "You do not have permission to insert sections." };
      }
      const definition = getWebsiteComponentDefinition(componentKey);
      if (!definition) {
        return { ok: false, error: `Unknown component key "${componentKey}".` };
      }
      if (definition.isPremium && !state.entitlements.allowPremiumComponents) {
        return {
          ok: false,
          error: `"${definition.displayName}" requires an upgraded subscription plan.`,
        };
      }
      const activePage = getActivePage(state);
      if (!activePage) {
        return { ok: false, error: "No active page selected." };
      }
      if (activePage.content.sections.length >= EDITOR_LIMITS.MAX_SECTIONS_PER_PAGE) {
        return {
          ok: false,
          error: `Maximum of ${EDITOR_LIMITS.MAX_SECTIONS_PER_PAGE} sections per page reached.`,
        };
      }

      const sectionId = generateSectionUuid();
      const clonedDefault = cloneValue(definition.defaultConfig) as Record<string, unknown>;
      const baseProps = {
        ...clonedDefault,
        ...(insertOpts?.customProps ?? {}),
      };
      const parsed = definition.configSchema.safeParse(baseProps);
      if (!parsed.success) {
        return { ok: false, error: "Component default configuration failed validation." };
      }

      const newSection: WebsiteSectionConfig = {
        id: sectionId,
        component: definition.key,
        componentId: definition.key,
        version: definition.version,
        enabled: true,
        order: activePage.content.sections.length,
        props: parsed.data as Record<string, unknown>,
        config: parsed.data as Record<string, unknown>,
        style: insertOpts?.customStyle ?? {
          spacing: "comfortable",
          background: "transparent",
          alignment: "left",
        },
      };

      const candidateDoc = updateActivePageSections(state.document, activePage.id, (sections) => {
        const idx =
          typeof insertIndex === "number" && insertIndex >= 0 && insertIndex <= sections.length
            ? insertIndex
            : sections.length;
        const copy = [...sections];
        copy.splice(idx, 0, newSection);
        return copy;
      });

      const updatedPage = candidateDoc.pages.find((p) => p.id === activePage.id);
      const complexity = assertDraftComplexityWithinLimits(updatedPage?.content.sections ?? []);
      if (!complexity.valid) {
        return { ok: false, error: complexity.reason };
      }

      const snapshotBefore = makeHistorySnapshot(
        state,
        insertOpts?.label ?? `Insert ${definition.displayName}`,
      );
      set({
        document: candidateDoc,
        selectedSectionId: sectionId,
        recentComponentKeys: [
          componentKey,
          ...state.recentComponentKeys.filter((k) => k !== componentKey),
        ].slice(0, 8),
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
        saveError: null,
        lastActionNotice: `Inserted ${definition.displayName}`,
      });
      return { ok: true, sectionId };
    },

    insertSavedSection: (saved, insertIndex) => {
      const state = get();
      const definition = getWebsiteComponentDefinition(saved.componentKey);
      if (!definition) {
        return { ok: false, error: `Saved section uses unknown component "${saved.componentKey}".` };
      }
      if (definition.isPremium && !state.entitlements.allowPremiumComponents) {
        return { ok: false, error: "Upgrade required for this premium saved section." };
      }
      const rawProps = (saved.sectionConfig.props ?? saved.sectionConfig.config ?? {}) as Record<
        string,
        unknown
      >;
      return state.insertComponent(saved.componentKey, insertIndex, {
        customProps: rawProps,
        customStyle: saved.sectionConfig.style,
        label: `Insert saved "${saved.name}"`,
      });
    },

    reorderSections: (fromIndex, toIndex) => {
      const state = get();
      const activePage = getActivePage(state);
      if (!activePage) return false;
      const sections = [...activePage.content.sections].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0),
      );
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= sections.length ||
        toIndex >= sections.length ||
        fromIndex === toIndex
      ) {
        return false;
      }
      if (sections[fromIndex]?.style?.locked) {
        set({ lastActionNotice: "Unlock section before moving it." });
        return false;
      }
      const snapshotBefore = makeHistorySnapshot(state, "Reorder sections");
      const nextDoc = updateActivePageSections(state.document, activePage.id, (list) => {
        const sorted = [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        const [moved] = sorted.splice(fromIndex, 1);
        if (!moved) return sorted;
        sorted.splice(toIndex, 0, moved);
        return sorted;
      });
      set({
        document: nextDoc,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
        saveError: null,
      });
      return true;
    },

    moveSectionByOffset: (sectionId, delta) => {
      const state = get();
      const activePage = getActivePage(state);
      if (!activePage) return false;
      const sorted = [...activePage.content.sections].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0),
      );
      const fromIndex = sorted.findIndex((s) => s.id === sectionId);
      if (fromIndex === -1) return false;
      return state.reorderSections(fromIndex, fromIndex + delta);
    },

    duplicateSection: (sectionId) => {
      const state = get();
      const activePage = getActivePage(state);
      if (!activePage) return { ok: false, error: "No active page." };
      const sorted = [...activePage.content.sections].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0),
      );
      const sourceIndex = sorted.findIndex((s) => s.id === sectionId);
      if (sourceIndex === -1) return { ok: false, error: "Section not found." };
      const source = sorted[sourceIndex]!;
      const compKey = source.component ?? source.componentId ?? "";
      const def = getWebsiteComponentDefinition(compKey);
      if (def?.isPremium && !state.entitlements.allowPremiumComponents) {
        return { ok: false, error: "Plan entitlement required to duplicate premium component." };
      }
      if (sorted.length >= EDITOR_LIMITS.MAX_SECTIONS_PER_PAGE) {
        return {
          ok: false,
          error: `Maximum of ${EDITOR_LIMITS.MAX_SECTIONS_PER_PAGE} sections per page reached.`,
        };
      }

      const cloneId = generateSectionUuid();
      const cloned: WebsiteSectionConfig = {
        ...JSON.parse(JSON.stringify(source)),
        id: cloneId,
        style: source.style
          ? {
              ...source.style,
              locked: false,
              layerName: source.style.layerName ? `${source.style.layerName} (Copy)` : undefined,
            }
          : undefined,
      };
      const nextDoc = updateActivePageSections(state.document, activePage.id, (list) => {
        const ordered = [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        ordered.splice(sourceIndex + 1, 0, cloned);
        return ordered;
      });
      const snapshotBefore = makeHistorySnapshot(state, "Duplicate section");
      set({
        document: nextDoc,
        selectedSectionId: cloneId,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
        saveError: null,
        lastActionNotice: "Duplicated section",
      });
      return { ok: true, sectionId: cloneId };
    },

    removeSection: (sectionId) => {
      const state = get();
      const activePage = getActivePage(state);
      if (!activePage) return false;
      const target = activePage.content.sections.find((s) => s.id === sectionId);
      if (!target) return false;
      if (target.style?.locked) {
        set({ lastActionNotice: "Unlock section before removing it." });
        return false;
      }
      const snapshotBefore = makeHistorySnapshot(state, "Remove section");
      const nextDoc = updateActivePageSections(state.document, activePage.id, (list) =>
        list.filter((item) => item.id !== sectionId),
      );
      set({
        document: nextDoc,
        selectedSectionId: state.selectedSectionId === sectionId ? null : state.selectedSectionId,
        inlineEditing:
          state.inlineEditing?.sectionId === sectionId ? null : state.inlineEditing,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
        saveError: null,
        lastActionNotice: "Section removed",
      });
      return true;
    },

    toggleSectionVisibility: (sectionId) => {
      const state = get();
      const activePage = getActivePage(state);
      if (!activePage) return;
      const snapshotBefore = makeHistorySnapshot(state, "Toggle section visibility");
      const nextDoc = updateActivePageSections(state.document, activePage.id, (list) =>
        list.map((s) =>
          s.id === sectionId ? { ...s, enabled: s.enabled === false ? true : false } : s,
        ),
      );
      set({
        document: nextDoc,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
      });
    },

    toggleSectionLock: (sectionId) => {
      const state = get();
      const activePage = getActivePage(state);
      if (!activePage) return;
      const snapshotBefore = makeHistorySnapshot(state, "Toggle section lock");
      const nextDoc = updateActivePageSections(state.document, activePage.id, (list) =>
        list.map((s) =>
          s.id === sectionId
            ? { ...s, style: { ...(s.style ?? {}), locked: !s.style?.locked } }
            : s,
        ),
      );
      set({
        document: nextDoc,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
      });
    },

    renameSectionLayer: (sectionId, layerName) => {
      get().updateSectionStyle(
        sectionId,
        { layerName: layerName.trim().slice(0, 100) || undefined },
        { label: "Rename layer" },
      );
    },

    updateSectionProps: (sectionId, patch, updateOpts) => {
      const state = get();
      const activePage = getActivePage(state);
      if (!activePage) return;
      const target = activePage.content.sections.find((s) => s.id === sectionId);
      if (!target || target.style?.locked) return;

      const snapshotBefore = makeHistorySnapshot(state, updateOpts?.label ?? "Update content");
      const nextDoc = updateActivePageSections(state.document, activePage.id, (list) =>
        list.map((section) => {
          if (section.id !== sectionId) return section;
          const merged = {
            ...((section.props ?? section.config ?? {}) as Record<string, unknown>),
            ...patch,
          };
          return {
            ...section,
            props: merged,
            config: merged,
          };
        }),
      );
      set({
        document: nextDoc,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore, {
          groupKey: updateOpts?.groupKey,
        }),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
        saveError: null,
      });
    },

    updateSectionStyle: (sectionId, patch, updateOpts) => {
      const state = get();
      if (!state.permissions.canEditDesign) {
        set({ lastActionNotice: "Design editing permission required for styling changes." });
        return;
      }
      const activePage = getActivePage(state);
      if (!activePage) return;
      const target = activePage.content.sections.find((s) => s.id === sectionId);
      if (!target) return;

      const snapshotBefore = makeHistorySnapshot(state, updateOpts?.label ?? "Update style");
      const nextDoc = updateActivePageSections(state.document, activePage.id, (list) =>
        list.map((section) => {
          if (section.id !== sectionId) return section;
          const baseStyle = section.style ?? {};
          const bp = updateOpts?.breakpoint;
          if (bp) {
            const existingOverrides = baseStyle.responsiveOverrides ?? {};
            const currentBp = existingOverrides[bp] ?? {};
            const nextBp = {
              ...currentBp,
              ...(patch.spacing !== undefined ? { spacing: patch.spacing } : {}),
              ...(patch.paddingPreset !== undefined ? { paddingPreset: patch.paddingPreset } : {}),
              ...(patch.alignment !== undefined ? { alignment: patch.alignment } : {}),
              ...(patch.columns !== undefined ? { columns: patch.columns } : {}),
              ...(patch.fontSizePreset !== undefined ? { fontSizePreset: patch.fontSizePreset } : {}),
              ...(patch.imagePlacement !== undefined ? { imagePlacement: patch.imagePlacement } : {}),
              ...(patch.hideOnMobile !== undefined && bp === "mobile"
                ? { hidden: patch.hideOnMobile }
                : {}),
              ...(patch.hideOnTablet !== undefined && bp === "tablet"
                ? { hidden: patch.hideOnTablet }
                : {}),
              ...(patch.hideOnDesktop !== undefined && bp === "desktop"
                ? { hidden: patch.hideOnDesktop }
                : {}),
            };
            return {
              ...section,
              style: {
                ...baseStyle,
                responsiveOverrides: {
                  ...existingOverrides,
                  [bp]: nextBp,
                },
              },
            };
          }
          return {
            ...section,
            style: {
              ...baseStyle,
              ...patch,
            },
          };
        }),
      );
      set({
        document: nextDoc,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore, {
          groupKey: updateOpts?.groupKey,
        }),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
        saveError: null,
      });
    },

    resetSectionConfig: (sectionId) => {
      const state = get();
      const activePage = getActivePage(state);
      if (!activePage) return;
      const target = activePage.content.sections.find((s) => s.id === sectionId);
      if (!target) return;
      const compKey = target.component ?? target.componentId ?? "";
      const def = getWebsiteComponentDefinition(compKey);
      if (!def) return;

      const snapshotBefore = makeHistorySnapshot(state, `Reset ${def.displayName}`);
      const nextDoc = updateActivePageSections(state.document, activePage.id, (list) =>
        list.map((s) =>
          s.id === sectionId
            ? {
                ...s,
                props: JSON.parse(JSON.stringify(def.defaultConfig)) as Record<string, unknown>,
                config: JSON.parse(JSON.stringify(def.defaultConfig)) as Record<string, unknown>,
                style: { spacing: "comfortable", background: "transparent", alignment: "left" },
              }
            : s,
        ),
      );
      set({
        document: nextDoc,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
        lastActionNotice: `Reset ${def.displayName} to defaults`,
      });
    },

    updateTheme: (patch, updateOpts) => {
      const state = get();
      if (!state.permissions.canManageTheme && !state.permissions.canEditDesign) {
        set({ lastActionNotice: "Theme editing permission required." });
        return;
      }
      const snapshotBefore = makeHistorySnapshot(state, updateOpts?.label ?? "Update theme");
      set({
        document: {
          ...state.document,
          theme: {
            ...state.document.theme,
            ...patch,
            colors: patch.colors
              ? { ...state.document.theme.colors, ...patch.colors }
              : state.document.theme.colors,
            typography: patch.typography
              ? { ...state.document.theme.typography, ...patch.typography }
              : state.document.theme.typography,
            layout: patch.layout
              ? { ...state.document.theme.layout, ...patch.layout }
              : state.document.theme.layout,
            appearance: patch.appearance
              ? { ...state.document.theme.appearance, ...patch.appearance }
              : state.document.theme.appearance,
          },
        },
        history: pushHistoryBeforeMutation(state.history, snapshotBefore, {
          groupKey: updateOpts?.groupKey,
        }),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
      });
    },

    resetThemeTo: (nextTheme) => {
      const state = get();
      const snapshotBefore = makeHistorySnapshot(state, "Reset theme");
      set({
        document: {
          ...state.document,
          theme: nextTheme,
        },
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
      });
    },

    updateHeader: (patch) => {
      const state = get();
      if (!state.permissions.canEditDesign) return;
      const snapshotBefore = makeHistorySnapshot(state, "Update header");
      set({
        document: {
          ...state.document,
          header: {
            variant: patch.variant ?? state.document.header.variant,
            config: patch.config
              ? { ...state.document.header.config, ...patch.config }
              : state.document.header.config,
          },
        },
        history: pushHistoryBeforeMutation(state.history, snapshotBefore, {
          groupKey: "header-edit",
        }),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
      });
    },

    updateFooter: (patch) => {
      const state = get();
      if (!state.permissions.canEditDesign) return;
      const snapshotBefore = makeHistorySnapshot(state, "Update footer");
      set({
        document: {
          ...state.document,
          footer: {
            variant: patch.variant ?? state.document.footer.variant,
            config: patch.config
              ? { ...state.document.footer.config, ...patch.config }
              : state.document.footer.config,
          },
        },
        history: pushHistoryBeforeMutation(state.history, snapshotBefore, {
          groupKey: "footer-edit",
        }),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
      });
    },

    updateNavigation: (items) => {
      const state = get();
      if (!state.permissions.canManageNavigation) return;
      const snapshotBefore = makeHistorySnapshot(state, "Update navigation");
      set({
        document: {
          ...state.document,
          navigation: items,
        },
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
      });
    },

    updatePageMetadata: (pageId, patch) => {
      const state = get();
      if (!state.permissions.canManagePages) return;
      const snapshotBefore = makeHistorySnapshot(state, "Update page settings");
      set({
        document: {
          ...state.document,
          pages: state.document.pages.map((p) => (p.id === pageId ? { ...p, ...patch } : p)),
        },
        history: pushHistoryBeforeMutation(state.history, snapshotBefore, {
          groupKey: `page-meta-${pageId}`,
        }),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
      });
    },

    addDraftPage: (page) => {
      const state = get();
      const snapshotBefore = makeHistorySnapshot(state, `Create page "${page.title}"`);
      set({
        document: {
          ...state.document,
          pages: [...state.document.pages, page],
        },
        activePageId: page.id,
        selectedSectionId: null,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
      });
    },

    duplicateDraftPageInState: (page) => {
      const state = get();
      const snapshotBefore = makeHistorySnapshot(state, `Duplicate page "${page.title}"`);
      set({
        document: {
          ...state.document,
          pages: [...state.document.pages, page],
        },
        activePageId: page.id,
        selectedSectionId: null,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
      });
    },

    archiveDraftPageInState: (pageId) => {
      const state = get();
      const remaining = state.document.pages.filter((p) => p.id !== pageId);
      const snapshotBefore = makeHistorySnapshot(state, "Archive page");
      set({
        document: {
          ...state.document,
          pages: remaining,
        },
        activePageId:
          state.activePageId === pageId ? (remaining[0]?.id ?? "") : state.activePageId,
        selectedSectionId: null,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
      });
    },

    applyTemplateToDraft: (next) => {
      const state = get();
      const snapshotBefore = makeHistorySnapshot(state, `Apply template ${next.templateKey}`);
      const nextPages = next.pages ?? state.document.pages;
      set({
        document: {
          ...state.document,
          templateKey: next.templateKey,
          templateVersion: next.templateVersion ?? 1,
          theme: next.theme,
          header: next.header,
          footer: next.footer,
          navigation: next.navigation,
          pages: nextPages,
        },
        activePageId: nextPages.some((p) => p.id === state.activePageId)
          ? state.activePageId
          : (nextPages[0]?.id ?? ""),
        selectedSectionId: null,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: false,
        saveStatus: "SAVED",
        lastActionNotice: `Applied ${next.templateKey} template to draft`,
      });
    },

    undo: () => {
      const state = get();
      const current = makeHistorySnapshot(state, "Current");
      const { history, restored } = performUndo(state.history, current);
      if (!restored) return false;
      set({
        document: cloneValue(restored.document),
        activePageId: restored.activePageId,
        history,
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
        inlineEditing: null,
        lastActionNotice: `Undid: ${restored.label}`,
      });
      return true;
    },

    redo: () => {
      const state = get();
      const current = makeHistorySnapshot(state, "Current");
      const { history, restored } = performRedo(state.history, current);
      if (!restored) return false;
      set({
        document: cloneValue(restored.document),
        activePageId: restored.activePageId,
        history,
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
        inlineEditing: null,
        lastActionNotice: "Redid edit",
      });
      return true;
    },

    setActivePage: (pageId) => {
      const state = get();
      if (!state.document.pages.some((p) => p.id === pageId)) return;
      set({
        activePageId: pageId,
        selectedSectionId: null,
        hoveredSectionId: null,
        inlineEditing: null,
      });
    },

    markSaving: () => {
      set({ saveStatus: "SAVING", saveError: null });
    },

    markSaved: ({ draftVersion, pageDraftVersion, savedAt }) => {
      const state = get();
      set({
        document: {
          ...state.document,
          draftVersion,
          lastSavedAt: savedAt,
          pages: state.document.pages.map((p) =>
            p.id === state.activePageId ? { ...p, draftVersion: pageDraftVersion } : p,
          ),
        },
        isDirty: false,
        saveStatus: "SAVED",
        saveError: null,
        conflict: null,
      });
    },

    markSaveError: (message, isOffline = false) => {
      set({
        saveStatus: isOffline ? "OFFLINE" : "ERROR",
        saveError: message,
      });
    },

    markSaveConflict: (conflict) => {
      set({
        saveStatus: "CONFLICT",
        saveError: conflict.message,
        conflict,
      });
    },

    resolveConflictReloadServer: (serverDocument) => {
      const state = get();
      const nextPageId = serverDocument.pages.some((p) => p.id === state.activePageId)
        ? state.activePageId
        : (serverDocument.pages[0]?.id ?? "");
      set({
        document: cloneValue(serverDocument),
        activePageId: nextPageId,
        selectedSectionId: null,
        isDirty: false,
        saveStatus: "SAVED",
        saveError: null,
        conflict: null,
        history: createEmptyHistory(),
        lastActionNotice: "Reloaded latest server draft",
      });
    },

    resolveConflictUpdateVersions: (serverDraftVersion, serverPageDraftVersion) => {
      const state = get();
      set({
        document: {
          ...state.document,
          draftVersion: serverDraftVersion,
          pages: state.document.pages.map((p) =>
            p.id === state.activePageId ? { ...p, draftVersion: serverPageDraftVersion } : p,
          ),
        },
        conflict: null,
        saveError: null,
        isDirty: true,
        saveStatus: "UNSAVED",
        changeSequence: state.changeSequence + 1,
      });
    },

    replaceDocumentFromServer: (doc) => {
      set({
        document: cloneValue(doc),
        isDirty: false,
        saveStatus: "SAVED",
        saveError: null,
        conflict: null,
      });
    },

    setSavedSections: (items) => set({ savedSections: items }),
    setCheckpoints: (items) => set({ checkpoints: items }),
    setMediaLibrary: (items) => set({ mediaLibrary: items }),
    upsertMediaAsset: (asset) => {
      const state = get();
      set({
        mediaLibrary: [asset, ...state.mediaLibrary.filter((m) => m.assetId !== asset.assetId)],
        document: {
          ...state.document,
          media: {
            ...state.document.media,
            [asset.assetId]: asset,
          },
        },
      });
    },

    selectSection: (sectionId) => set({ selectedSectionId: sectionId }),
    setHoveredSection: (sectionId) => set({ hoveredSectionId: sectionId }),
    setEditorMode: (editorMode) => set({ editorMode }),
    setPendingInsertIndex: (pendingInsertIndex) => set({ pendingInsertIndex }),
    copySectionStyle: (sectionId) => {
      const state = get();
      const activePage = getActivePage(state);
      const target = activePage?.content.sections.find((s) => s.id === sectionId);
      if (!target) return;
      const clonedStyle = cloneValue(target.style ?? {});
      delete clonedStyle.layerName;
      delete clonedStyle.anchorId;
      delete clonedStyle.locked;
      set({
        copiedSectionStyle: clonedStyle,
        lastActionNotice: "Copied section style settings",
      });
    },
    pasteSectionStyle: (sectionId) => {
      const state = get();
      if (!state.permissions.canEditDesign || !state.copiedSectionStyle) {
        return false;
      }
      const activePage = getActivePage(state);
      if (!activePage) return false;
      const target = activePage.content.sections.find((s) => s.id === sectionId);
      if (!target || target.style?.locked) return false;
      const snapshotBefore = makeHistorySnapshot(state, "Paste section style");
      const nextDoc = updateActivePageSections(state.document, activePage.id, (list) =>
        list.map((s) =>
          s.id === sectionId
            ? {
                ...s,
                style: {
                  ...cloneValue(state.copiedSectionStyle!),
                  layerName: s.style?.layerName,
                  anchorId: s.style?.anchorId,
                  locked: s.style?.locked,
                },
              }
            : s,
        ),
      );
      set({
        document: nextDoc,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
        saveError: null,
        lastActionNotice: "Applied copied section style",
      });
      return true;
    },
    updateSectionDataSource: (sectionId, dataSource) => {
      const state = get();
      if (!state.permissions.canEditContent && !state.permissions.canEditDesign) {
        return;
      }
      const activePage = getActivePage(state);
      if (!activePage) return;
      const target = activePage.content.sections.find((s) => s.id === sectionId);
      if (!target || target.style?.locked) return;
      const snapshotBefore = makeHistorySnapshot(state, "Update CMS connection");
      const nextDoc = updateActivePageSections(state.document, activePage.id, (list) =>
        list.map((s) =>
          s.id === sectionId
            ? {
                ...s,
                dataSource: dataSource ? cloneValue(dataSource) : undefined,
              }
            : s,
        ),
      );
      set({
        document: nextDoc,
        history: pushHistoryBeforeMutation(state.history, snapshotBefore),
        changeSequence: state.changeSequence + 1,
        isDirty: true,
        saveStatus: "UNSAVED",
        saveError: null,
        lastActionNotice: dataSource
          ? `Connected to ${dataSource.collection} CMS collection`
          : "Disconnected CMS collection (using static content)",
      });
    },
    setActiveDevice: (device) =>
      set({
        activeDevice: device,
        customPreviewWidth: null,
        customPreviewHeight: null,
        previewOrientation: device === "tablet-landscape" ? "landscape" : "portrait",
      }),
    setPreviewOrientation: (orientation) => set({ previewOrientation: orientation }),
    setCustomPreviewDimensions: ({ widthPx, heightPx }) =>
      set((s) => ({
        customPreviewWidth: widthPx === undefined ? s.customPreviewWidth : widthPx,
        customPreviewHeight: heightPx === undefined ? s.customPreviewHeight : heightPx,
      })),
    setPreviewRenderMode: (mode) => set({ previewRenderMode: mode }),
    setZoom: (zoom) => set({ zoom }),
    setActiveLeftTab: (tab) => set({ activeLeftTab: tab, leftCollapsed: false }),
    setActiveInspectorTab: (tab) => set({ activeInspectorTab: tab, rightCollapsed: false }),
    toggleLeftPanel: () => set((s) => ({ leftCollapsed: !s.leftCollapsed })),
    toggleRightPanel: () => set((s) => ({ rightCollapsed: !s.rightCollapsed })),
    setPanelWidths: (leftWidth, rightWidth) =>
      set({
        leftPanelWidth: Math.min(420, Math.max(240, leftWidth)),
        rightPanelWidth: Math.min(460, Math.max(280, rightWidth)),
      }),
    setEditorTheme: (theme) => set({ editorTheme: theme }),
    setComponentSearchQuery: (query) => set({ componentSearchQuery: query }),
    setComponentCategoryFilter: (category) => set({ componentCategoryFilter: category }),
    toggleFavoriteComponent: (componentKey) =>
      set((s) => ({
        favoriteComponentKeys: s.favoriteComponentKeys.includes(componentKey)
          ? s.favoriteComponentKeys.filter((k) => k !== componentKey)
          : [...s.favoriteComponentKeys, componentKey],
      })),
    addRecentColor: (hex) => {
      if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
      const upper = hex.toUpperCase();
      set((s) => ({
        recentColors: [upper, ...s.recentColors.filter((c) => c !== upper)].slice(0, 12),
      }));
    },
    setInlineEditing: (target) => set({ inlineEditing: target }),
    setDragState: (patch) => set((s) => ({ dragState: { ...s.dragState, ...patch } })),
    setFullscreenPreview: (open) => set({ isFullscreenPreview: open }),
    setShortcutsOpen: (open) => set({ isShortcutsOpen: open }),
    setLastActionNotice: (message) => set({ lastActionNotice: message }),
  }));
}

export type WebsiteEditorStoreApi = ReturnType<typeof createWebsiteEditorStore>;
