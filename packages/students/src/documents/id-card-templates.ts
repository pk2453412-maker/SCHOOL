import type {
  IdCardTemplateKey,
  StudentIdCardDesignConfig,
} from "../types/index";
import {
  wrapTextToLines,
  type DocumentScene,
  type DocumentSceneNode,
  type SceneLinearGradient,
} from "./scene";

export interface IdCardTemplatePresetMeta {
  key: IdCardTemplateKey;
  name: string;
  tagline: string;
  category: "CLASSIC" | "MODERN" | "PRESTIGE" | "CREATIVE";
  defaultOrientation: "PORTRAIT" | "LANDSCAPE";
  defaults: Omit<
    StudentIdCardDesignConfig,
    "headerText" | "footerText" | "backInstructions" | "validityLabel" | "visibleFields" | "includeQrCode"
  >;
}

export const ID_CARD_TEMPLATE_PRESETS: readonly IdCardTemplatePresetMeta[] = [
  {
    key: "classic-academic",
    name: "Classic Academic",
    tagline: "Arched crest header, gold double rule, centered formal portrait",
    category: "CLASSIC",
    defaultOrientation: "PORTRAIT",
    defaults: {
      templateKey: "classic-academic",
      orientation: "PORTRAIT",
      widthMm: 53.98,
      heightMm: 85.6,
      sides: "FRONT_AND_BACK",
      primaryColorHex: "#1E3A8A",
      secondaryColorHex: "#1D4ED8",
      accentColorHex: "#D4A853",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      mutedTextColorHex: "#475569",
      fontFamily: "inter",
      fontWeight: "600",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "rounded",
      decorativeShapes: true,
      spacingScale: 1,
      logoPosition: "top-left",
      photoConfig: { shape: "rounded", position: "center", zoom: 1, offsetX: 0, offsetY: 0 },
      signaturePosition: "back-bottom-right",
      qrPosition: "back-bottom-right",
    },
  },
  {
    key: "modern-cobalt",
    name: "Modern Cobalt",
    tagline: "Diagonal cobalt shard sweep with left-anchored portrait & structured grid",
    category: "MODERN",
    defaultOrientation: "LANDSCAPE",
    defaults: {
      templateKey: "modern-cobalt",
      orientation: "LANDSCAPE",
      widthMm: 85.6,
      heightMm: 53.98,
      sides: "FRONT_AND_BACK",
      primaryColorHex: "#1D4ED8",
      secondaryColorHex: "#0EA5E9",
      accentColorHex: "#38BDF8",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      mutedTextColorHex: "#475569",
      fontFamily: "dm-sans",
      fontWeight: "600",
      fontScale: 1,
      textAlign: "left",
      borderStyle: "thin",
      decorativeShapes: true,
      spacingScale: 1,
      logoPosition: "top-left",
      photoConfig: { shape: "rounded", position: "left", zoom: 1, offsetX: 0, offsetY: 0 },
      signaturePosition: "back-bottom-right",
      qrPosition: "back-bottom-right",
    },
  },
  {
    key: "navy-gold",
    name: "Premium Navy & Gold",
    tagline: "Metallic gold foil bands, ivory surface & double-ring portrait",
    category: "PRESTIGE",
    defaultOrientation: "PORTRAIT",
    defaults: {
      templateKey: "navy-gold",
      orientation: "PORTRAIT",
      widthMm: 53.98,
      heightMm: 85.6,
      sides: "FRONT_AND_BACK",
      primaryColorHex: "#172554",
      secondaryColorHex: "#1E3A8A",
      accentColorHex: "#D4A853",
      backgroundColorHex: "#FFFDF7",
      textColorHex: "#0F172A",
      mutedTextColorHex: "#475569",
      fontFamily: "libre-baskerville",
      fontWeight: "700",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "double",
      decorativeShapes: true,
      spacingScale: 1,
      logoPosition: "top-center",
      photoConfig: { shape: "circle", position: "center", zoom: 1, offsetX: 0, offsetY: 0 },
      signaturePosition: "back-bottom-right",
      qrPosition: "back-bottom-right",
    },
  },
  {
    key: "minimal-white",
    name: "Minimal White",
    tagline: "Swiss editorial grid with hairline rules and crisp tabular metadata",
    category: "MODERN",
    defaultOrientation: "LANDSCAPE",
    defaults: {
      templateKey: "minimal-white",
      orientation: "LANDSCAPE",
      widthMm: 85.6,
      heightMm: 53.98,
      sides: "FRONT_AND_BACK",
      primaryColorHex: "#0F172A",
      secondaryColorHex: "#334155",
      accentColorHex: "#4F46E5",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      mutedTextColorHex: "#64748B",
      fontFamily: "inter",
      fontWeight: "600",
      fontScale: 1,
      textAlign: "left",
      borderStyle: "accent-bar",
      decorativeShapes: false,
      spacingScale: 1,
      logoPosition: "top-left",
      photoConfig: { shape: "rect", position: "left", zoom: 1, offsetX: 0, offsetY: 0 },
      signaturePosition: "back-bottom-right",
      qrPosition: "front-bottom-right",
    },
  },
  {
    key: "heritage-burgundy",
    name: "Heritage Burgundy",
    tagline: "Collegiate burgundy crest with warm parchment detail panel",
    category: "PRESTIGE",
    defaultOrientation: "PORTRAIT",
    defaults: {
      templateKey: "heritage-burgundy",
      orientation: "PORTRAIT",
      widthMm: 53.98,
      heightMm: 85.6,
      sides: "FRONT_AND_BACK",
      primaryColorHex: "#7F1D1D",
      secondaryColorHex: "#991B1B",
      accentColorHex: "#D97706",
      backgroundColorHex: "#FAF6F0",
      textColorHex: "#1C1917",
      mutedTextColorHex: "#57534E",
      fontFamily: "playfair-display",
      fontWeight: "700",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "double",
      decorativeShapes: true,
      spacingScale: 1,
      logoPosition: "top-left",
      photoConfig: { shape: "rounded", position: "center", zoom: 1, offsetX: 0, offsetY: 0 },
      signaturePosition: "back-bottom-right",
      qrPosition: "back-bottom-right",
    },
  },
  {
    key: "emerald-academy",
    name: "Emerald Academy",
    tagline: "Stepped emerald architectural ribbon with right-aligned portrait",
    category: "CLASSIC",
    defaultOrientation: "LANDSCAPE",
    defaults: {
      templateKey: "emerald-academy",
      orientation: "LANDSCAPE",
      widthMm: 85.6,
      heightMm: 53.98,
      sides: "FRONT_AND_BACK",
      primaryColorHex: "#065F46",
      secondaryColorHex: "#047857",
      accentColorHex: "#10B981",
      backgroundColorHex: "#F8FAFC",
      textColorHex: "#0F172A",
      mutedTextColorHex: "#475569",
      fontFamily: "manrope",
      fontWeight: "600",
      fontScale: 1,
      textAlign: "left",
      borderStyle: "rounded",
      decorativeShapes: true,
      spacingScale: 1,
      logoPosition: "top-left",
      photoConfig: { shape: "rounded", position: "right", zoom: 1, offsetX: 0, offsetY: 0 },
      signaturePosition: "back-bottom-right",
      qrPosition: "back-bottom-right",
    },
  },
  {
    key: "primary-creative",
    name: "Primary School Creative",
    tagline: "Playful curved wave arcs, friendly badges & bright portrait frame",
    category: "CREATIVE",
    defaultOrientation: "PORTRAIT",
    defaults: {
      templateKey: "primary-creative",
      orientation: "PORTRAIT",
      widthMm: 53.98,
      heightMm: 85.6,
      sides: "FRONT_AND_BACK",
      primaryColorHex: "#0284C7",
      secondaryColorHex: "#2563EB",
      accentColorHex: "#F59E0B",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      mutedTextColorHex: "#475569",
      fontFamily: "manrope",
      fontWeight: "700",
      fontScale: 1,
      textAlign: "center",
      borderStyle: "rounded",
      decorativeShapes: true,
      spacingScale: 1,
      logoPosition: "top-left",
      photoConfig: { shape: "circle", position: "center", zoom: 1, offsetX: 0, offsetY: 0 },
      signaturePosition: "back-bottom-right",
      qrPosition: "back-bottom-right",
    },
  },
  {
    key: "international-school",
    name: "International School",
    tagline: "Passport-inspired credential strip with meridian arc lines",
    category: "MODERN",
    defaultOrientation: "LANDSCAPE",
    defaults: {
      templateKey: "international-school",
      orientation: "LANDSCAPE",
      widthMm: 85.6,
      heightMm: 53.98,
      sides: "FRONT_AND_BACK",
      primaryColorHex: "#1E293B",
      secondaryColorHex: "#0F766E",
      accentColorHex: "#14B8A6",
      backgroundColorHex: "#F8FAFC",
      textColorHex: "#0F172A",
      mutedTextColorHex: "#475569",
      fontFamily: "dm-sans",
      fontWeight: "600",
      fontScale: 1,
      textAlign: "left",
      borderStyle: "thin",
      decorativeShapes: true,
      spacingScale: 1,
      logoPosition: "top-left",
      photoConfig: { shape: "square", position: "left", zoom: 1, offsetX: 0, offsetY: 0 },
      signaturePosition: "back-bottom-right",
      qrPosition: "front-bottom-right",
    },
  },
  {
    key: "executive-horizontal",
    name: "Executive Horizontal",
    tagline: "Vertical dark spine band with rotated credential code & crisp canvas",
    category: "PRESTIGE",
    defaultOrientation: "LANDSCAPE",
    defaults: {
      templateKey: "executive-horizontal",
      orientation: "LANDSCAPE",
      widthMm: 85.6,
      heightMm: 53.98,
      sides: "FRONT_AND_BACK",
      primaryColorHex: "#312E81",
      secondaryColorHex: "#4338CA",
      accentColorHex: "#F59E0B",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#111827",
      mutedTextColorHex: "#4B5563",
      fontFamily: "inter",
      fontWeight: "600",
      fontScale: 1,
      textAlign: "left",
      borderStyle: "thin",
      decorativeShapes: true,
      spacingScale: 1,
      logoPosition: "top-left",
      photoConfig: { shape: "rounded", position: "right", zoom: 1, offsetX: 0, offsetY: 0 },
      signaturePosition: "back-bottom-right",
      qrPosition: "back-bottom-right",
    },
  },
  {
    key: "modern-geometric",
    name: "Modern Geometric",
    tagline: "Faceted prism polygons with bold vertical accent strip",
    category: "CREATIVE",
    defaultOrientation: "PORTRAIT",
    defaults: {
      templateKey: "modern-geometric",
      orientation: "PORTRAIT",
      widthMm: 53.98,
      heightMm: 85.6,
      sides: "FRONT_AND_BACK",
      primaryColorHex: "#4F46E5",
      secondaryColorHex: "#7C3AED",
      accentColorHex: "#EC4899",
      backgroundColorHex: "#FFFFFF",
      textColorHex: "#0F172A",
      mutedTextColorHex: "#475569",
      fontFamily: "dm-sans",
      fontWeight: "700",
      fontScale: 1,
      textAlign: "left",
      borderStyle: "rounded",
      decorativeShapes: true,
      spacingScale: 1,
      logoPosition: "top-left",
      photoConfig: { shape: "rounded", position: "left", zoom: 1, offsetX: 0, offsetY: 0 },
      signaturePosition: "back-bottom-right",
      qrPosition: "back-bottom-right",
    },
  },
] as const;

export function getIdCardPreset(key: IdCardTemplateKey): IdCardTemplatePresetMeta {
  return ID_CARD_TEMPLATE_PRESETS.find((p) => p.key === key) ?? ID_CARD_TEMPLATE_PRESETS[0]!;
}

export function resolveIdCardDesign(
  partial?: Partial<StudentIdCardDesignConfig> | null,
  schoolDefaults?: {
    schoolName?: string;
    primaryColorHex?: string;
    secondaryColorHex?: string;
    accentColorHex?: string;
  },
): StudentIdCardDesignConfig {
  const key = partial?.templateKey ?? "classic-academic";
  const preset = getIdCardPreset(key);
  const orientation = partial?.orientation ?? preset.defaultOrientation;
  const defaultW = orientation === "PORTRAIT" ? 53.98 : 85.6;
  const defaultH = orientation === "PORTRAIT" ? 85.6 : 53.98;
  const widthMm = partial?.widthMm ?? defaultW;
  const heightMm = partial?.heightMm ?? defaultH;

  return {
    ...preset.defaults,
    ...partial,
    templateKey: key,
    orientation,
    widthMm,
    heightMm,
    primaryColorHex: partial?.primaryColorHex ?? schoolDefaults?.primaryColorHex ?? preset.defaults.primaryColorHex,
    secondaryColorHex: partial?.secondaryColorHex ?? schoolDefaults?.secondaryColorHex ?? preset.defaults.secondaryColorHex,
    accentColorHex: partial?.accentColorHex ?? schoolDefaults?.accentColorHex ?? preset.defaults.accentColorHex,
    headerText: partial?.headerText ?? "STUDENT IDENTITY CARD",
    footerText: partial?.footerText ?? "Property of Issuing School. Return to school office if found.",
    backInstructions:
      partial?.backInstructions ??
      "This official student identity card must be carried on campus. If found, please return immediately to the issuing school office.",
    validityLabel: partial?.validityLabel ?? "Valid through academic session",
    visibleFields: partial?.visibleFields?.length
      ? partial.visibleFields
      : [
          "photo",
          "admissionNumber",
          "rollNumber",
          "classSection",
          "academicSession",
          "branchName",
          "validity",
          "schoolContact",
          "signature",
          "qrCode",
        ],
    includeQrCode: partial?.includeQrCode ?? true,
    photoConfig: {
      ...preset.defaults.photoConfig,
      ...(partial?.photoConfig ?? {}),
    },
  };
}

export interface IdCardRenderData {
  cardNumber: string;
  studentName: string;
  admissionNumber: string;
  rollNumber?: string | null;
  className?: string | null;
  sectionName?: string | null;
  classSection?: string | null;
  academicSessionName?: string | null;
  branchName?: string | null;
  schoolName: string;
  schoolCode: string;
  schoolAddress?: string | null;
  schoolPhone?: string | null;
  schoolEmail?: string | null;
  schoolLogoSrc?: string | null;
  studentPhotoSrc?: string | null;
  signatureImageSrc?: string | null;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  qrVerifyUrl?: string | null;
  qrShortCode?: string | null;
  issuedAt: string;
  expiresAt?: string | null;
  isDraftSample?: boolean;
}

function getInitials(name: string): string | null {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const asciiParts = parts.filter((p) => /^[A-Za-z]/.test(p));
  if (asciiParts.length === 0) return null;
  if (asciiParts.length === 1) return asciiParts[0]!.slice(0, 2).toUpperCase();
  return `${asciiParts[0]![0] ?? ""}${asciiParts[asciiParts.length - 1]![0] ?? ""}`.toUpperCase();
}

function addPhotoNodes(
  nodes: DocumentSceneNode[],
  x: number,
  y: number,
  w: number,
  h: number,
  data: IdCardRenderData,
  design: StudentIdCardDesignConfig,
  ringColor: string,
) {
  const shape = design.photoConfig.shape;
  const rx = shape === "rounded" ? Math.min(w, h) * 0.14 : shape === "circle" ? Math.min(w, h) / 2 : 0.4;
  if (data.studentPhotoSrc) {
    nodes.push({
      kind: "rect",
      xMm: x - 0.5,
      yMm: y - 0.5,
      wMm: w + 1,
      hMm: h + 1,
      rxMm: shape === "circle" ? (w + 1) / 2 : rx + 0.4,
      fill: "#FFFFFF",
      stroke: ringColor,
      strokeWidthMm: 0.45,
    });
    nodes.push({
      kind: "image",
      xMm: x,
      yMm: y,
      wMm: w,
      hMm: h,
      src: data.studentPhotoSrc,
      fit: "cover",
      shape,
      rxMm: rx,
      zoom: design.photoConfig.zoom,
      offsetX: design.photoConfig.offsetX,
      offsetY: design.photoConfig.offsetY,
    });
    return;
  }

  // Neutral verified placeholder when no photograph exists (never fabricates a face)
  if (shape === "circle") {
    nodes.push({
      kind: "circle",
      cxMm: x + w / 2,
      cyMm: y + h / 2,
      rMm: Math.min(w, h) / 2,
      fill: "#F1F5F9",
      stroke: ringColor,
      strokeWidthMm: 0.5,
    });
  } else {
    nodes.push({
      kind: "rect",
      xMm: x,
      yMm: y,
      wMm: w,
      hMm: h,
      rxMm: rx,
      fill: "#F1F5F9",
      stroke: ringColor,
      strokeWidthMm: 0.5,
      dashMm: [1.2, 0.9],
    });
  }
  const cx = x + w / 2;
  const headR = Math.min(w, h) * 0.16;
  nodes.push({
    kind: "circle",
    cxMm: cx,
    cyMm: y + h * 0.34,
    rMm: headR,
    fill: "#CBD5E1",
  });
  nodes.push({
    kind: "path",
    d: `M ${(cx - w * 0.28).toFixed(2)},${(y + h * 0.72).toFixed(2)} C ${(cx - w * 0.24).toFixed(2)},${(y + h * 0.53).toFixed(2)} ${(cx + w * 0.24).toFixed(2)},${(y + h * 0.53).toFixed(2)} ${(cx + w * 0.28).toFixed(2)},${(y + h * 0.72).toFixed(2)} Z`,
    fill: "#CBD5E1",
  });
  const initials = getInitials(data.studentName);
  nodes.push({
    kind: "text",
    xMm: x + 0.8,
    yMm: y + h - 3.6,
    wMm: w - 1.6,
    text: initials ? `NO PHOTO · ${initials}` : "NO PHOTO",
    fontPreset: "inter",
    fontSizePt: 4.3,
    fontWeight: "600",
    color: "#64748B",
    align: "center",
  });
}

function addLogoNode(
  nodes: DocumentSceneNode[],
  x: number,
  y: number,
  size: number,
  data: IdCardRenderData,
  fallbackBg: string,
  fallbackFg: string,
) {
  if (data.schoolLogoSrc) {
    nodes.push({
      kind: "rect",
      xMm: x,
      yMm: y,
      wMm: size,
      hMm: size,
      rxMm: 1.4,
      fill: "#FFFFFF",
      fillOpacity: 0.95,
    });
    nodes.push({
      kind: "image",
      xMm: x + 0.5,
      yMm: y + 0.5,
      wMm: size - 1,
      hMm: size - 1,
      src: data.schoolLogoSrc,
      fit: "contain",
      shape: "rounded",
      rxMm: 1,
    });
  } else {
    nodes.push({
      kind: "rect",
      xMm: x,
      yMm: y,
      wMm: size,
      hMm: size,
      rxMm: 1.4,
      fill: fallbackBg,
      stroke: fallbackFg,
      strokeOpacity: 0.3,
      strokeWidthMm: 0.25,
    });
    nodes.push({
      kind: "text",
      xMm: x,
      yMm: y + size * 0.3,
      wMm: size,
      text: getInitials(data.schoolName) ?? "SC",
      fontPreset: "inter",
      fontSizePt: Math.max(5.5, size * 0.9),
      fontWeight: "700",
      color: fallbackFg,
      align: "center",
    });
  }
}

function addOuterBorderNodes(
  nodes: DocumentSceneNode[],
  w: number,
  h: number,
  design: StudentIdCardDesignConfig,
) {
  if (design.borderStyle === "none") return;
  if (design.borderStyle === "double") {
    nodes.push({
      kind: "rect",
      xMm: 0.25,
      yMm: 0.25,
      wMm: w - 0.5,
      hMm: h - 0.5,
      rxMm: 2.2,
      stroke: design.primaryColorHex,
      strokeWidthMm: 0.45,
    });
    nodes.push({
      kind: "rect",
      xMm: 1.35,
      yMm: 1.35,
      wMm: w - 2.7,
      hMm: h - 2.7,
      rxMm: 1.5,
      stroke: design.accentColorHex,
      strokeWidthMm: 0.28,
    });
    return;
  }
  if (design.borderStyle === "accent-bar") {
    nodes.push({
      kind: "rect",
      xMm: 0,
      yMm: 0,
      wMm: 2.4,
      hMm: h,
      fill: design.primaryColorHex,
    });
    nodes.push({
      kind: "rect",
      xMm: 0.2,
      yMm: 0.2,
      wMm: w - 0.4,
      hMm: h - 0.4,
      rxMm: 1.5,
      stroke: "#E2E8F0",
      strokeWidthMm: 0.3,
    });
    return;
  }
  nodes.push({
    kind: "rect",
    xMm: 0.25,
    yMm: 0.25,
    wMm: w - 0.5,
    hMm: h - 0.5,
    rxMm: design.borderStyle === "rounded" ? 2.6 : 1.2,
    stroke: "#CBD5E1",
    strokeWidthMm: 0.3,
  });
}

function addDraftWatermark(nodes: DocumentSceneNode[], w: number, h: number, active?: boolean) {
  if (!active) return;
  nodes.push({
    kind: "text",
    xMm: 4,
    yMm: h / 2 - 4,
    wMm: w - 8,
    hMm: 8,
    text: "SAMPLE DRAFT",
    fontPreset: "inter",
    fontSizePt: w > h ? 15 : 12,
    fontWeight: "700",
    color: "#DC2626",
    opacity: 0.16,
    align: "center",
    rotateDeg: -24,
  });
}

function collectVisibleFieldsList(data: IdCardRenderData, design: StudentIdCardDesignConfig) {
  const show = new Set<string>(design.visibleFields);
  const rows: Array<{ label: string; value: string }> = [];
  if (show.has("admissionNumber")) {
    rows.push({ label: "ADM NO", value: data.admissionNumber || "Pending" });
  }
  if (show.has("classSection")) {
    const cs =
      data.classSection ||
      (data.className ? `${data.className}${data.sectionName ? ` · ${data.sectionName}` : ""}` : "Pending Placement");
    rows.push({ label: "CLASS", value: cs });
  }
  if (show.has("rollNumber") && data.rollNumber) {
    rows.push({ label: "ROLL NO", value: data.rollNumber });
  }
  if (show.has("academicSession")) {
    rows.push({ label: "SESSION", value: data.academicSessionName ?? "Active" });
  }
  if (show.has("branchName") && data.branchName) {
    rows.push({ label: "CAMPUS", value: data.branchName });
  }
  if (show.has("validity") && data.expiresAt) {
    rows.push({ label: "VALID TILL", value: data.expiresAt });
  }
  return rows;
}

function addPortraitTemplateDecor(
  nodes: DocumentSceneNode[],
  gradients: SceneLinearGradient[],
  w: number,
  h: number,
  data: IdCardRenderData,
  design: StudentIdCardDesignConfig,
) {
  gradients.push({
    id: "hdrGrad",
    x1Pct: 0,
    y1Pct: 0,
    x2Pct: 100,
    y2Pct: 100,
    stops: [
      { offsetPct: 0, color: design.primaryColorHex },
      { offsetPct: 100, color: design.secondaryColorHex },
    ],
  });

  switch (design.templateKey) {
    case "navy-gold": {
      nodes.push({ kind: "rect", xMm: 0, yMm: 0, wMm: w, hMm: 16.5, fillGradientId: "hdrGrad" });
      nodes.push({ kind: "rect", xMm: 0, yMm: 16.5, wMm: w, hMm: 1.1, fill: design.accentColorHex });
      nodes.push({ kind: "rect", xMm: 0, yMm: h - 6.5, wMm: w, hMm: 6.5, fill: design.primaryColorHex });
      nodes.push({ kind: "rect", xMm: 0, yMm: h - 7.3, wMm: w, hMm: 0.8, fill: design.accentColorHex });
      if (design.decorativeShapes) {
        nodes.push({ kind: "circle", cxMm: w - 6, cyMm: 5, rMm: 10, fill: "#FFFFFF", fillOpacity: 0.06 });
      }
      break;
    }
    case "heritage-burgundy": {
      nodes.push({ kind: "rect", xMm: 0, yMm: 0, wMm: w, hMm: 18, fill: design.primaryColorHex });
      if (design.decorativeShapes) {
        nodes.push({
          kind: "polygon",
          pointsMm: [[0, 18], [w, 18], [w / 2, 23]],
          fill: design.primaryColorHex,
        });
        nodes.push({ kind: "line", x1Mm: 4, y1Mm: 17.5, x2Mm: w - 4, y2Mm: 17.5, stroke: design.accentColorHex, strokeWidthMm: 0.4 });
      }
      nodes.push({ kind: "rect", xMm: 0, yMm: h - 6, wMm: w, hMm: 6, fill: design.primaryColorHex });
      break;
    }
    case "primary-creative": {
      nodes.push({
        kind: "path",
        d: `M 0,0 L ${w},0 L ${w},17 Q ${w * 0.72},22 ${w * 0.45},18 Q ${w * 0.2},14 0,20 Z`,
        fill: design.primaryColorHex,
      });
      if (design.decorativeShapes) {
        nodes.push({ kind: "circle", cxMm: w - 5, cyMm: 6, rMm: 6.5, fill: design.accentColorHex, fillOpacity: 0.25 });
        nodes.push({ kind: "circle", cxMm: 6, cyMm: 18, rMm: 3.5, fill: design.accentColorHex, fillOpacity: 0.4 });
      }
      nodes.push({
        kind: "path",
        d: `M 0,${h - 5.5} Q ${w * 0.35},${h - 9.5} ${w},${h - 5.5} L ${w},${h} L 0,${h} Z`,
        fill: design.accentColorHex,
        fillOpacity: 0.9,
      });
      break;
    }
    case "modern-geometric": {
      nodes.push({ kind: "rect", xMm: 0, yMm: 0, wMm: w, hMm: 17, fillGradientId: "hdrGrad" });
      if (design.decorativeShapes) {
        nodes.push({
          kind: "polygon",
          pointsMm: [[0, 0], [w * 0.65, 0], [w * 0.35, 17], [0, 17]],
          fill: "#FFFFFF",
          fillOpacity: 0.1,
        });
        nodes.push({
          kind: "polygon",
          pointsMm: [[w * 0.65, 17], [w, 9], [w, 17]],
          fill: design.accentColorHex,
          fillOpacity: 0.85,
        });
      }
      nodes.push({ kind: "rect", xMm: 0, yMm: h - 5.2, wMm: w, hMm: 5.2, fill: design.primaryColorHex });
      break;
    }
    default: {
      // classic-academic and portrait fallbacks for other presets
      nodes.push({ kind: "rect", xMm: 0, yMm: 0, wMm: w, hMm: 17.5, fillGradientId: "hdrGrad" });
      if (design.decorativeShapes) {
        nodes.push({ kind: "circle", cxMm: w - 4, cyMm: 14, rMm: 11, fill: "#FFFFFF", fillOpacity: 0.08 });
        nodes.push({ kind: "circle", cxMm: 6, cyMm: 4, rMm: 7, fill: "#FFFFFF", fillOpacity: 0.07 });
      }
      nodes.push({ kind: "rect", xMm: 0, yMm: 17.5, wMm: w, hMm: 0.9, fill: design.accentColorHex });
      nodes.push({ kind: "rect", xMm: 0, yMm: h - 5.6, wMm: w, hMm: 5.6, fill: design.primaryColorHex });
      break;
    }
  }

  // Logo + school header text inside top 17mm band
  const logoSize = 8.2;
  const logoX =
    design.logoPosition === "top-right" ? w - logoSize - 3.2 : design.logoPosition === "top-center" ? (w - logoSize) / 2 : 3.2;
  const logoY = design.logoPosition === "top-center" ? 2.2 : 3.8;
  addLogoNode(nodes, logoX, logoY, logoSize, data, "#FFFFFF", design.primaryColorHex);

  const hdrTextX = design.logoPosition === "top-left" ? 13 : design.logoPosition === "top-right" ? 3.2 : 3.2;
  const hdrTextW = design.logoPosition === "top-center" ? w - 6.4 : w - 16.5;
  const hdrY = design.logoPosition === "top-center" ? 11.2 : 3.8;
  const hdrAlign = design.logoPosition === "top-center" ? "center" : "left";

  nodes.push({
    kind: "text",
    xMm: hdrTextX,
    yMm: hdrY,
    wMm: hdrTextW,
    text: data.schoolName,
    fontPreset: design.fontFamily,
    fontSizePt: 7.4 * design.fontScale,
    fontWeight: "700",
    color: "#FFFFFF",
    align: hdrAlign,
    maxLines: 2,
    uppercase: true,
    lineHeight: 1.12,
  });
  if (design.logoPosition !== "top-center") {
    nodes.push({
      kind: "text",
      xMm: hdrTextX,
      yMm: hdrY + 8.6,
      wMm: hdrTextW,
      text: design.headerText,
      fontPreset: design.fontFamily,
      fontSizePt: 4.9 * design.fontScale,
      fontWeight: "600",
      color: "#FFFFFF",
      opacity: 0.88,
      align: hdrAlign,
      maxLines: 1,
      uppercase: true,
      letterSpacingEm: 0.08,
    });
  }
}

function addLandscapeTemplateDecor(
  nodes: DocumentSceneNode[],
  gradients: SceneLinearGradient[],
  w: number,
  h: number,
  data: IdCardRenderData,
  design: StudentIdCardDesignConfig,
) {
  gradients.push({
    id: "hdrGrad",
    x1Pct: 0,
    y1Pct: 0,
    x2Pct: 100,
    y2Pct: 100,
    stops: [
      { offsetPct: 0, color: design.primaryColorHex },
      { offsetPct: 100, color: design.secondaryColorHex },
    ],
  });

  if (design.templateKey === "modern-cobalt") {
    nodes.push({
      kind: "polygon",
      pointsMm: [[0, 0], [32, 0], [24.5, h], [0, h]],
      fillGradientId: "hdrGrad",
    });
    if (design.decorativeShapes) {
      nodes.push({
        kind: "polygon",
        pointsMm: [[32, 0], [34.2, 0], [26.7, h], [24.5, h]],
        fill: design.accentColorHex,
      });
    }
    nodes.push({ kind: "rect", xMm: 0, yMm: h - 4.8, wMm: w, hMm: 4.8, fill: design.primaryColorHex, fillOpacity: 0.08 });
    return;
  }

  if (design.templateKey === "minimal-white") {
    nodes.push({ kind: "line", x1Mm: 5.5, y1Mm: 12.2, x2Mm: w - 4, y2Mm: 12.2, stroke: "#E2E8F0", strokeWidthMm: 0.3 });
    nodes.push({ kind: "line", x1Mm: 5.5, y1Mm: h - 7.5, x2Mm: w - 4, y2Mm: h - 7.5, stroke: "#E2E8F0", strokeWidthMm: 0.3 });
    return;
  }

  if (design.templateKey === "executive-horizontal") {
    nodes.push({ kind: "rect", xMm: 0, yMm: 0, wMm: 11.5, hMm: h, fillGradientId: "hdrGrad" });
    nodes.push({ kind: "rect", xMm: 11.5, yMm: 0, wMm: 1, hMm: h, fill: design.accentColorHex });
    nodes.push({
      kind: "text",
      xMm: -13,
      yMm: h / 2 - 2.5,
      wMm: 37.5,
      hMm: 5,
      text: `STUDENT ID · ${data.academicSessionName ?? data.schoolCode}`,
      fontPreset: design.fontFamily,
      fontSizePt: 5.3,
      fontWeight: "700",
      color: "#FFFFFF",
      align: "center",
      uppercase: true,
      rotateDeg: -90,
      letterSpacingEm: 0.1,
    });
    nodes.push({ kind: "line", x1Mm: 15, y1Mm: 13.5, x2Mm: w - 4, y2Mm: 13.5, stroke: "#E2E8F0", strokeWidthMm: 0.3 });
    return;
  }

  if (design.templateKey === "international-school") {
    nodes.push({ kind: "rect", xMm: 0, yMm: 0, wMm: w, hMm: 12.2, fillGradientId: "hdrGrad" });
    if (design.decorativeShapes) {
      nodes.push({ kind: "circle", cxMm: w - 12, cyMm: h * 0.56, rMm: 17, stroke: design.secondaryColorHex, strokeOpacity: 0.08, strokeWidthMm: 0.35 });
      nodes.push({ kind: "circle", cxMm: w - 12, cyMm: h * 0.56, rMm: 11.5, stroke: design.secondaryColorHex, strokeOpacity: 0.08, strokeWidthMm: 0.35 });
    }
    nodes.push({ kind: "rect", xMm: 0, yMm: h - 5.2, wMm: w, hMm: 5.2, fill: design.primaryColorHex });
    return;
  }

  if (design.templateKey === "emerald-academy") {
    nodes.push({
      kind: "path",
      d: `M 0,0 L ${w},0 L ${w},11.5 L 54,11.5 L 47,14.5 L 0,14.5 Z`,
      fillGradientId: "hdrGrad",
    });
    nodes.push({ kind: "rect", xMm: 0, yMm: h - 4.8, wMm: w, hMm: 4.8, fill: design.primaryColorHex });
    return;
  }

  // Generic landscape header for portrait-native presets when switched to landscape
  nodes.push({ kind: "rect", xMm: 0, yMm: 0, wMm: w, hMm: 12.6, fillGradientId: "hdrGrad" });
  nodes.push({ kind: "rect", xMm: 0, yMm: 12.6, wMm: w, hMm: 0.8, fill: design.accentColorHex });
  nodes.push({ kind: "rect", xMm: 0, yMm: h - 4.8, wMm: w, hMm: 4.8, fill: design.primaryColorHex });
}

export function buildIdCardFrontScene(
  data: IdCardRenderData,
  rawDesign?: Partial<StudentIdCardDesignConfig> | null,
): DocumentScene {
  const design = resolveIdCardDesign(rawDesign, { schoolName: data.schoolName });
  const w = design.widthMm;
  const h = design.heightMm;
  const isPortrait = w < h;
  const show = new Set<string>(design.visibleFields);
  const gradients: SceneLinearGradient[] = [];
  const nodes: DocumentSceneNode[] = [
    { kind: "rect", xMm: 0, yMm: 0, wMm: w, hMm: h, fill: design.backgroundColorHex },
  ];

  const fields = collectVisibleFieldsList(data, design);
  const sp = design.spacingScale;

  if (isPortrait) {
    addPortraitTemplateDecor(nodes, gradients, w, h, data, design);

    const showPhoto = show.has("photo");
    const photoW = design.templateKey === "modern-geometric" ? 17.5 : 20.5;
    const photoH = design.templateKey === "navy-gold" || design.templateKey === "primary-creative" ? photoW : 24;
    const photoY = 20.5;

    let textStartY = photoY;
    if (showPhoto) {
      if (design.templateKey === "modern-geometric") {
        addPhotoNodes(nodes, 3.6, photoY, photoW, photoH, data, design, design.accentColorHex);
        // Side card badge next to photo
        nodes.push({
          kind: "rect",
          xMm: 23,
          yMm: photoY,
          wMm: w - 26.5,
          hMm: photoH,
          rxMm: 1.5,
          fill: "#F8FAFC",
          stroke: "#E2E8F0",
          strokeWidthMm: 0.25,
        });
        nodes.push({
          kind: "text",
          xMm: 24.4,
          yMm: photoY + 2.5,
          wMm: w - 29.2,
          text: "CARD NO",
          fontPreset: design.fontFamily,
          fontSizePt: 4.5,
          fontWeight: "700",
          color: design.mutedTextColorHex,
        });
        nodes.push({
          kind: "text",
          xMm: 24.4,
          yMm: photoY + 5.8,
          wMm: w - 29.2,
          text: data.cardNumber,
          fontPreset: design.fontFamily,
          fontSizePt: 5.8,
          fontWeight: "700",
          color: design.primaryColorHex,
          maxLines: 2,
        });
        nodes.push({
          kind: "text",
          xMm: 24.4,
          yMm: photoY + 13.8,
          wMm: w - 29.2,
          text: "SESSION",
          fontPreset: design.fontFamily,
          fontSizePt: 4.5,
          fontWeight: "700",
          color: design.mutedTextColorHex,
        });
        nodes.push({
          kind: "text",
          xMm: 24.4,
          yMm: photoY + 17,
          wMm: w - 29.2,
          text: data.academicSessionName ?? "Active",
          fontPreset: design.fontFamily,
          fontSizePt: 5.6,
          fontWeight: "600",
          color: design.textColorHex,
          maxLines: 1,
        });
        textStartY = photoY + photoH + 2.4;
      } else {
        const photoX =
          design.photoConfig.position === "left"
            ? 4
            : design.photoConfig.position === "right"
              ? w - photoW - 4
              : (w - photoW) / 2;
        addPhotoNodes(nodes, photoX, photoY, photoW, photoH, data, design, design.accentColorHex);
        textStartY = photoY + photoH + (design.templateKey === "heritage-burgundy" ? 3.4 : 2.8) * sp;
      }
    }

    const bodyX = 3.8;
    const bodyW = w - 7.6;
    const nameLines = wrapTextToLines(data.studentName, bodyW, 8.8 * design.fontScale, design.fontFamily, 2);
    nodes.push({
      kind: "text",
      xMm: bodyX,
      yMm: textStartY,
      wMm: bodyW,
      text: data.studentName,
      fontPreset: design.fontFamily,
      fontSizePt: 8.8 * design.fontScale,
      fontWeight: "700",
      color: design.textColorHex,
      align: design.textAlign,
      maxLines: 2,
      lineHeight: 1.15,
    });
    let cursorY = textStartY + Math.max(1, nameLines.length) * 3.8 + 0.8;

    // Divider pill
    nodes.push({
      kind: "line",
      x1Mm: bodyX + 4,
      y1Mm: cursorY,
      x2Mm: w - bodyX - 4,
      y2Mm: cursorY,
      stroke: design.accentColorHex,
      strokeWidthMm: 0.35,
      strokeOpacity: 0.65,
    });
    cursorY += 1.8;

    const qrOnFront = design.includeQrCode && show.has("qrCode") && design.qrPosition === "front-bottom-right";
    const fieldW = qrOnFront ? bodyW - 14.5 : bodyW;
    const maxY = h - 9.2;

    for (const item of fields.slice(0, 5)) {
      if (cursorY + 3.4 > maxY) break;
      nodes.push({
        kind: "text",
        xMm: bodyX,
        yMm: cursorY,
        wMm: 15,
        text: item.label,
        fontPreset: design.fontFamily,
        fontSizePt: 5.0 * design.fontScale,
        fontWeight: "700",
        color: design.mutedTextColorHex,
        align: "left",
      });
      nodes.push({
        kind: "text",
        xMm: bodyX + 15.5,
        yMm: cursorY,
        wMm: Math.max(16, fieldW - 15.5),
        text: item.value,
        fontPreset: design.fontFamily,
        fontSizePt: 5.6 * design.fontScale,
        fontWeight: design.fontWeight,
        color: design.textColorHex,
        align: "left",
        maxLines: 1,
      });
      cursorY += 3.55 * sp;
    }

    if (qrOnFront && data.qrVerifyUrl) {
      addQrBlock(nodes, w - 16, h - 20.8, 12.5, data.qrVerifyUrl, data.qrShortCode, design);
    }

    if (show.has("signature") && (design.signaturePosition === "bottom-left" || design.signaturePosition === "bottom-right")) {
      const sigX = design.signaturePosition === "bottom-left" ? 3.8 : w - 21;
      addSignatureStrip(nodes, sigX, h - 13.5, 17, data, design);
    }

    nodes.push({
      kind: "text",
      xMm: 3,
      yMm: h - 4.1,
      wMm: w - 6,
      text: `${data.cardNumber}${data.isDraftSample ? " · SAMPLE" : ""}`,
      fontPreset: design.fontFamily,
      fontSizePt: 5.2,
      fontWeight: "700",
      color: design.templateKey === "primary-creative" ? "#0F172A" : "#FFFFFF",
      align: "center",
      letterSpacingEm: 0.06,
    });
  } else {
    // LANDSCAPE (85.60 x 53.98 mm default)
    addLandscapeTemplateDecor(nodes, gradients, w, h, data, design);

    const leftSpineOffset = design.templateKey === "executive-horizontal" ? 13.5 : design.borderStyle === "accent-bar" ? 4.2 : 3.2;
    const isLightHeader = design.templateKey === "minimal-white" || design.templateKey === "executive-horizontal" || design.templateKey === "modern-cobalt";

    if (design.templateKey === "modern-cobalt") {
      // School branding inside diagonal cobalt left wing + top right header
      addLogoNode(nodes, 4.2, 3.6, 8.2, data, "#FFFFFF", design.primaryColorHex);
      nodes.push({
        kind: "text",
        xMm: 35,
        yMm: 3.4,
        wMm: w - 38.5,
        text: data.schoolName,
        fontPreset: design.fontFamily,
        fontSizePt: 7.5 * design.fontScale,
        fontWeight: "700",
        color: design.primaryColorHex,
        align: "left",
        maxLines: 1,
        uppercase: true,
      });
      nodes.push({
        kind: "text",
        xMm: 35,
        yMm: 7.4,
        wMm: w - 38.5,
        text: design.headerText,
        fontPreset: design.fontFamily,
        fontSizePt: 5.0 * design.fontScale,
        fontWeight: "600",
        color: design.mutedTextColorHex,
        align: "left",
        uppercase: true,
        letterSpacingEm: 0.08,
      });
    } else {
      const hdrTextColor = isLightHeader ? design.textColorHex : "#FFFFFF";
      const hdrSubColor = isLightHeader ? design.mutedTextColorHex : "#FFFFFF";
      const logoSize = 8.0;
      const lx = design.logoPosition === "top-right" ? w - logoSize - 3.2 : leftSpineOffset;
      addLogoNode(nodes, lx, 2.3, logoSize, data, "#FFFFFF", design.primaryColorHex);
      const tx = design.logoPosition === "top-right" ? leftSpineOffset : lx + logoSize + 2.4;
      const tw = w - leftSpineOffset - logoSize - 6.5;
      nodes.push({
        kind: "text",
        xMm: tx,
        yMm: 2.6,
        wMm: tw,
        text: data.schoolName,
        fontPreset: design.fontFamily,
        fontSizePt: 7.3 * design.fontScale,
        fontWeight: "700",
        color: hdrTextColor,
        align: design.logoPosition === "top-center" ? "center" : "left",
        maxLines: 1,
        uppercase: true,
      });
      nodes.push({
        kind: "text",
        xMm: tx,
        yMm: 6.8,
        wMm: tw,
        text: design.headerText,
        fontPreset: design.fontFamily,
        fontSizePt: 4.9 * design.fontScale,
        fontWeight: "600",
        color: hdrSubColor,
        opacity: isLightHeader ? 1 : 0.85,
        align: design.logoPosition === "top-center" ? "center" : "left",
        uppercase: true,
        letterSpacingEm: 0.08,
      });
    }

    const showPhoto = show.has("photo");
    const photoOnRight =
      design.photoConfig.position === "right" ||
      ((design.templateKey === "emerald-academy" || design.templateKey === "executive-horizontal") &&
        design.photoConfig.position !== "left");
    const photoW = 19.5;
    const photoH = 24.5;
    const photoX =
      design.templateKey === "modern-cobalt"
        ? 4.6
        : photoOnRight
          ? w - photoW - 3.8
          : leftSpineOffset;
    const photoY = design.templateKey === "modern-cobalt" ? 15.8 : 15.2;

    if (showPhoto) {
      addPhotoNodes(nodes, photoX, photoY, photoW, photoH, data, design, design.accentColorHex);
    }

    const infoX =
      design.templateKey === "modern-cobalt"
        ? 35
        : !showPhoto
          ? leftSpineOffset
          : photoOnRight
            ? leftSpineOffset
            : photoX + photoW + 3.4;
    const qrOnFront = design.includeQrCode && show.has("qrCode") && design.qrPosition === "front-bottom-right";
    const rightBound = photoOnRight && showPhoto ? photoX - 3 : qrOnFront ? w - 18.5 : w - 3.5;
    const infoW = Math.max(24, rightBound - infoX);

    const nameY = design.templateKey === "modern-cobalt" ? 13.5 : 15.2;
    const nameLines = wrapTextToLines(data.studentName, infoW, 8.8 * design.fontScale, design.fontFamily, 2);
    nodes.push({
      kind: "text",
      xMm: infoX,
      yMm: nameY,
      wMm: infoW,
      text: data.studentName,
      fontPreset: design.fontFamily,
      fontSizePt: 8.8 * design.fontScale,
      fontWeight: "700",
      color: design.textColorHex,
      align: design.textAlign === "right" ? "right" : "left",
      maxLines: 2,
      lineHeight: 1.12,
    });

    let fieldY = nameY + Math.max(1, nameLines.length) * 3.8 + 1.4;
    const fieldLimitY = h - 7.5;
    for (const item of fields.slice(0, 5)) {
      if (fieldY + 3.2 > fieldLimitY) break;
      nodes.push({
        kind: "text",
        xMm: infoX,
        yMm: fieldY,
        wMm: 14.5,
        text: item.label,
        fontPreset: design.fontFamily,
        fontSizePt: 4.8 * design.fontScale,
        fontWeight: "700",
        color: design.mutedTextColorHex,
      });
      nodes.push({
        kind: "text",
        xMm: infoX + 14.8,
        yMm: fieldY,
        wMm: Math.max(14, infoW - 14.8),
        text: item.value,
        fontPreset: design.fontFamily,
        fontSizePt: 5.5 * design.fontScale,
        fontWeight: design.fontWeight,
        color: design.textColorHex,
        maxLines: 1,
      });
      fieldY += 3.55 * sp;
    }

    if (qrOnFront && data.qrVerifyUrl && !photoOnRight) {
      addQrBlock(nodes, w - 16.0, h - 22.0, 12.2, data.qrVerifyUrl, data.qrShortCode, design);
    } else if (qrOnFront && data.qrVerifyUrl && photoOnRight) {
      addQrBlock(nodes, photoX + (photoW - 11.5) / 2, photoY + photoH + 1.2, 11.5, data.qrVerifyUrl, null, design);
    }

    if (show.has("signature") && (design.signaturePosition === "bottom-left" || design.signaturePosition === "bottom-right")) {
      const sigX = design.signaturePosition === "bottom-left" ? leftSpineOffset : w - 21;
      addSignatureStrip(nodes, sigX, h - 13, 17, data, design);
    }

    const footerIsDarkBg =
      design.templateKey !== "modern-cobalt" &&
      design.templateKey !== "minimal-white" &&
      design.templateKey !== "executive-horizontal";
    const footerTextX = design.templateKey === "modern-cobalt" ? 28.5 : leftSpineOffset;
    nodes.push({
      kind: "text",
      xMm: footerTextX,
      yMm: h - 3.6,
      wMm: w - footerTextX - 3.5,
      text: `${data.cardNumber}  ·  ${data.schoolCode}${data.isDraftSample ? "  ·  SAMPLE" : ""}`,
      fontPreset: design.fontFamily,
      fontSizePt: 4.9,
      fontWeight: "600",
      color: footerIsDarkBg ? "#FFFFFF" : design.mutedTextColorHex,
      align: "left",
    });
  }

  addOuterBorderNodes(nodes, w, h, design);
  addDraftWatermark(nodes, w, h, data.isDraftSample || design.showDraftWatermark);

  return { widthMm: w, heightMm: h, gradients, clips: [], nodes };
}

function addQrBlock(
  nodes: DocumentSceneNode[],
  x: number,
  y: number,
  size: number,
  payload: string,
  shortCode: string | null | undefined,
  design: StudentIdCardDesignConfig,
) {
  nodes.push({
    kind: "rect",
    xMm: x - 0.5,
    yMm: y - 0.5,
    wMm: size + 1,
    hMm: size + 1,
    rxMm: 1,
    fill: "#FFFFFF",
    stroke: "#CBD5E1",
    strokeWidthMm: 0.25,
  });
  nodes.push({
    kind: "qr",
    xMm: x,
    yMm: y,
    sizeMm: size,
    payload,
    fgColor: "#0F172A",
    bgColor: "#FFFFFF",
    quietZoneModules: 2,
  });
  if (shortCode) {
    nodes.push({
      kind: "text",
      xMm: x - 2,
      yMm: y + size + 1.1,
      wMm: size + 4,
      text: shortCode,
      fontPreset: design.fontFamily,
      fontSizePt: 4.2,
      fontWeight: "600",
      color: design.mutedTextColorHex,
      align: "center",
      maxLines: 1,
    });
  }
}

function addSignatureStrip(
  nodes: DocumentSceneNode[],
  x: number,
  y: number,
  w: number,
  data: IdCardRenderData,
  design: StudentIdCardDesignConfig,
) {
  if (data.signatureImageSrc) {
    nodes.push({
      kind: "image",
      xMm: x + 1,
      yMm: y,
      wMm: w - 2,
      hMm: 5.2,
      src: data.signatureImageSrc,
      fit: "contain",
      shape: "rect",
    });
  }
  nodes.push({
    kind: "line",
    x1Mm: x,
    y1Mm: y + 5.6,
    x2Mm: x + w,
    y2Mm: y + 5.6,
    stroke: design.mutedTextColorHex,
    strokeWidthMm: 0.25,
  });
  nodes.push({
    kind: "text",
    xMm: x,
    yMm: y + 6.2,
    wMm: w,
    text: data.signatoryName || data.signatoryTitle || "Authorized Signatory",
    fontPreset: design.fontFamily,
    fontSizePt: 4.3,
    fontWeight: "700",
    color: design.textColorHex,
    align: "center",
    maxLines: 1,
  });
  if (data.signatoryName && data.signatoryTitle) {
    nodes.push({
      kind: "text",
      xMm: x,
      yMm: y + 8.1,
      wMm: w,
      text: data.signatoryTitle,
      fontPreset: design.fontFamily,
      fontSizePt: 3.8,
      fontWeight: "400",
      color: design.mutedTextColorHex,
      align: "center",
      maxLines: 1,
    });
  }
}

export function buildIdCardBackScene(
  data: IdCardRenderData,
  rawDesign?: Partial<StudentIdCardDesignConfig> | null,
): DocumentScene {
  const design = resolveIdCardDesign(rawDesign, { schoolName: data.schoolName });
  const w = design.widthMm;
  const h = design.heightMm;
  const isPortrait = w < h;
  const show = new Set<string>(design.visibleFields);
  const gradients: SceneLinearGradient[] = [
    {
      id: "backHdr",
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
    { kind: "rect", xMm: 0, yMm: 0, wMm: w, hMm: isPortrait ? 12 : 10, fillGradientId: "backHdr" },
    { kind: "rect", xMm: 0, yMm: isPortrait ? 12 : 10, wMm: w, hMm: 0.7, fill: design.accentColorHex },
    {
      kind: "text",
      xMm: 3.5,
      yMm: isPortrait ? 3.5 : 2.8,
      wMm: w - 7,
      text: data.schoolName,
      fontPreset: design.fontFamily,
      fontSizePt: 6.8 * design.fontScale,
      fontWeight: "700",
      color: "#FFFFFF",
      align: "center",
      maxLines: 1,
      uppercase: true,
    },
    {
      kind: "text",
      xMm: 3.5,
      yMm: isPortrait ? 7.6 : 6.2,
      wMm: w - 7,
      text: `STUDENT CREDENTIAL · ${data.cardNumber}`,
      fontPreset: design.fontFamily,
      fontSizePt: 4.5,
      fontWeight: "600",
      color: "#FFFFFF",
      opacity: 0.85,
      align: "center",
      uppercase: true,
    },
  ];

  let y = isPortrait ? 15.5 : 13.5;
  const padX = 4.2;
  const contentW = w - padX * 2;

  if (show.has("schoolContact")) {
    nodes.push({
      kind: "text",
      xMm: padX,
      yMm: y,
      wMm: contentW,
      text: "CAMPUS OFFICE CONTACT",
      fontPreset: design.fontFamily,
      fontSizePt: 4.8,
      fontWeight: "700",
      color: design.primaryColorHex,
      letterSpacingEm: 0.08,
    });
    y += 3;
    const contactLines = [
      data.branchName ? `Branch: ${data.branchName}` : null,
      data.schoolAddress || null,
      data.schoolPhone ? `Tel: ${data.schoolPhone}` : null,
      data.schoolEmail ? `Email: ${data.schoolEmail}` : null,
    ].filter((v): v is string => Boolean(v));
    const contactText = contactLines.length > 0 ? contactLines.join(" · ") : `${data.schoolName} (${data.schoolCode})`;
    const wrapped = wrapTextToLines(contactText, contentW, 5.2 * design.fontScale, design.fontFamily, 3);
    nodes.push({
      kind: "text",
      xMm: padX,
      yMm: y,
      wMm: contentW,
      text: contactText,
      fontPreset: design.fontFamily,
      fontSizePt: 5.2 * design.fontScale,
      fontWeight: "400",
      color: design.textColorHex,
      maxLines: 3,
      lineHeight: 1.25,
    });
    y += Math.max(1, wrapped.length) * 2.5 + 2.4;
  }

  // Return-if-found notice box
  const boxH = isPortrait ? 18 : 13.5;
  const boxW = isPortrait ? contentW : contentW - 22;
  nodes.push({
    kind: "rect",
    xMm: padX,
    yMm: y,
    wMm: boxW,
    hMm: boxH,
    rxMm: 1.2,
    fill: "#F8FAFC",
    stroke: "#E2E8F0",
    strokeWidthMm: 0.25,
  });
  nodes.push({
    kind: "text",
    xMm: padX + 2.2,
    yMm: y + 1.8,
    wMm: boxW - 4.4,
    text: "RETURN INSTRUCTIONS",
    fontPreset: design.fontFamily,
    fontSizePt: 4.4,
    fontWeight: "700",
    color: design.mutedTextColorHex,
    letterSpacingEm: 0.06,
  });
  nodes.push({
    kind: "text",
    xMm: padX + 2.2,
    yMm: y + 4.5,
    wMm: boxW - 4.4,
    text: design.backInstructions,
    fontPreset: design.fontFamily,
    fontSizePt: 4.5 * design.fontScale,
    fontWeight: "400",
    color: design.textColorHex,
    maxLines: isPortrait ? 4 : 3,
    lineHeight: 1.26,
  });

  // QR on back
  const showQr = design.includeQrCode && show.has("qrCode") && design.qrPosition !== "front-bottom-right" && Boolean(data.qrVerifyUrl);
  if (showQr && data.qrVerifyUrl) {
    const qrSize = isPortrait ? 16 : 15;
    const qrX =
      design.qrPosition === "back-center"
        ? (w - qrSize) / 2
        : w - qrSize - padX;
    const qrY = isPortrait ? h - qrSize - 11.5 : h - qrSize - 10.2;
    addQrBlock(nodes, qrX, qrY, qrSize, data.qrVerifyUrl, data.qrShortCode, design);
  }

  // Authorized Signature on back
  if (show.has("signature")) {
    const sigX =
      design.signaturePosition === "back-bottom-left" || design.signaturePosition === "bottom-left"
        ? padX
        : showQr && design.qrPosition !== "back-center"
          ? padX
          : w - 24;
    addSignatureStrip(nodes, sigX, h - 18.5, 22, data, design);
  }

  // Footer strip
  nodes.push({ kind: "rect", xMm: 0, yMm: h - 5.2, wMm: w, hMm: 5.2, fill: design.primaryColorHex });
  nodes.push({
    kind: "text",
    xMm: 2.5,
    yMm: h - 3.7,
    wMm: w - 5,
    text: `${isPortrait ? "Valid" : design.validityLabel}${data.expiresAt ? `: ${data.expiresAt}` : ""} · Issued ${data.issuedAt}`,
    fontPreset: design.fontFamily,
    fontSizePt: isPortrait ? 4.0 : 4.4,
    fontWeight: "600",
    color: "#FFFFFF",
    align: "center",
    maxLines: 1,
  });

  addOuterBorderNodes(nodes, w, h, design);
  addDraftWatermark(nodes, w, h, data.isDraftSample || design.showDraftWatermark);
  return { widthMm: w, heightMm: h, gradients, clips: [], nodes };
}

export function buildIdCardScenes(
  data: IdCardRenderData,
  rawDesign?: Partial<StudentIdCardDesignConfig> | null,
): { front: DocumentScene; back: DocumentScene; design: StudentIdCardDesignConfig } {
  const design = resolveIdCardDesign(rawDesign, { schoolName: data.schoolName });
  return {
    front: buildIdCardFrontScene(data, design),
    back: buildIdCardBackScene(data, design),
    design,
  };
}
