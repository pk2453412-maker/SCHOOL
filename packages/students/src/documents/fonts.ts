import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type PDFDocument from "pdfkit";
import type { DocumentFontPresetKey } from "../types/index";

export interface StudioFontAssetSpec {
  pdfName: string;
  fileName: string;
  cssFamily: string;
}

export const STUDIO_PDF_FONT_ASSETS: readonly StudioFontAssetSpec[] = [
  { pdfName: "StudioInter-Regular", fileName: "Inter-Regular.ttf", cssFamily: "Inter" },
  { pdfName: "StudioInter-SemiBold", fileName: "Inter-SemiBold.ttf", cssFamily: "Inter" },
  { pdfName: "StudioInter-Bold", fileName: "Inter-Bold.ttf", cssFamily: "Inter" },
  { pdfName: "StudioManrope-Regular", fileName: "Manrope-Regular.ttf", cssFamily: "Manrope" },
  { pdfName: "StudioManrope-SemiBold", fileName: "Manrope-SemiBold.ttf", cssFamily: "Manrope" },
  { pdfName: "StudioManrope-Bold", fileName: "Manrope-Bold.ttf", cssFamily: "Manrope" },
  { pdfName: "StudioDMSans-Regular", fileName: "DMSans-Regular.ttf", cssFamily: "DM Sans" },
  { pdfName: "StudioDMSans-SemiBold", fileName: "DMSans-SemiBold.ttf", cssFamily: "DM Sans" },
  { pdfName: "StudioDMSans-Bold", fileName: "DMSans-Bold.ttf", cssFamily: "DM Sans" },
  { pdfName: "StudioPlayfair-Regular", fileName: "PlayfairDisplay-Regular.ttf", cssFamily: "Playfair Display" },
  { pdfName: "StudioPlayfair-Bold", fileName: "PlayfairDisplay-Bold.ttf", cssFamily: "Playfair Display" },
  { pdfName: "StudioPlayfair-Italic", fileName: "PlayfairDisplay-Italic.ttf", cssFamily: "Playfair Display" },
  { pdfName: "StudioBaskerville-Regular", fileName: "LibreBaskerville-Regular.ttf", cssFamily: "Libre Baskerville" },
  { pdfName: "StudioBaskerville-Bold", fileName: "LibreBaskerville-Bold.ttf", cssFamily: "Libre Baskerville" },
  { pdfName: "StudioBaskerville-Italic", fileName: "LibreBaskerville-Italic.ttf", cssFamily: "Libre Baskerville" },
  { pdfName: "StudioDevanagari-Regular", fileName: "NotoSansDevanagari-Regular.ttf", cssFamily: "Noto Sans Devanagari" },
  { pdfName: "StudioDevanagari-SemiBold", fileName: "NotoSansDevanagari-SemiBold.ttf", cssFamily: "Noto Sans Devanagari" },
  { pdfName: "StudioDevanagari-Bold", fileName: "NotoSansDevanagari-Bold.ttf", cssFamily: "Noto Sans Devanagari" },
] as const;

let cachedFontsDir: string | null = null;
let fontconfigInitialized = false;
const cachedFontBuffers = new Map<string, Buffer>();

export function resolveStudioFontsDir(): string {
  if (cachedFontsDir && fs.existsSync(cachedFontsDir)) {
    return cachedFontsDir;
  }
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(moduleDir, "../../assets/fonts"),
    path.resolve(moduleDir, "../../../assets/fonts"),
    path.resolve(process.cwd(), "packages/students/assets/fonts"),
    path.resolve(process.cwd(), "../../packages/students/assets/fonts"),
    path.resolve(process.cwd(), "assets/fonts"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, "Inter-Regular.ttf"))) {
      cachedFontsDir = candidate;
      return candidate;
    }
  }
  throw new Error(
    `Unable to locate bundled student studio fonts. Checked: ${candidates.join(", ")}`,
  );
}

export function registerStudioPdfFonts(doc: InstanceType<typeof PDFDocument>): void {
  const fontsDir = resolveStudioFontsDir();
  for (const font of STUDIO_PDF_FONT_ASSETS) {
    let rawBytes = cachedFontBuffers.get(font.fileName);
    if (!rawBytes) {
      const fullPath = path.join(fontsDir, font.fileName);
      if (fs.existsSync(fullPath)) {
        rawBytes = fs.readFileSync(fullPath);
        cachedFontBuffers.set(font.fileName, rawBytes);
      }
    }
    if (rawBytes) {
      // Ensure Uint8Array realm compatibility when running inside jsdom test environments
      const fontSource = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
      doc.registerFont(font.pdfName, fontSource as unknown as string);
    }
  }
}

export function pickPdfFontName(
  preset: DocumentFontPresetKey,
  weight: "400" | "600" | "700" = "400",
  style: "normal" | "italic" = "normal",
  useDevanagari = false,
): string {
  if (useDevanagari || preset === "noto-sans-devanagari") {
    if (weight === "700") return "StudioDevanagari-Bold";
    if (weight === "600") return "StudioDevanagari-SemiBold";
    return "StudioDevanagari-Regular";
  }

  switch (preset) {
    case "manrope":
      return weight === "700"
        ? "StudioManrope-Bold"
        : weight === "600"
          ? "StudioManrope-SemiBold"
          : "StudioManrope-Regular";
    case "dm-sans":
      return weight === "700"
        ? "StudioDMSans-Bold"
        : weight === "600"
          ? "StudioDMSans-SemiBold"
          : "StudioDMSans-Regular";
    case "playfair-display":
      if (style === "italic") return "StudioPlayfair-Italic";
      return weight === "700" || weight === "600" ? "StudioPlayfair-Bold" : "StudioPlayfair-Regular";
    case "libre-baskerville":
      if (style === "italic") return "StudioBaskerville-Italic";
      return weight === "700" || weight === "600" ? "StudioBaskerville-Bold" : "StudioBaskerville-Regular";
    case "inter":
    default:
      return weight === "700"
        ? "StudioInter-Bold"
        : weight === "600"
          ? "StudioInter-SemiBold"
          : "StudioInter-Regular";
  }
}

export function containsDevanagari(text: string): boolean {
  return /[\u0900-\u097F\u1CD0-\u1CFF\uA8E0-\uA8FF]/.test(text);
}

export interface ScriptRun {
  text: string;
  isDevanagari: boolean;
}

/**
 * Splits a single line of text into contiguous Latin/symbol vs Devanagari runs
 * so PDFKit can select the embedded Devanagari face without losing styling on Latin text.
 */
export function splitScriptRuns(line: string): ScriptRun[] {
  if (!line) return [];
  const runs: ScriptRun[] = [];
  let currentText = "";
  let currentDev: boolean | null = null;

  for (const ch of line) {
    const code = ch.codePointAt(0) ?? 32;
    const charIsDev =
      (code >= 0x0900 && code <= 0x097f) ||
      (code >= 0x1cd0 && code <= 0x1cff) ||
      (code >= 0xa8e0 && code <= 0xa8ff);
    // Keep neutral whitespace/punctuation attached to the active run to avoid jarring font metrics hops
    const isNeutral = ch === " " || (code >= 0x2000 && code <= 0x206f);
    const targetDev: boolean = currentDev !== null && isNeutral ? currentDev : charIsDev;

    if (currentDev === null || currentDev === targetDev) {
      currentText += ch;
      currentDev = targetDev;
    } else {
      runs.push({ text: currentText, isDevanagari: currentDev });
      currentText = ch;
      currentDev = targetDev;
    }
  }
  if (currentText && currentDev !== null) {
    runs.push({ text: currentText, isDevanagari: currentDev });
  }
  return runs;
}

function escapeXmlAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Ensures sharp/librsvg/pango finds all bundled OFL studio TTF fonts on both Windows and Linux VPS
 * by generating a deterministic temporary fontconfig file and setting FONTCONFIG_FILE.
 */
export function ensureSharpFontConfig(): string {
  const fontsDir = resolveStudioFontsDir().replace(/\\/g, "/");
  const confPath = path.join(os.tmpdir(), "arclivo-student-studio-fonts.conf");
  if (fontconfigInitialized && process.env.FONTCONFIG_FILE === confPath && fs.existsSync(confPath)) {
    return confPath;
  }

  const aliases: Array<[string, string]> = [
    ["StudioInter", "Inter"],
    ["StudioManrope", "Manrope"],
    ["StudioDMSans", "DM Sans"],
    ["StudioPlayfair", "Playfair Display"],
    ["StudioBaskerville", "Libre Baskerville"],
    ["StudioDevanagari", "Noto Sans Devanagari"],
  ];

  const aliasBlocks = aliases
    .map(
      ([custom, target]) => `  <alias>
    <family>${escapeXmlAttr(custom)}</family>
    <prefer><family>${escapeXmlAttr(target)}</family><family>Noto Sans Devanagari</family></prefer>
  </alias>`,
    )
    .join("\n");

  const confContent = `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
<fontconfig>
  <dir>${escapeXmlAttr(fontsDir)}</dir>
${aliasBlocks}
  <cachedir>${escapeXmlAttr(path.join(os.tmpdir(), "arclivo-fc-cache").replace(/\\/g, "/"))}</cachedir>
  <config></config>
</fontconfig>
`;

  fs.writeFileSync(confPath, confContent, "utf8");
  process.env.FONTCONFIG_FILE = confPath;
  fontconfigInitialized = true;
  return confPath;
}
