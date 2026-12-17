export type PreviewViewportKey =
  | "desktop"
  | "large-desktop"
  | "laptop"
  | "tablet-landscape"
  | "tablet"
  | "large-mobile"
  | "mobile"
  | "small-mobile"
  | "xs-mobile";

export type PreviewOrientation = "portrait" | "landscape";
export type PreviewZoomValue = number | "fit";

export interface PreviewViewportPreset {
  key: PreviewViewportKey;
  label: string;
  shortLabel: string;
  widthPx: number;
  heightHintPx: number;
  category: "desktop" | "tablet" | "mobile";
}

export const previewViewportPresets: readonly PreviewViewportPreset[] = [
  { key: "desktop", label: "Desktop", shortLabel: "Desktop", widthPx: 1440, heightHintPx: 900, category: "desktop" },
  { key: "large-desktop", label: "Large Desktop", shortLabel: "XL Desktop", widthPx: 1920, heightHintPx: 1080, category: "desktop" },
  { key: "laptop", label: "Laptop", shortLabel: "Laptop", widthPx: 1280, heightHintPx: 800, category: "desktop" },
  { key: "tablet-landscape", label: "Tablet Landscape", shortLabel: "Tablet L", widthPx: 1024, heightHintPx: 768, category: "tablet" },
  { key: "tablet", label: "Tablet Portrait", shortLabel: "Tablet", widthPx: 768, heightHintPx: 1024, category: "tablet" },
  { key: "large-mobile", label: "Large Mobile", shortLabel: "L Mobile", widthPx: 430, heightHintPx: 932, category: "mobile" },
  { key: "mobile", label: "Mobile", shortLabel: "Mobile", widthPx: 390, heightHintPx: 844, category: "mobile" },
  { key: "small-mobile", label: "Compact Mobile", shortLabel: "Mobile S", widthPx: 360, heightHintPx: 780, category: "mobile" },
  { key: "xs-mobile", label: "Small Mobile", shortLabel: "XS Mobile", widthPx: 320, heightHintPx: 640, category: "mobile" },
];

export const PREVIEW_ZOOM_PRESETS: ReadonlyArray<{ label: string; value: PreviewZoomValue }> = [
  { label: "Fit", value: "fit" },
  { label: "25%", value: 0.25 },
  { label: "50%", value: 0.5 },
  { label: "75%", value: 0.75 },
  { label: "100%", value: 1 },
  { label: "125%", value: 1.25 },
];

export function getPreviewViewportPreset(key: string): PreviewViewportPreset {
  return (
    previewViewportPresets.find((preset) => preset.key === key) ??
    previewViewportPresets[0]!
  );
}

export function resolvePreviewDimensions(options: {
  presetKey: PreviewViewportKey;
  orientation?: PreviewOrientation;
  customWidthPx?: number | null;
  customHeightPx?: number | null;
}): { widthPx: number; heightPx: number; breakpoint: "desktop" | "tablet" | "mobile" } {
  const preset = getPreviewViewportPreset(options.presetKey);
  const rawW =
    typeof options.customWidthPx === "number" && Number.isFinite(options.customWidthPx)
      ? Math.max(280, Math.min(2560, Math.round(options.customWidthPx)))
      : preset.widthPx;
  const rawH =
    typeof options.customHeightPx === "number" && Number.isFinite(options.customHeightPx)
      ? Math.max(360, Math.min(2000, Math.round(options.customHeightPx)))
      : preset.heightHintPx;

  const orientation = options.orientation ?? "portrait";
  // Swap when user toggles landscape on portrait devices or portrait on wide devices
  let widthPx = rawW;
  let heightPx = rawH;
  if (preset.category !== "desktop") {
    const isNaturallyLandscape = rawW > rawH;
    if (orientation === "landscape" && !isNaturallyLandscape) {
      widthPx = rawH;
      heightPx = rawW;
    } else if (orientation === "portrait" && isNaturallyLandscape && preset.key === "tablet-landscape") {
      widthPx = rawH;
      heightPx = rawW;
    }
  }

  const breakpoint: "desktop" | "tablet" | "mobile" =
    widthPx <= 767 ? "mobile" : widthPx <= 1023 ? "tablet" : "desktop";

  return { widthPx, heightPx, breakpoint };
}

export function computeFitZoomScale(options: {
  availableStageWidthPx: number;
  viewportWidthPx: number;
  maxScale?: number;
}): number {
  const safeStage = Math.max(240, options.availableStageWidthPx);
  const safeViewport = Math.max(280, options.viewportWidthPx);
  const raw = safeStage / safeViewport;
  return Math.max(0.25, Math.min(options.maxScale ?? 1, Number(raw.toFixed(3))));
}

export function isValidPreviewTokenFormat(token: string): boolean {
  return /^[A-Za-z0-9_-]{40,128}$/.test(token);
}
