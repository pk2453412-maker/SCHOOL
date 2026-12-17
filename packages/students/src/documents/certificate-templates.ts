import type {
  CertificatePaperFormat,
  CertificateTemplateKey,
  StudentCertificateDesignConfig,
  StudentCertificateSnapshot,
} from "../types/index";
import {
  wrapTextToLines,
  type DocumentScene,
  type DocumentSceneNode,
  type SceneLinearGradient,
} from "./scene";
import { getCertificateCatalogEntry } from "./variables";

export interface CertificateTemplatePresetMeta {
  key: CertificateTemplateKey;
  name: string;
  tagline: string;
  category: "FORMAL" | "PRESTIGE" | "ACHIEVEMENT" | "CREATIVE";
  defaultPaperFormat: CertificatePaperFormat;
  defaults: StudentCertificateDesignConfig;
}

export const CERTIFICATE_PAPER_DIMENSIONS: Record<
  Exclude<CertificatePaperFormat, "CUSTOM">,
  { widthMm: number; heightMm: number; label: string }
> = {
  A4_LANDSCAPE: { widthMm: 297, heightMm: 210, label: "A4 Landscape (297 × 210 mm)" },
  A4_PORTRAIT: { widthMm: 210, heightMm: 297, label: "A4 Portrait (210 × 297 mm)" },
  A5_LANDSCAPE: { widthMm: 210, heightMm: 148, label: "A5 Landscape (210 × 148 mm)" },
  A5_PORTRAIT: { widthMm: 148, heightMm: 210, label: "A5 Portrait (148 × 210 mm)" },
};

export const CERTIFICATE_TEMPLATE_PRESETS: readonly CertificateTemplatePresetMeta[] = [
  {
    key: "royal-academic",
    name: "Royal Academic",
    tagline: "Ornate gold corner filigree, centered crest, watermark seal",
    category: "PRESTIGE",
    defaultPaperFormat: "A4_LANDSCAPE",
    defaults: {
      templateKey: "royal-academic",
      paperFormat: "A4_LANDSCAPE",
      widthMm: 297,
      heightMm: 210,
      marginMm: 14,
      primaryColorHex: "#172554",
      secondaryColorHex: "#1E3A8A",
      accentColorHex: "#D4A853",
      backgroundColorHex: "#FFFDF7",
      textColorHex: "#0F172A",
      headingFontFamily: "playfair-display",
      fontFamily: "libre-baskerville",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "ornate",
      showWatermark: true,
      showSeal: true,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-center",
      signatoryPosition: "bottom-right",
      qrPosition: "bottom-left",
    },
  },
  {
    key: "classic-institutional",
    name: "Classic Institutional",
    tagline: "Structured official masthead & metadata ledger for Bonafide and Character certificates",
    category: "FORMAL",
    defaultPaperFormat: "A4_PORTRAIT",
    defaults: {
      templateKey: "classic-institutional",
      paperFormat: "A4_PORTRAIT",
      widthMm: 210,
      heightMm: 297,
      marginMm: 16,
      primaryColorHex: "#1E293B",
      secondaryColorHex: "#334155",
      accentColorHex: "#4F46E5",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      headingFontFamily: "libre-baskerville",
      fontFamily: "inter",
      fontScale: 1,
      textAlign: "left",
      borderStyle: "double",
      showWatermark: true,
      showSeal: true,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-left",
      signatoryPosition: "bottom-right",
      qrPosition: "bottom-left",
    },
  },
  {
    key: "modern-minimal",
    name: "Modern Minimal",
    tagline: "Architectural left bar, clean whitespace & crisp Swiss hierarchy",
    category: "FORMAL",
    defaultPaperFormat: "A4_LANDSCAPE",
    defaults: {
      templateKey: "modern-minimal",
      paperFormat: "A4_LANDSCAPE",
      widthMm: 297,
      heightMm: 210,
      marginMm: 16,
      primaryColorHex: "#0F172A",
      secondaryColorHex: "#4F46E5",
      accentColorHex: "#6366F1",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      headingFontFamily: "dm-sans",
      fontFamily: "inter",
      fontScale: 1,
      textAlign: "left",
      borderStyle: "minimal",
      showWatermark: false,
      showSeal: false,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-left",
      signatoryPosition: "bottom-right",
      qrPosition: "bottom-left",
    },
  },
  {
    key: "navy-gold",
    name: "Navy and Gold",
    tagline: "Deep navy outer gallery mat with gilded stepped inner border",
    category: "PRESTIGE",
    defaultPaperFormat: "A4_LANDSCAPE",
    defaults: {
      templateKey: "navy-gold",
      paperFormat: "A4_LANDSCAPE",
      widthMm: 297,
      heightMm: 210,
      marginMm: 14,
      primaryColorHex: "#0F172A",
      secondaryColorHex: "#1E3A8A",
      accentColorHex: "#C59B27",
      backgroundColorHex: "#FEFCF6",
      textColorHex: "#0F172A",
      headingFontFamily: "playfair-display",
      fontFamily: "libre-baskerville",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "ornate",
      showWatermark: true,
      showSeal: true,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-center",
      signatoryPosition: "bottom-right",
      qrPosition: "bottom-left",
    },
  },
  {
    key: "emerald-heritage",
    name: "Emerald Heritage",
    tagline: "Forest green border & diamond corner flourishes on warm cream paper",
    category: "PRESTIGE",
    defaultPaperFormat: "A4_LANDSCAPE",
    defaults: {
      templateKey: "emerald-heritage",
      paperFormat: "A4_LANDSCAPE",
      widthMm: 297,
      heightMm: 210,
      marginMm: 15,
      primaryColorHex: "#064E3B",
      secondaryColorHex: "#047857",
      accentColorHex: "#D97706",
      backgroundColorHex: "#FAFBF7",
      textColorHex: "#111827",
      headingFontFamily: "playfair-display",
      fontFamily: "manrope",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "classic",
      showWatermark: true,
      showSeal: true,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-center",
      signatoryPosition: "bottom-right",
      qrPosition: "bottom-left",
    },
  },
  {
    key: "formal-letterhead",
    name: "Formal Letterhead",
    tagline: "Official statutory format for Transfer & School Leaving records",
    category: "FORMAL",
    defaultPaperFormat: "A4_PORTRAIT",
    defaults: {
      templateKey: "formal-letterhead",
      paperFormat: "A4_PORTRAIT",
      widthMm: 210,
      heightMm: 297,
      marginMm: 16,
      primaryColorHex: "#1E3A8A",
      secondaryColorHex: "#334155",
      accentColorHex: "#94A3B8",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      headingFontFamily: "libre-baskerville",
      fontFamily: "inter",
      fontScale: 1,
      textAlign: "left",
      borderStyle: "classic",
      showWatermark: true,
      showSeal: true,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-left",
      signatoryPosition: "bottom-right",
      qrPosition: "bottom-left",
    },
  },
  {
    key: "contemporary-achievement",
    name: "Contemporary Achievement",
    tagline: "Diagonal color sash, ribbon emblem & highlighted citation panel",
    category: "ACHIEVEMENT",
    defaultPaperFormat: "A4_LANDSCAPE",
    defaults: {
      templateKey: "contemporary-achievement",
      paperFormat: "A4_LANDSCAPE",
      widthMm: 297,
      heightMm: 210,
      marginMm: 14,
      primaryColorHex: "#312E81",
      secondaryColorHex: "#4F46E5",
      accentColorHex: "#F59E0B",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      headingFontFamily: "dm-sans",
      fontFamily: "manrope",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "minimal",
      showWatermark: true,
      showSeal: true,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-center",
      signatoryPosition: "bottom-right",
      qrPosition: "bottom-left",
    },
  },
  {
    key: "sports-excellence",
    name: "Sports Excellence",
    tagline: "Varsity chevron speed bars & athletic shield emblem",
    category: "ACHIEVEMENT",
    defaultPaperFormat: "A4_LANDSCAPE",
    defaults: {
      templateKey: "sports-excellence",
      paperFormat: "A4_LANDSCAPE",
      widthMm: 297,
      heightMm: 210,
      marginMm: 14,
      primaryColorHex: "#991B1B",
      secondaryColorHex: "#DC2626",
      accentColorHex: "#F59E0B",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      headingFontFamily: "manrope",
      fontFamily: "dm-sans",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "classic",
      showWatermark: true,
      showSeal: true,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-center",
      signatoryPosition: "bottom-right",
      qrPosition: "bottom-left",
    },
  },
  {
    key: "creative-participation",
    name: "Creative Participation",
    tagline: "Curved vector waves, upbeat accent geometry & celebration badge",
    category: "CREATIVE",
    defaultPaperFormat: "A4_LANDSCAPE",
    defaults: {
      templateKey: "creative-participation",
      paperFormat: "A4_LANDSCAPE",
      widthMm: 297,
      heightMm: 210,
      marginMm: 14,
      primaryColorHex: "#0369A1",
      secondaryColorHex: "#0EA5E9",
      accentColorHex: "#F97316",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      headingFontFamily: "manrope",
      fontFamily: "dm-sans",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "minimal",
      showWatermark: false,
      showSeal: true,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-center",
      signatoryPosition: "bottom-right",
      qrPosition: "bottom-left",
    },
  },
  {
    key: "elegant-serif",
    name: "Elegant Serif",
    tagline: "Editorial citation layout with delicate hairline framing",
    category: "PRESTIGE",
    defaultPaperFormat: "A4_LANDSCAPE",
    defaults: {
      templateKey: "elegant-serif",
      paperFormat: "A4_LANDSCAPE",
      widthMm: 297,
      heightMm: 210,
      marginMm: 18,
      primaryColorHex: "#374151",
      secondaryColorHex: "#1F2937",
      accentColorHex: "#B45309",
      backgroundColorHex: "#FDFBF7",
      textColorHex: "#111827",
      headingFontFamily: "playfair-display",
      fontFamily: "libre-baskerville",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "double",
      showWatermark: true,
      showSeal: true,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-center",
      signatoryPosition: "bottom-center",
      qrPosition: "bottom-left",
    },
  },
  {
    key: "academic-merit",
    name: "Academic Merit",
    tagline: "Laurel medallion honor banner with royal indigo & gold accents",
    category: "ACHIEVEMENT",
    defaultPaperFormat: "A4_LANDSCAPE",
    defaults: {
      templateKey: "academic-merit",
      paperFormat: "A4_LANDSCAPE",
      widthMm: 297,
      heightMm: 210,
      marginMm: 14,
      primaryColorHex: "#1E1B4B",
      secondaryColorHex: "#4338CA",
      accentColorHex: "#EAB308",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      headingFontFamily: "playfair-display",
      fontFamily: "inter",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "ornate",
      showWatermark: true,
      showSeal: true,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-center",
      signatoryPosition: "bottom-right",
      qrPosition: "bottom-left",
    },
  },
  {
    key: "traditional-ornamental",
    name: "Traditional Ornamental",
    tagline: "Ceremonial multi-frame diploma border with stepped geometric corners",
    category: "CREATIVE",
    defaultPaperFormat: "A4_LANDSCAPE",
    defaults: {
      templateKey: "traditional-ornamental",
      paperFormat: "A4_LANDSCAPE",
      widthMm: 297,
      heightMm: 210,
      marginMm: 14,
      primaryColorHex: "#7C2D12",
      secondaryColorHex: "#9A3412",
      accentColorHex: "#D97706",
      backgroundColorHex: "#FFFBF2",
      textColorHex: "#1C1917",
      headingFontFamily: "libre-baskerville",
      fontFamily: "libre-baskerville",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "ornate",
      showWatermark: true,
      showSeal: true,
      showQrCode: true,
      showLogo: true,
      showSignature: true,
      logoPosition: "top-center",
      signatoryPosition: "bottom-right",
      qrPosition: "bottom-left",
    },
  },
] as const;

export function getCertificatePreset(key: CertificateTemplateKey): CertificateTemplatePresetMeta {
  return CERTIFICATE_TEMPLATE_PRESETS.find((p) => p.key === key) ?? CERTIFICATE_TEMPLATE_PRESETS[0]!;
}

export function resolveCertificateDesign(
  partial?: Partial<StudentCertificateDesignConfig> | null,
  schoolDefaults?: {
    primaryColorHex?: string;
    secondaryColorHex?: string;
    accentColorHex?: string;
  },
): StudentCertificateDesignConfig {
  const key = partial?.templateKey ?? "royal-academic";
  const preset = getCertificatePreset(key);
  const paperFormat = partial?.paperFormat ?? preset.defaults.paperFormat;
  const dims =
    paperFormat === "CUSTOM"
      ? { widthMm: partial?.widthMm ?? preset.defaults.widthMm, heightMm: partial?.heightMm ?? preset.defaults.heightMm }
      : CERTIFICATE_PAPER_DIMENSIONS[paperFormat];

  return {
    ...preset.defaults,
    ...partial,
    templateKey: key,
    paperFormat,
    widthMm: partial?.widthMm ?? dims.widthMm,
    heightMm: partial?.heightMm ?? dims.heightMm,
    primaryColorHex: partial?.primaryColorHex ?? schoolDefaults?.primaryColorHex ?? preset.defaults.primaryColorHex,
    secondaryColorHex: partial?.secondaryColorHex ?? schoolDefaults?.secondaryColorHex ?? preset.defaults.secondaryColorHex,
    accentColorHex: partial?.accentColorHex ?? schoolDefaults?.accentColorHex ?? preset.defaults.accentColorHex,
  };
}

export interface CertificateRenderAssets {
  schoolLogoSrc?: string | null;
  signatureImageSrc?: string | null;
  sealImageSrc?: string | null;
}

function addCornerOrnament(nodes: DocumentSceneNode[], cx: number, cy: number, dx: number, dy: number, color: string, accent: string) {
  nodes.push({
    kind: "path",
    d: `M ${cx},${cy} L ${cx + dx * 12},${cy} L ${cx + dx * 12},${cy + dy * 1.4} L ${cx + dx * 1.4},${cy + dy * 1.4} L ${cx + dx * 1.4},${cy + dy * 12} L ${cx},${cy + dy * 12} Z`,
    fill: color,
  });
  nodes.push({
    kind: "rect",
    xMm: Math.min(cx, cx + dx * 5.2) + (dx > 0 ? 2.4 : -2.4),
    yMm: Math.min(cy, cy + dy * 5.2) + (dy > 0 ? 2.4 : -2.4),
    wMm: 2.8,
    hMm: 2.8,
    fill: accent,
  });
}

function addSealEmblem(
  nodes: DocumentSceneNode[],
  cx: number,
  cy: number,
  r: number,
  schoolCode: string,
  primary: string,
  accent: string,
  sealImageSrc?: string | null,
) {
  if (sealImageSrc) {
    nodes.push({
      kind: "image",
      xMm: cx - r,
      yMm: cy - r,
      wMm: r * 2,
      hMm: r * 2,
      src: sealImageSrc,
      fit: "contain",
      shape: "circle",
    });
    return;
  }
  nodes.push({
    kind: "circle",
    cxMm: cx,
    cyMm: cy,
    rMm: r,
    fill: accent,
    fillOpacity: 0.14,
    stroke: accent,
    strokeWidthMm: 0.65,
  });
  nodes.push({
    kind: "circle",
    cxMm: cx,
    cyMm: cy,
    rMm: r * 0.78,
    stroke: primary,
    strokeWidthMm: 0.35,
    dashMm: [1.1, 0.7],
  });
  nodes.push({
    kind: "text",
    xMm: cx - r * 0.75,
    yMm: cy - 3,
    wMm: r * 1.5,
    text: "OFFICIAL SEAL",
    fontPreset: "inter",
    fontSizePt: 5.5,
    fontWeight: "700",
    color: primary,
    align: "center",
    letterSpacingEm: 0.06,
  });
  nodes.push({
    kind: "text",
    xMm: cx - r * 0.75,
    yMm: cy + 0.8,
    wMm: r * 1.5,
    text: schoolCode,
    fontPreset: "inter",
    fontSizePt: 5.0,
    fontWeight: "600",
    color: primary,
    align: "center",
    maxLines: 1,
  });
}

export function buildCertificateScene(
  snapshot: StudentCertificateSnapshot,
  assets: CertificateRenderAssets = {},
): DocumentScene {
  const design = resolveCertificateDesign(snapshot.design);
  const w = design.widthMm;
  const h = design.heightMm;
  const m = design.marginMm;
  const isPortrait = w < h;
  const scaleFactor = Math.min(w, h) / 210;
  const gradients: SceneLinearGradient[] = [
    {
      id: "certAccent",
      x1Pct: 0,
      y1Pct: 0,
      x2Pct: 100,
      y2Pct: 100,
      stops: [
        { offsetPct: 0, color: design.primaryColorHex },
        { offsetPct: 100, color: design.secondaryColorHex },
      ],
    },
  ];
  const nodes: DocumentSceneNode[] = [
    { kind: "rect", xMm: 0, yMm: 0, wMm: w, hMm: h, fill: design.backgroundColorHex },
  ];

  // Template-specific decorative backdrop & borders (12 truly distinct architectural treatments)
  if (design.templateKey === "navy-gold") {
    nodes.push({ kind: "rect", xMm: 0, yMm: 0, wMm: w, hMm: h, fill: design.primaryColorHex });
    nodes.push({ kind: "rect", xMm: m - 4, yMm: m - 4, wMm: w - (m - 4) * 2, hMm: h - (m - 4) * 2, fill: design.backgroundColorHex });
    nodes.push({ kind: "rect", xMm: m - 4, yMm: m - 4, wMm: w - (m - 4) * 2, hMm: 30 * scaleFactor, fill: design.primaryColorHex });
    nodes.push({ kind: "rect", xMm: m - 4, yMm: m - 4 + 30 * scaleFactor, wMm: w - (m - 4) * 2, hMm: 1.4, fill: design.accentColorHex });
  } else if (design.templateKey === "emerald-heritage") {
    nodes.push({ kind: "rect", xMm: 0, yMm: 0, wMm: 9 * scaleFactor, hMm: h, fillGradientId: "certAccent" });
    nodes.push({ kind: "rect", xMm: w - 9 * scaleFactor, yMm: 0, wMm: 9 * scaleFactor, hMm: h, fillGradientId: "certAccent" });
    nodes.push({ kind: "rect", xMm: 9 * scaleFactor, yMm: 0, wMm: 1.1, hMm: h, fill: design.accentColorHex });
    nodes.push({ kind: "rect", xMm: w - 9 * scaleFactor - 1.1, yMm: 0, wMm: 1.1, hMm: h, fill: design.accentColorHex });
  } else if (design.templateKey === "academic-merit") {
    nodes.push({
      kind: "polygon",
      pointsMm: [[0, 0], [w, 0], [w, 11 * scaleFactor], [0, 11 * scaleFactor]],
      fill: design.primaryColorHex,
    });
    nodes.push({
      kind: "polygon",
      pointsMm: [[w / 2 - 22, 11 * scaleFactor], [w / 2 + 22, 11 * scaleFactor], [w / 2, 19 * scaleFactor]],
      fill: design.accentColorHex,
    });
    nodes.push({ kind: "rect", xMm: 0, yMm: h - 7 * scaleFactor, wMm: w, hMm: 7 * scaleFactor, fill: design.primaryColorHex });
  } else if (design.templateKey === "traditional-ornamental") {
    // Rich warm ivory paper + traditional guilloche double inner mat & scalloped corner rosettes
    nodes.push({ kind: "rect", xMm: 6, yMm: 6, wMm: w - 12, hMm: h - 12, fill: "#FFFBF2", stroke: design.accentColorHex, strokeWidthMm: 0.9 });
    nodes.push({ kind: "circle", cxMm: 15, cyMm: 15, rMm: 6, fill: design.primaryColorHex, fillOpacity: 0.1, stroke: design.accentColorHex, strokeWidthMm: 0.6 });
    nodes.push({ kind: "circle", cxMm: w - 15, cyMm: 15, rMm: 6, fill: design.primaryColorHex, fillOpacity: 0.1, stroke: design.accentColorHex, strokeWidthMm: 0.6 });
    nodes.push({ kind: "circle", cxMm: 15, cyMm: h - 15, rMm: 6, fill: design.primaryColorHex, fillOpacity: 0.1, stroke: design.accentColorHex, strokeWidthMm: 0.6 });
    nodes.push({ kind: "circle", cxMm: w - 15, cyMm: h - 15, rMm: 6, fill: design.primaryColorHex, fillOpacity: 0.1, stroke: design.accentColorHex, strokeWidthMm: 0.6 });
  } else if (design.templateKey === "elegant-serif") {
    nodes.push({
      kind: "polygon",
      pointsMm: [[w / 2, m - 4.5], [w / 2 + 4, m - 0.5], [w / 2, m + 3.5], [w / 2 - 4, m - 0.5]],
      fill: design.accentColorHex,
    });
  } else if (design.templateKey === "contemporary-achievement") {
    nodes.push({
      kind: "polygon",
      pointsMm: [[0, 0], [56 * scaleFactor, 0], [0, 56 * scaleFactor]],
      fillGradientId: "certAccent",
    });
    nodes.push({
      kind: "polygon",
      pointsMm: [[56 * scaleFactor, 0], [64 * scaleFactor, 0], [0, 64 * scaleFactor], [0, 56 * scaleFactor]],
      fill: design.accentColorHex,
    });
    nodes.push({
      kind: "polygon",
      pointsMm: [[w, h], [w - 48 * scaleFactor, h], [w, h - 48 * scaleFactor]],
      fill: design.primaryColorHex,
      fillOpacity: 0.9,
    });
  } else if (design.templateKey === "sports-excellence") {
    nodes.push({ kind: "rect", xMm: 0, yMm: 0, wMm: w, hMm: 10 * scaleFactor, fill: design.primaryColorHex });
    nodes.push({
      kind: "polygon",
      pointsMm: [[0, 10 * scaleFactor], [w * 0.42, 10 * scaleFactor], [w * 0.37, 15 * scaleFactor], [0, 15 * scaleFactor]],
      fill: design.accentColorHex,
    });
    nodes.push({ kind: "rect", xMm: 0, yMm: h - 8 * scaleFactor, wMm: w, hMm: 8 * scaleFactor, fill: design.primaryColorHex });
  } else if (design.templateKey === "creative-participation") {
    nodes.push({
      kind: "path",
      d: `M 0,0 L ${w},0 L ${w},${18 * scaleFactor} Q ${w * 0.68},${28 * scaleFactor} ${w * 0.38},${16 * scaleFactor} Q ${w * 0.16},${8 * scaleFactor} 0,${22 * scaleFactor} Z`,
      fill: design.primaryColorHex,
      fillOpacity: 0.12,
    });
    nodes.push({
      kind: "path",
      d: `M 0,${h - 14 * scaleFactor} Q ${w * 0.35},${h - 26 * scaleFactor} ${w},${h - 10 * scaleFactor} L ${w},${h} L 0,${h} Z`,
      fill: design.accentColorHex,
      fillOpacity: 0.18,
    });
  } else if (design.templateKey === "modern-minimal") {
    nodes.push({ kind: "rect", xMm: 0, yMm: 0, wMm: 8 * scaleFactor, hMm: h, fillGradientId: "certAccent" });
    nodes.push({ kind: "rect", xMm: 8 * scaleFactor, yMm: 0, wMm: 1.5, hMm: h, fill: design.accentColorHex });
  }

  // Border frame rules
  if (design.borderStyle === "ornate") {
    nodes.push({ kind: "rect", xMm: m - 3, yMm: m - 3, wMm: w - (m - 3) * 2, hMm: h - (m - 3) * 2, stroke: design.primaryColorHex, strokeWidthMm: 1.1 });
    nodes.push({ kind: "rect", xMm: m, yMm: m, wMm: w - m * 2, hMm: h - m * 2, stroke: design.accentColorHex, strokeWidthMm: 0.55 });
    addCornerOrnament(nodes, m - 3, m - 3, 1, 1, design.primaryColorHex, design.accentColorHex);
    addCornerOrnament(nodes, w - (m - 3), m - 3, -1, 1, design.primaryColorHex, design.accentColorHex);
    addCornerOrnament(nodes, m - 3, h - (m - 3), 1, -1, design.primaryColorHex, design.accentColorHex);
    addCornerOrnament(nodes, w - (m - 3), h - (m - 3), -1, -1, design.primaryColorHex, design.accentColorHex);
  } else if (design.borderStyle === "double") {
    nodes.push({ kind: "rect", xMm: m - 2, yMm: m - 2, wMm: w - (m - 2) * 2, hMm: h - (m - 2) * 2, stroke: design.primaryColorHex, strokeWidthMm: 0.85 });
    nodes.push({ kind: "rect", xMm: m + 0.6, yMm: m + 0.6, wMm: w - (m + 0.6) * 2, hMm: h - (m + 0.6) * 2, stroke: design.accentColorHex, strokeWidthMm: 0.35 });
  } else if (design.borderStyle === "classic") {
    nodes.push({ kind: "rect", xMm: m - 1.5, yMm: m - 1.5, wMm: w - (m - 1.5) * 2, hMm: h - (m - 1.5) * 2, stroke: design.primaryColorHex, strokeWidthMm: 0.7 });
  } else if (design.borderStyle === "minimal") {
    nodes.push({ kind: "rect", xMm: m, yMm: m, wMm: w - m * 2, hMm: h - m * 2, stroke: "#CBD5E1", strokeWidthMm: 0.35 });
  }

  // Subtle institutional watermark
  if (design.showWatermark) {
    nodes.push({
      kind: "circle",
      cxMm: w / 2,
      cyMm: h * 0.54,
      rMm: 34 * scaleFactor,
      stroke: design.primaryColorHex,
      strokeOpacity: 0.06,
      strokeWidthMm: 1.4,
    });
    nodes.push({
      kind: "circle",
      cxMm: w / 2,
      cyMm: h * 0.54,
      rMm: 27 * scaleFactor,
      stroke: design.accentColorHex,
      strokeOpacity: 0.08,
      strokeWidthMm: 0.6,
      dashMm: [2, 1.2],
    });
    nodes.push({
      kind: "text",
      xMm: w / 2 - 42,
      yMm: h * 0.54 - 4,
      wMm: 84,
      text: snapshot.schoolCode,
      fontPreset: design.headingFontFamily,
      fontSizePt: 18 * scaleFactor,
      fontWeight: "700",
      color: design.primaryColorHex,
      opacity: 0.05,
      align: "center",
      letterSpacingEm: 0.14,
    });
  }

  const innerX = m + (design.templateKey === "modern-minimal" ? 10 : design.templateKey === "emerald-heritage" ? 9 : 7);
  const innerW = w - innerX - (m + (design.templateKey === "emerald-heritage" ? 9 : 7));
  const darkHeaderBand = design.templateKey === "navy-gold";
  let y = m + (darkHeaderBand ? 1.5 : 5.5);

  // School Header & Logo (sized generously for wide institutional wordmarks + crests)
  const logoW = assets.schoolLogoSrc ? 24 * scaleFactor : 14 * scaleFactor;
  const logoH = assets.schoolLogoSrc ? 11.5 * scaleFactor : 14 * scaleFactor;
  const isCenteredHeader = design.logoPosition === "top-center" && design.textAlign === "center";
  if (design.showLogo) {
    const lx = isCenteredHeader
      ? (w - logoW) / 2
      : design.logoPosition === "top-right"
        ? innerX + innerW - logoW
        : innerX;
    if (assets.schoolLogoSrc) {
      if (darkHeaderBand) {
        nodes.push({
          kind: "rect",
          xMm: lx - 1.5,
          yMm: y - 1,
          wMm: logoW + 3,
          hMm: logoH + 2,
          rxMm: 1.5,
          fill: "#FFFFFF",
        });
      }
      nodes.push({
        kind: "image",
        xMm: lx,
        yMm: y,
        wMm: logoW,
        hMm: logoH,
        src: assets.schoolLogoSrc,
        fit: "contain",
        shape: "rounded",
      });
    } else {
      nodes.push({
        kind: "circle",
        cxMm: lx + logoH / 2,
        cyMm: y + logoH / 2,
        rMm: logoH / 2,
        fill: darkHeaderBand ? "#FFFFFF" : design.primaryColorHex,
        fillOpacity: darkHeaderBand ? 0.16 : 0.1,
        stroke: design.accentColorHex,
        strokeWidthMm: 0.5,
      });
      nodes.push({
        kind: "text",
        xMm: lx,
        yMm: y + logoH * 0.32,
        wMm: logoH,
        text: snapshot.schoolName.slice(0, 2).toUpperCase(),
        fontPreset: design.headingFontFamily,
        fontSizePt: 10 * scaleFactor,
        fontWeight: "700",
        color: darkHeaderBand ? "#FFFFFF" : design.primaryColorHex,
        align: "center",
      });
    }
    if (isCenteredHeader) {
      y += logoH + 2.2;
    }
  }

  const headerTextX = !design.showLogo || isCenteredHeader
    ? innerX
    : design.logoPosition === "top-left"
      ? innerX + logoW + 4.5
      : innerX;
  const headerTextW = !design.showLogo || isCenteredHeader ? innerW : innerW - logoW - 5;
  const headerAlign = isCenteredHeader ? "center" : "left";

  nodes.push({
    kind: "text",
    xMm: headerTextX,
    yMm: y,
    wMm: headerTextW,
    text: snapshot.schoolLegalName || snapshot.schoolName,
    fontPreset: design.headingFontFamily,
    fontSizePt: 16.5 * design.fontScale * scaleFactor,
    fontWeight: "700",
    color: darkHeaderBand ? "#FFFFFF" : design.primaryColorHex,
    align: headerAlign,
    uppercase: true,
    maxLines: 2,
    letterSpacingEm: 0.04,
  });
  y += 6.5 * scaleFactor;

  const subMetaParts = [
    snapshot.branchName || null,
    snapshot.schoolAddress || null,
    snapshot.educationBoard
      ? `Affiliated to ${snapshot.educationBoard}${snapshot.affiliationNumber ? ` (${snapshot.affiliationNumber})` : ""}`
      : null,
  ].filter((v): v is string => Boolean(v));
  const subMetaText = subMetaParts.length > 0 ? subMetaParts.join("  •  ") : `School Code: ${snapshot.schoolCode}`;

  nodes.push({
    kind: "text",
    xMm: headerTextX,
    yMm: y,
    wMm: headerTextW,
    text: subMetaText,
    fontPreset: design.fontFamily,
    fontSizePt: 7.5 * design.fontScale * scaleFactor,
    fontWeight: "400",
    color: darkHeaderBand ? "#E2E8F0" : "#475569",
    align: headerAlign,
    maxLines: 2,
  });

  if (design.showLogo && !isCenteredHeader) {
    y = Math.max(y + 5.5, m + 5.5 + logoH + 2.5);
  } else {
    y += 5.5 * scaleFactor;
  }

  if (darkHeaderBand) {
    y = Math.max(y, m - 4 + 30 * scaleFactor + 3.5);
  } else {
    // Horizontal rule
    nodes.push({
      kind: "line",
      x1Mm: innerX,
      y1Mm: y,
      x2Mm: innerX + innerW,
      y2Mm: y,
      stroke: design.accentColorHex,
      strokeWidthMm: 0.45,
    });
    y += 2.5;
  }

  nodes.push({
    kind: "text",
    xMm: innerX,
    yMm: y,
    wMm: innerW / 2,
    text: `Certificate No: ${snapshot.certificateNumber}`,
    fontPreset: "inter",
    fontSizePt: 8 * scaleFactor,
    fontWeight: "600",
    color: "#334155",
    align: "left",
  });
  nodes.push({
    kind: "text",
    xMm: innerX + innerW / 2,
    yMm: y,
    wMm: innerW / 2,
    text: `Issue Date: ${snapshot.issuedAt}`,
    fontPreset: "inter",
    fontSizePt: 8 * scaleFactor,
    fontWeight: "600",
    color: "#334155",
    align: "right",
  });
  y += 6.5 * scaleFactor;

  // Certificate Title Banner
  const catalogEntry = getCertificateCatalogEntry(snapshot.certificateType);
  const certTitle = snapshot.title?.trim() || catalogEntry.defaultTitle;
  const introText = snapshot.introText?.trim() || catalogEntry.defaultIntro;

  nodes.push({
    kind: "text",
    xMm: innerX,
    yMm: y,
    wMm: innerW,
    text: certTitle,
    fontPreset: design.headingFontFamily,
    fontSizePt: (isPortrait ? 18 : 21) * design.fontScale * scaleFactor,
    fontWeight: "700",
    color: design.primaryColorHex,
    align: design.textAlign,
    uppercase: true,
    letterSpacingEm: 0.08,
    maxLines: 2,
  });
  y += (isPortrait ? 8.5 : 9.5) * scaleFactor;

  nodes.push({
    kind: "line",
    x1Mm: design.textAlign === "center" ? w / 2 - 28 : innerX,
    y1Mm: y,
    x2Mm: design.textAlign === "center" ? w / 2 + 28 : innerX + 56,
    y2Mm: y,
    stroke: design.accentColorHex,
    strokeWidthMm: 0.6,
  });
  y += 4.5 * scaleFactor;

  // Intro line
  if (introText) {
    nodes.push({
      kind: "text",
      xMm: innerX,
      yMm: y,
      wMm: innerW,
      text: introText,
      fontPreset: design.fontFamily,
      fontSizePt: 8.5 * design.fontScale * scaleFactor,
      fontWeight: "600",
      color: "#475569",
      align: design.textAlign,
      letterSpacingEm: 0.12,
      maxLines: 1,
    });
    y += 5.5 * scaleFactor;
  }

  // Prominent Student Name Showcase
  nodes.push({
    kind: "text",
    xMm: innerX,
    yMm: y,
    wMm: innerW,
    text: snapshot.studentName,
    fontPreset: design.headingFontFamily,
    fontSizePt: (isPortrait ? 19 : 22) * design.fontScale * scaleFactor,
    fontWeight: "700",
    color: design.textColorHex,
    align: design.textAlign,
    maxLines: 2,
  });
  y += 9.5 * scaleFactor;

  // Main Certificate Body Statement
  const bodyX = design.textAlign === "center" ? innerX + 8 : innerX;
  const bodyW = design.textAlign === "center" ? innerW - 16 : innerW - 4;
  const bodyLines = wrapTextToLines(
    snapshot.bodyText,
    bodyW,
    10.4 * design.fontScale * scaleFactor,
    design.fontFamily,
    8,
  );
  nodes.push({
    kind: "text",
    xMm: bodyX,
    yMm: y,
    wMm: bodyW,
    text: snapshot.bodyText,
    fontPreset: design.fontFamily,
    fontSizePt: 10.4 * design.fontScale * scaleFactor,
    fontWeight: "400",
    color: design.textColorHex,
    align: design.textAlign,
    lineHeight: 1.48,
    maxLines: 8,
  });
  y += Math.max(2, bodyLines.length) * (5.2 * scaleFactor) + 5 * scaleFactor;

  // Structured Details Panel (only relevant non-sensitive student/event details)
  const detailItems: Array<{ label: string; value: string }> = [
    { label: "Admission No", value: snapshot.admissionNumber },
    ...(snapshot.className
      ? [{ label: "Class / Placement", value: `${snapshot.className}${snapshot.sectionName ? ` (${snapshot.sectionName})` : ""}` }]
      : []),
    ...(snapshot.academicSessionName ? [{ label: "Academic Session", value: snapshot.academicSessionName }] : []),
    ...(snapshot.branchName ? [{ label: "Campus", value: snapshot.branchName }] : []),
    ...(snapshot.eventName ? [{ label: "Event / Program", value: snapshot.eventName }] : []),
    ...(snapshot.achievement ? [{ label: "Distinction", value: snapshot.achievement }] : []),
    ...(snapshot.purpose ? [{ label: "Purpose", value: snapshot.purpose }] : []),
  ];

  const panelCols = detailItems.length >= 4 && !isPortrait ? 2 : 1;
  const rowCount = Math.ceil(detailItems.length / panelCols);
  const panelH = rowCount * 6.5 * scaleFactor + 5;
  const footerReserved = 36 * scaleFactor;
  if (detailItems.length > 0 && y + panelH < h - m - footerReserved) {
    nodes.push({
      kind: "rect",
      xMm: bodyX,
      yMm: y,
      wMm: bodyW,
      hMm: panelH,
      rxMm: 1.6,
      fill: "#F8FAFC",
      fillOpacity: 0.85,
      stroke: "#E2E8F0",
      strokeWidthMm: 0.3,
    });
    const colW = bodyW / panelCols;
    detailItems.forEach((item, idx) => {
      const col = idx % panelCols;
      const row = Math.floor(idx / panelCols);
      const ix = bodyX + 4 + col * colW;
      const iy = y + 3.2 + row * 6.4 * scaleFactor;
      nodes.push({
        kind: "text",
        xMm: ix,
        yMm: iy,
        wMm: colW - 8,
        text: `${item.label}: ${item.value}`,
        fontPreset: "inter",
        fontSizePt: 7.3 * design.fontScale * scaleFactor,
        fontWeight: "600",
        color: "#1E293B",
        maxLines: 1,
      });
    });
    y += panelH + 4;
  }

  if (snapshot.remarks && y + 8 < h - m - footerReserved) {
    nodes.push({
      kind: "text",
      xMm: bodyX,
      yMm: y,
      wMm: bodyW,
      text: `Remarks: ${snapshot.remarks}`,
      fontPreset: design.fontFamily,
      fontSizePt: 8.8 * design.fontScale * scaleFactor,
      fontStyle: "italic",
      color: "#475569",
      align: design.textAlign,
      maxLines: 2,
    });
    y += 8;
  }

  if (snapshot.closingText && y + 6 < h - m - footerReserved) {
    nodes.push({
      kind: "text",
      xMm: bodyX,
      yMm: y,
      wMm: bodyW,
      text: snapshot.closingText,
      fontPreset: design.fontFamily,
      fontSizePt: 8.5 * design.fontScale * scaleFactor,
      color: "#475569",
      align: design.textAlign,
      maxLines: 2,
    });
  }

  // Bottom Signature, Official Seal & Verification QR Row
  const footerY = h - m - 29 * scaleFactor;
  if (design.showQrCode && snapshot.qrVerifyUrl) {
    const qrSize = 18 * scaleFactor;
    const qrX = design.qrPosition === "bottom-right" ? innerX + innerW - qrSize : innerX;
    nodes.push({
      kind: "rect",
      xMm: qrX - 0.6,
      yMm: footerY,
      wMm: qrSize + 1.2,
      hMm: qrSize + 1.2,
      rxMm: 1,
      fill: "#FFFFFF",
      stroke: "#CBD5E1",
      strokeWidthMm: 0.3,
    });
    nodes.push({
      kind: "qr",
      xMm: qrX,
      yMm: footerY + 0.6,
      sizeMm: qrSize,
      payload: snapshot.qrVerifyUrl,
      fgColor: "#0F172A",
      bgColor: "#FFFFFF",
    });
    nodes.push({
      kind: "text",
      xMm: qrX - 3,
      yMm: footerY + qrSize + 2.2,
      wMm: qrSize + 6,
      text: snapshot.qrShortCode ?? "VERIFY",
      fontPreset: "inter",
      fontSizePt: 6 * scaleFactor,
      fontWeight: "600",
      color: "#64748B",
      align: "center",
    });
  }

  if (design.showSeal) {
    const sealR = 11 * scaleFactor;
    const sealCx = design.signatoryPosition === "bottom-center" ? innerX + innerW * 0.22 : w / 2;
    addSealEmblem(nodes, sealCx, footerY + 11 * scaleFactor, sealR, snapshot.schoolCode, design.primaryColorHex, design.accentColorHex, assets.sealImageSrc);
  }

  if (design.showSignature) {
    const sigW = 54 * scaleFactor;
    const sigX =
      design.signatoryPosition === "bottom-left"
        ? innerX
        : design.signatoryPosition === "bottom-center"
          ? (w - sigW) / 2
          : innerX + innerW - sigW;
    if (assets.signatureImageSrc) {
      nodes.push({
        kind: "image",
        xMm: sigX + 6,
        yMm: footerY + 1,
        wMm: sigW - 12,
        hMm: 11 * scaleFactor,
        src: assets.signatureImageSrc,
        fit: "contain",
        shape: "rect",
      });
    }
    nodes.push({
      kind: "line",
      x1Mm: sigX,
      y1Mm: footerY + 13 * scaleFactor,
      x2Mm: sigX + sigW,
      y2Mm: footerY + 13 * scaleFactor,
      stroke: "#334155",
      strokeWidthMm: 0.35,
    });
    nodes.push({
      kind: "text",
      xMm: sigX,
      yMm: footerY + 14.5 * scaleFactor,
      wMm: sigW,
      text: snapshot.signatoryName?.trim() || snapshot.signatoryTitle || "Authorized Signatory",
      fontPreset: design.fontFamily,
      fontSizePt: 9.2 * scaleFactor,
      fontWeight: "700",
      color: design.textColorHex,
      align: "center",
      maxLines: 1,
    });
    if (snapshot.signatoryName?.trim()) {
      nodes.push({
        kind: "text",
        xMm: sigX,
        yMm: footerY + 19 * scaleFactor,
        wMm: sigW,
        text: snapshot.signatoryTitle,
        fontPreset: "inter",
        fontSizePt: 7.5 * scaleFactor,
        fontWeight: "400",
        color: "#475569",
        align: "center",
        maxLines: 1,
      });
    }
  }

  // Draft watermark if not yet officially issued
  if (snapshot.isDraftWatermark) {
    nodes.push({
      kind: "text",
      xMm: 20,
      yMm: h / 2 - 12,
      wMm: w - 40,
      hMm: 24,
      text: "SAMPLE DRAFT — NOT OFFICIAL",
      fontPreset: "inter",
      fontSizePt: 26 * scaleFactor,
      fontWeight: "700",
      color: "#DC2626",
      opacity: 0.14,
      align: "center",
      rotateDeg: -26,
    });
  }

  return { widthMm: w, heightMm: h, gradients, clips: [], nodes };
}
