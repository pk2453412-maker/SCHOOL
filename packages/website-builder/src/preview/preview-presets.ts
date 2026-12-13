export type PreviewViewportKey = "desktop" | "laptop" | "tablet" | "mobile" | "small-mobile";

export interface PreviewViewportPreset {
  key: PreviewViewportKey;
  label: string;
  widthPx: number;
  heightHintPx: number;
  category: "desktop" | "tablet" | "mobile";
}

export const previewViewportPresets: readonly PreviewViewportPreset[] = [
  { key: "desktop", label: "Desktop", widthPx: 1440, heightHintPx: 900, category: "desktop" },
  { key: "laptop", label: "Laptop", widthPx: 1280, heightHintPx: 800, category: "desktop" },
  { key: "tablet", label: "Tablet", widthPx: 768, heightHintPx: 1024, category: "tablet" },
  { key: "mobile", label: "Mobile", widthPx: 390, heightHintPx: 844, category: "mobile" },
  { key: "small-mobile", label: "Small mobile", widthPx: 360, heightHintPx: 780, category: "mobile" },
];

export function getPreviewViewportPreset(key: string): PreviewViewportPreset {
  return previewViewportPresets.find((preset) => preset.key === key) ?? previewViewportPresets[0]!;
}

export function isValidPreviewTokenFormat(token: string): boolean {
  return /^[A-Za-z0-9_-]{40,128}$/.test(token);
}
