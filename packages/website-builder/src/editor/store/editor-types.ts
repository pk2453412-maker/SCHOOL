import type { ReleaseSnapshot } from "../../schemas/page.schema";
import type { WebsiteThemeInput } from "../../schemas/theme.schema";
import type {
  FooterVariant,
  HeaderVariant,
  PageLayoutKey,
  WebsiteBreakpointMode,
  WebsiteDevicePreset,
  WebsiteHeaderConfig,
  WebsiteFooterConfig,
  WebsiteMediaMap,
  WebsiteNavigationItem,
  WebsitePageKind,
  WebsitePageType,
  WebsiteResolvedMediaItem,
  WebsiteSchoolPublicInfo,
  WebsiteSectionConfig,
  WebsiteSectionStyle,
  WebsiteTemplateKey,
} from "../../types";

import type { WebsiteCmsDataSourceConfig } from "../../types";

export type EditorMode = "easy" | "advanced";

export type SaveStatus = "SAVED" | "UNSAVED" | "SAVING" | "OFFLINE" | "CONFLICT" | "ERROR";

export type EditorLeftTab =
  | "components"
  | "layers"
  | "pages"
  | "templates"
  | "theme"
  | "navigation"
  | "media"
  | "saved";

export type EditorInspectorTab = "content" | "style" | "layout" | "responsive" | "advanced";

export type EditorThemeAppearance = "light" | "dark";

export interface EditorEntitlementContext {
  planCode: string;
  maxPages: number;
  allowPremiumComponents: boolean;
  allowedTemplateKeys: readonly string[] | null;
  storageUsedBytes: number;
  storageLimitBytes: number | null;
}

export interface EditorPermissions {
  canEditDesign: boolean;
  canEditContent: boolean;
  canManagePages: boolean;
  canManageNavigation: boolean;
  canManageTheme: boolean;
  canManageMedia: boolean;
  canApplyTemplate: boolean;
  canManageSavedSections: boolean;
  canPreview: boolean;
}

export interface WebsiteEditorPageDocument {
  id: string;
  slug: string;
  title: string;
  kind: WebsitePageKind;
  pageType?: WebsitePageType;
  layout: PageLayoutKey;
  draftVersion: number;
  status: string;
  archivedAt?: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  seoImageAssetId?: string | null;
  content: {
    version: 1;
    sections: WebsiteSectionConfig[];
  };
}

export interface WebsiteEditorDocument {
  websiteId: string;
  schoolId: string;
  schoolName: string;
  websiteName: string;
  defaultLocale: string;
  draftVersion: number;
  templateKey: WebsiteTemplateKey;
  templateVersion: number;
  theme: WebsiteThemeInput;
  header: {
    variant: HeaderVariant;
    config: WebsiteHeaderConfig;
  };
  footer: {
    variant: FooterVariant;
    config: WebsiteFooterConfig;
  };
  navigation: WebsiteNavigationItem[];
  secondaryNavigation?: WebsiteNavigationItem[];
  footerNavigation?: WebsiteNavigationItem[];
  pages: WebsiteEditorPageDocument[];
  media: WebsiteMediaMap;
  schoolInfo: WebsiteSchoolPublicInfo;
  publishedReleaseId?: string | null;
  publishedAt?: string | null;
  lastSavedAt?: string | null;
}

export interface EditorSavedSectionRecord {
  id: string;
  scope: "PERSONAL" | "SCHOOL" | "PLATFORM";
  name: string;
  description?: string | null;
  category: string;
  componentKey: string;
  sectionConfig: WebsiteSectionConfig;
  createdAt: string;
}

export interface EditorCheckpointRecord {
  id: string;
  reason: string;
  draftVersion: number;
  createdByName?: string | null;
  createdAt: string;
}

export interface EditorMediaAssetRecord extends WebsiteResolvedMediaItem {
  filename: string;
  category: string;
  sizeBytes: number;
  isPublic: boolean;
  caption?: string;
}

export interface DraftConflictPayload {
  message: string;
  serverDraftVersion: number;
  serverPageDraftVersion: number;
  serverDocument?: WebsiteEditorDocument;
  detectedAt: string;
}

export interface EditorHistoryEntry {
  id: string;
  label: string;
  groupKey?: string;
  timestamp: number;
  document: WebsiteEditorDocument;
  activePageId: string;
}

export interface EditorHistoryState {
  past: EditorHistoryEntry[];
  future: EditorHistoryEntry[];
}

export interface EditorInlineEditingTarget {
  sectionId: string;
  field: string;
}

export interface EditorUiPreferences {
  theme: EditorThemeAppearance;
  editorMode?: EditorMode;
  leftWidth: number;
  rightWidth: number;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
  recentComponents: string[];
  favoriteComponents: string[];
  recentColors: string[];
}

export interface EditorDragState {
  isDragging: boolean;
  activeDragType: "new-component" | "reorder-section" | null;
  activeComponentKey?: string | null;
  activeSectionId?: string | null;
  overIndex?: number | null;
}

export type { WebsiteDevicePreset };

export const DEVICE_VIEWPORT_WIDTHS: Record<WebsiteDevicePreset, number> = {
  desktop: 1440,
  "large-desktop": 1920,
  laptop: 1280,
  "tablet-landscape": 1024,
  tablet: 768,
  "large-mobile": 430,
  mobile: 390,
  "small-mobile": 360,
  "xs-mobile": 320,
};

export const DEVICE_VIEWPORT_HEIGHTS: Record<WebsiteDevicePreset, number> = {
  desktop: 900,
  "large-desktop": 1080,
  laptop: 800,
  "tablet-landscape": 768,
  tablet: 1024,
  "large-mobile": 932,
  mobile: 844,
  "small-mobile": 780,
  "xs-mobile": 640,
};

export function buildPreviewSnapshotFromDocument(doc: WebsiteEditorDocument): ReleaseSnapshot {
  return {
    schemaVersion: 1 as const,
    website: {
      id: doc.websiteId,
      name: doc.websiteName,
      defaultLocale: doc.defaultLocale,
      templateKey: doc.templateKey,
      templateVersion: doc.templateVersion,
    },
    school: doc.schoolInfo,
    theme: doc.theme,
    header: doc.header,
    footer: doc.footer,
    navigation: doc.navigation,
    secondaryNavigation: doc.secondaryNavigation,
    footerNavigation: doc.footerNavigation,
    media: doc.media,
    pages: doc.pages.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      kind: p.kind,
      pageType: p.pageType,
      layout: p.layout,
      content: {
        version: 1 as const,
        sections: p.content.sections as unknown as ReleaseSnapshot["pages"][number]["content"]["sections"],
      },
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      seoImageAssetId: p.seoImageAssetId,
    })),
  };
}

export function getBreakpointForDevice(device: WebsiteDevicePreset): WebsiteBreakpointMode {
  if (device === "xs-mobile" || device === "small-mobile" || device === "mobile" || device === "large-mobile") {
    return "mobile";
  }
  if (device === "tablet") return "tablet";
  return "desktop";
}

export interface WebsiteEditorStoreState {
  // Authoritative document & synchronization state
  document: WebsiteEditorDocument;
  activePageId: string;
  changeSequence: number;
  isDirty: boolean;
  saveStatus: SaveStatus;
  saveError: string | null;
  conflict: DraftConflictPayload | null;

  // Bounded deterministic undo/redo history
  history: EditorHistoryState;

  // Transient UI state (isolated from persisted config & dirty tracking)
  selectedSectionId: string | null;
  hoveredSectionId: string | null;
  editorMode: EditorMode;
  copiedSectionStyle: WebsiteSectionStyle | null;
  pendingInsertIndex: number | null;
  activeDevice: WebsiteDevicePreset;
  previewOrientation: "portrait" | "landscape";
  customPreviewWidth: number | null;
  customPreviewHeight: number | null;
  previewRenderMode: "container" | "iframe";
  zoom: number | "fit";
  activeLeftTab: EditorLeftTab;
  activeInspectorTab: EditorInspectorTab;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
  leftPanelWidth: number;
  rightPanelWidth: number;
  editorTheme: EditorThemeAppearance;
  componentSearchQuery: string;
  componentCategoryFilter: string;
  recentComponentKeys: string[];
  favoriteComponentKeys: string[];
  recentColors: string[];
  inlineEditing: EditorInlineEditingTarget | null;
  dragState: EditorDragState;
  isFullscreenPreview: boolean;
  isShortcutsOpen: boolean;
  lastActionNotice: string | null;

  // External collections cached in editor
  savedSections: EditorSavedSectionRecord[];
  checkpoints: EditorCheckpointRecord[];
  mediaLibrary: EditorMediaAssetRecord[];

  // Context
  permissions: EditorPermissions;
  entitlements: EditorEntitlementContext;

  // Document mutation actions (record history + mark dirty)
  insertComponent: (
    componentKey: string,
    insertIndex?: number,
    options?: {
      customProps?: Record<string, unknown>;
      customStyle?: WebsiteSectionStyle;
      label?: string;
    },
  ) => { ok: boolean; error?: string; sectionId?: string };
  insertSavedSection: (
    saved: EditorSavedSectionRecord,
    insertIndex?: number,
  ) => { ok: boolean; error?: string; sectionId?: string };
  reorderSections: (fromIndex: number, toIndex: number) => boolean;
  moveSectionByOffset: (sectionId: string, delta: -1 | 1) => boolean;
  duplicateSection: (sectionId: string) => { ok: boolean; error?: string; sectionId?: string };
  removeSection: (sectionId: string) => boolean;
  toggleSectionVisibility: (sectionId: string) => void;
  toggleSectionLock: (sectionId: string) => void;
  renameSectionLayer: (sectionId: string, layerName: string) => void;
  updateSectionProps: (
    sectionId: string,
    patch: Record<string, unknown>,
    options?: { groupKey?: string; label?: string },
  ) => void;
  updateSectionStyle: (
    sectionId: string,
    patch: Partial<WebsiteSectionStyle>,
    options?: { breakpoint?: WebsiteBreakpointMode; groupKey?: string; label?: string },
  ) => void;
  resetSectionConfig: (sectionId: string) => void;
  updateTheme: (
    patch: Partial<WebsiteThemeInput>,
    options?: { groupKey?: string; label?: string },
  ) => void;
  resetThemeTo: (nextTheme: WebsiteThemeInput) => void;
  updateHeader: (patch: { variant?: HeaderVariant; config?: Partial<WebsiteHeaderConfig> }) => void;
  updateFooter: (patch: { variant?: FooterVariant; config?: Partial<WebsiteFooterConfig> }) => void;
  updateNavigation: (items: WebsiteNavigationItem[]) => void;
  updatePageMetadata: (
    pageId: string,
    patch: Partial<Pick<WebsiteEditorPageDocument, "title" | "slug" | "layout" | "seoTitle" | "seoDescription">>,
  ) => void;
  addDraftPage: (page: WebsiteEditorPageDocument) => void;
  duplicateDraftPageInState: (page: WebsiteEditorPageDocument) => void;
  archiveDraftPageInState: (pageId: string) => void;
  applyTemplateToDraft: (next: {
    templateKey: WebsiteTemplateKey;
    templateVersion?: number;
    theme: WebsiteThemeInput;
    header: { variant: HeaderVariant; config: WebsiteHeaderConfig };
    footer: { variant: FooterVariant; config: WebsiteFooterConfig };
    navigation: WebsiteNavigationItem[];
    pages?: WebsiteEditorPageDocument[];
  }) => void;

  // History actions
  undo: () => boolean;
  redo: () => boolean;

  // Persistence synchronization actions
  setActivePage: (pageId: string) => void;
  markSaving: () => void;
  markSaved: (payload: { draftVersion: number; pageDraftVersion: number; savedAt: string }) => void;
  markSaveError: (message: string, isOffline?: boolean) => void;
  markSaveConflict: (conflict: DraftConflictPayload) => void;
  resolveConflictReloadServer: (serverDocument: WebsiteEditorDocument) => void;
  resolveConflictUpdateVersions: (serverDraftVersion: number, serverPageDraftVersion: number) => void;
  replaceDocumentFromServer: (doc: WebsiteEditorDocument) => void;

  // Library / collection state setters
  setSavedSections: (items: EditorSavedSectionRecord[]) => void;
  setCheckpoints: (items: EditorCheckpointRecord[]) => void;
  setMediaLibrary: (items: EditorMediaAssetRecord[]) => void;
  upsertMediaAsset: (asset: EditorMediaAssetRecord) => void;

  // Transient UI actions (never mark dirty)
  selectSection: (sectionId: string | null) => void;
  setHoveredSection: (sectionId: string | null) => void;
  setEditorMode: (mode: EditorMode) => void;
  setPendingInsertIndex: (index: number | null) => void;
  copySectionStyle: (sectionId: string) => void;
  pasteSectionStyle: (sectionId: string) => boolean;
  updateSectionDataSource: (
    sectionId: string,
    dataSource: WebsiteCmsDataSourceConfig | undefined,
  ) => void;
  setActiveDevice: (device: WebsiteDevicePreset) => void;
  setPreviewOrientation: (orientation: "portrait" | "landscape") => void;
  setCustomPreviewDimensions: (dims: { widthPx?: number | null; heightPx?: number | null }) => void;
  setPreviewRenderMode: (mode: "container" | "iframe") => void;
  setZoom: (zoom: number | "fit") => void;
  setActiveLeftTab: (tab: EditorLeftTab) => void;
  setActiveInspectorTab: (tab: EditorInspectorTab) => void;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  setPanelWidths: (leftWidth: number, rightWidth: number) => void;
  setEditorTheme: (theme: EditorThemeAppearance) => void;
  setComponentSearchQuery: (query: string) => void;
  setComponentCategoryFilter: (category: string) => void;
  toggleFavoriteComponent: (componentKey: string) => void;
  addRecentColor: (hex: string) => void;
  setInlineEditing: (target: EditorInlineEditingTarget | null) => void;
  setDragState: (patch: Partial<EditorDragState>) => void;
  setFullscreenPreview: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  setLastActionNotice: (message: string | null) => void;
}
