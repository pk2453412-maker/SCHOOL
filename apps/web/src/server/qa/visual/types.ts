export const VISUAL_RESULT_STATES = [
  "BASELINE_MISSING",
  "BASELINE_CANDIDATE",
  "BASELINE_APPROVED",
  "VISUAL_MATCH",
  "VISUAL_DIFFERENCE",
  "REVIEW_REQUIRED",
  "VISUAL_REGRESSION",
  "BLOCKED",
] as const;

export type VisualResultState = (typeof VISUAL_RESULT_STATES)[number];
export type VisualCategory =
  | "PAGE_LAYOUT"
  | "COMPONENT_LAYOUT"
  | "RESPONSIVE"
  | "INTERACTION_STATE"
  | "SCREENSHOT_REGRESSION"
  | "TEMPLATE_RENDERING"
  | "SECTION_RENDERING"
  | "PREVIEW_PARITY"
  | "DOCUMENT_RENDERING"
  | "PRINT_VALIDATION"
  | "ACCESSIBILITY";

export type VisualBrowser = "chromium" | "firefox" | "webkit";
export type VisualTheme = "light" | "dark" | "system";
export type VisualScreenshotType = "full-page" | "component" | "viewport" | "document";

export interface VisualViewport {
  width: number;
  height: number;
  deviceScaleFactor: number;
  orientation?: "portrait" | "landscape";
}

export interface VisualTestScenario {
  schemaVersion: 1;
  visualTestId: string;
  featureId: string;
  module: string;
  route: string;
  role: string;
  requiredFixture: string;
  theme: VisualTheme;
  language: string;
  timezone: string;
  fixedDateTime: string;
  fixtureVersion: string;
  viewport: VisualViewport;
  browser: VisualBrowser;
  interactionState: string;
  category: VisualCategory;
  screenshotType: VisualScreenshotType;
  approvedBaselineReference: string | null;
  comparison: {
    maxChannelDelta: number;
    maxDifferentPixelRatio: number;
  };
  latestResult: VisualResultState;
  evidenceReferences: string[];
}

export type LayoutFindingRule =
  | "DOCUMENT_HORIZONTAL_OVERFLOW"
  | "ELEMENT_OUTSIDE_CONTAINER"
  | "INTERACTIVE_ELEMENT_OUTSIDE_VIEWPORT"
  | "TEXT_CLIPPED"
  | "IMAGE_NOT_LOADED"
  | "IMAGE_DISTORTED"
  | "INTERACTIVE_ELEMENTS_OVERLAP";

export interface LayoutRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayoutElementSnapshot {
  id: string;
  tagName: string;
  component: string | null;
  text: string;
  role: string | null;
  visible: boolean;
  interactive: boolean;
  rect: LayoutRect;
  parentId: string | null;
  parentRect: LayoutRect | null;
  parentOverflowX: string;
  parentOverflowY: string;
  clientWidth: number;
  clientHeight: number;
  scrollWidth: number;
  scrollHeight: number;
  overflowX: string;
  overflowY: string;
  position: string;
  intentionallyScrollable: boolean;
  intentionallyOverlaid: boolean;
  inOverlay: boolean;
  hasAccessibleAlternative: boolean;
  naturalWidth?: number;
  naturalHeight?: number;
  objectFit?: string;
}

export interface LayoutSnapshot {
  viewport: { width: number; height: number };
  document: { scrollWidth: number; scrollHeight: number };
  elements: LayoutElementSnapshot[];
}

export interface LayoutFinding {
  schemaVersion: 1;
  findingId: string;
  detectionRule: LayoutFindingRule;
  featureId: string;
  route: string;
  component: string | null;
  elementIdentifier: string;
  viewport: { width: number; height: number };
  severity: "low" | "medium" | "high" | "critical";
  expectedBehavior: string;
  observed: Record<string, number | string | boolean | null>;
  screenshotReference: string | null;
  reviewStatus: "OPEN" | "ACKNOWLEDGED" | "FIXED" | "EXCEPTION";
}

export const REQUIRED_VIEWPORT_WIDTHS = [
  { key: "small-mobile", width: 320, height: 740 },
  { key: "standard-mobile", width: 360, height: 780 },
  { key: "modern-mobile", width: 390, height: 844 },
  { key: "large-mobile", width: 430, height: 932 },
  { key: "small-tablet", width: 600, height: 960 },
  { key: "tablet-portrait", width: 768, height: 1024 },
  { key: "tablet-landscape", width: 1024, height: 768 },
  { key: "laptop", width: 1280, height: 800 },
  { key: "desktop", width: 1440, height: 900 },
  { key: "full-hd", width: 1920, height: 1080 },
  { key: "large-monitor", width: 2560, height: 1440 },
] as const;

export const QUICK_VIEWPORT_WIDTHS = [320, 390, 768, 1440] as const;
