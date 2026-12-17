import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import sharp from "sharp";
import type { PrintSheetOptionsInput } from "../schemas/index";
import type {
  DocumentFontPresetKey,
  StudentCertificateSnapshot,
  StudentIdCardDesignConfig,
  StudentIdCardTemplateConfig,
} from "../types/index";
import { buildCertificateScene, type CertificateRenderAssets } from "./certificate-templates";
import {
  containsDevanagari,
  ensureSharpFontConfig,
  pickPdfFontName,
  registerStudioPdfFonts,
  splitScriptRuns,
} from "./fonts";
import {
  buildIdCardBackScene,
  buildIdCardFrontScene,
  resolveIdCardDesign,
  type IdCardRenderData,
} from "./id-card-templates";
import { calculatePrintSheetGrid, composeA4PrintSheetPreviewScene } from "./print-sheet";
import {
  buildQrMatrix,
  mmToPt,
  mmToPxAtDpi,
  renderDocumentSceneToSvg,
  wrapTextToLines,
  type DocumentScene,
  type DocumentSceneNode,
  type SceneClipRect,
} from "./scene";
import { createZipArchiveBuffer, type ZipEntryInput } from "./zip";

export interface StudentIdCardPdfItem {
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
  emergencyPhone?: string | null; // Legacy input preserved for caller compat; not rendered on card
  schoolLogoSrc?: string | null;
  studentPhotoSrc?: string | null;
  signatureImageSrc?: string | null;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  qrToken?: string;
  qrVerifyUrl?: string | null;
  qrShortCode?: string | null;
  issuedAt: string;
  expiresAt?: string | null;
  isDraftSample?: boolean;
  design?: Partial<StudentIdCardDesignConfig>;
}

export interface StudentIdCardPdfTemplateInput
  extends Pick<
    StudentIdCardTemplateConfig,
    "orientation" | "primaryColorHex" | "accentColorHex" | "headerText" | "footerText" | "visibleFields" | "includeQrCode"
  > {
  design?: Partial<StudentIdCardDesignConfig>;
  printSheet?: Partial<PrintSheetOptionsInput>;
  exportMode?: "INDIVIDUAL_PAGES" | "A4_PRINT_SHEET";
}

interface PreparedPdfImage {
  buffer: Buffer;
  width: number;
  height: number;
}

function resolveQrUrl(item: StudentIdCardPdfItem): string | null {
  if (item.qrVerifyUrl) return item.qrVerifyUrl;
  if (item.qrToken) {
    return `https://arclivo.school/verify/id-card?token=${encodeURIComponent(item.qrToken)}`;
  }
  return null;
}

function toIdCardRenderData(item: StudentIdCardPdfItem): IdCardRenderData {
  return {
    cardNumber: item.cardNumber,
    studentName: item.studentName,
    admissionNumber: item.admissionNumber,
    rollNumber: item.rollNumber ?? null,
    className: item.className ?? null,
    sectionName: item.sectionName ?? null,
    classSection: item.classSection ?? null,
    academicSessionName: item.academicSessionName ?? null,
    branchName: item.branchName ?? null,
    schoolName: item.schoolName,
    schoolCode: item.schoolCode,
    schoolAddress: item.schoolAddress ?? null,
    schoolPhone: item.schoolPhone ?? null,
    schoolEmail: item.schoolEmail ?? null,
    schoolLogoSrc: item.schoolLogoSrc ?? null,
    studentPhotoSrc: item.studentPhotoSrc ?? null,
    signatureImageSrc: item.signatureImageSrc ?? null,
    signatoryName: item.signatoryName ?? "Principal",
    signatoryTitle: item.signatoryTitle ?? "Authorized Signatory",
    qrVerifyUrl: resolveQrUrl(item),
    qrShortCode: item.qrShortCode ?? (item.qrToken ? item.qrToken.slice(0, 12) : null),
    issuedAt: item.issuedAt,
    expiresAt: item.expiresAt ?? null,
    isDraftSample: item.isDraftSample ?? false,
  };
}

function decodeDataUri(src: string): { mime: string; buffer: Buffer } | null {
  const match = /^data:([^;,]+)?(?:;charset=[^;,]+)?;base64,(.+)$/i.exec(src.trim());
  if (!match) return null;
  const mime = (match[1] ?? "image/png").toLowerCase();
  const buffer = Buffer.from(match[2]!, "base64");
  return { mime, buffer };
}

async function prepareImageSource(src: string): Promise<PreparedPdfImage | null> {
  if (!src) return null;
  let rawBuffer: Buffer | null = null;
  let mime = "image/png";

  const dataUri = decodeDataUri(src);
  if (dataUri) {
    rawBuffer = dataUri.buffer;
    mime = dataUri.mime;
  } else if (!/^https?:/i.test(src) && path.isAbsolute(src) && fs.existsSync(src)) {
    rawBuffer = fs.readFileSync(src);
    mime = src.toLowerCase().endsWith(".jpg") || src.toLowerCase().endsWith(".jpeg") ? "image/jpeg" : "image/png";
  }

  if (!rawBuffer || rawBuffer.length === 0) return null;

  try {
    const pipeline = sharp(rawBuffer, { failOn: "none" });
    const meta = await pipeline.metadata();
    // Convert WEBP/SVG/AVIF/GIF or unsupported exotic formats to crisp lossless PNG for PDFKit compatibility
    const pdfCompatible = mime === "image/png" || mime === "image/jpeg" || mime === "image/jpg";
    if (pdfCompatible && meta.width && meta.height) {
      return { buffer: rawBuffer, width: meta.width, height: meta.height };
    }
    const pngBuf = await sharp(rawBuffer).png().toBuffer();
    const pngMeta = await sharp(pngBuf).metadata();
    return {
      buffer: pngBuf,
      width: pngMeta.width ?? 256,
      height: pngMeta.height ?? 256,
    };
  } catch {
    return null;
  }
}

export async function prepareSceneImageCache(
  scenes: DocumentScene[],
): Promise<Map<string, PreparedPdfImage>> {
  const uniqueSources = new Set<string>();
  for (const scene of scenes) {
    for (const node of scene.nodes) {
      if (node.kind === "image" && node.src) {
        uniqueSources.add(node.src);
      }
    }
  }
  const cache = new Map<string, PreparedPdfImage>();
  await Promise.all(
    Array.from(uniqueSources).map(async (src) => {
      const prepared = await prepareImageSource(src);
      if (prepared) {
        cache.set(src, prepared);
      }
    }),
  );
  return cache;
}

function getPolygonBounds(points: Array<[number, number]>): { x: number; y: number; w: number; h: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [px, py] of points) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  return {
    x: Number.isFinite(minX) ? minX : 0,
    y: Number.isFinite(minY) ? minY : 0,
    w: Number.isFinite(maxX - minX) && maxX > minX ? maxX - minX : 1,
    h: Number.isFinite(maxY - minY) && maxY > minY ? maxY - minY : 1,
  };
}

function buildPdfLinearGradient(
  doc: InstanceType<typeof PDFDocument>,
  scene: DocumentScene,
  gradientId: string,
  boxXPt: number,
  boxYPt: number,
  boxWPt: number,
  boxHPt: number,
) {
  const gradSpec = scene.gradients.find((g) => g.id === gradientId);
  if (!gradSpec) return null;
  const x0 = boxXPt + (gradSpec.x1Pct / 100) * boxWPt;
  const y0 = boxYPt + (gradSpec.y1Pct / 100) * boxHPt;
  const x1 = boxXPt + (gradSpec.x2Pct / 100) * boxWPt;
  const y1 = boxYPt + (gradSpec.y2Pct / 100) * boxHPt;
  const grad = doc.linearGradient(x0, y0, x1, y1);
  for (const stop of gradSpec.stops) {
    grad.stop(Math.max(0, Math.min(1, stop.offsetPct / 100)), stop.color, stop.opacity ?? 1);
  }
  return grad;
}

function drawSvgPathOnPdf(
  doc: InstanceType<typeof PDFDocument>,
  d: string,
  offsetXPt: number,
  offsetYPt: number,
): void {
  const tokens = d.match(/[A-Za-z]|[-+]?\d*\.?\d+/g);
  if (!tokens) return;
  let i = 0;
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;
  const ptX = (mm: number) => offsetXPt + mmToPt(mm);
  const ptY = (mm: number) => offsetYPt + mmToPt(mm);
  const nextNum = () => {
    const val = Number(tokens[i++]);
    return Number.isNaN(val) ? 0 : val;
  };
  let cmd = "";
  while (i < tokens.length) {
    const tok = tokens[i]!;
    if (/^[A-Za-z]$/.test(tok)) {
      cmd = tok;
      i += 1;
      if (cmd === "Z" || cmd === "z") {
        doc.closePath();
        curX = startX;
        curY = startY;
      }
      continue;
    }
    switch (cmd) {
      case "M": {
        curX = nextNum();
        curY = nextNum();
        startX = curX;
        startY = curY;
        doc.moveTo(ptX(curX), ptY(curY));
        cmd = "L";
        break;
      }
      case "m": {
        curX += nextNum();
        curY += nextNum();
        startX = curX;
        startY = curY;
        doc.moveTo(ptX(curX), ptY(curY));
        cmd = "l";
        break;
      }
      case "L": {
        curX = nextNum();
        curY = nextNum();
        doc.lineTo(ptX(curX), ptY(curY));
        break;
      }
      case "l": {
        curX += nextNum();
        curY += nextNum();
        doc.lineTo(ptX(curX), ptY(curY));
        break;
      }
      case "H": {
        curX = nextNum();
        doc.lineTo(ptX(curX), ptY(curY));
        break;
      }
      case "h": {
        curX += nextNum();
        doc.lineTo(ptX(curX), ptY(curY));
        break;
      }
      case "V": {
        curY = nextNum();
        doc.lineTo(ptX(curX), ptY(curY));
        break;
      }
      case "v": {
        curY += nextNum();
        doc.lineTo(ptX(curX), ptY(curY));
        break;
      }
      case "Q": {
        const cx = nextNum();
        const cy = nextNum();
        curX = nextNum();
        curY = nextNum();
        doc.quadraticCurveTo(ptX(cx), ptY(cy), ptX(curX), ptY(curY));
        break;
      }
      case "q": {
        const cx = curX + nextNum();
        const cy = curY + nextNum();
        curX += nextNum();
        curY += nextNum();
        doc.quadraticCurveTo(ptX(cx), ptY(cy), ptX(curX), ptY(curY));
        break;
      }
      case "C": {
        const c1x = nextNum();
        const c1y = nextNum();
        const c2x = nextNum();
        const c2y = nextNum();
        curX = nextNum();
        curY = nextNum();
        doc.bezierCurveTo(ptX(c1x), ptY(c1y), ptX(c2x), ptY(c2y), ptX(curX), ptY(curY));
        break;
      }
      case "c": {
        const c1x = curX + nextNum();
        const c1y = curY + nextNum();
        const c2x = curX + nextNum();
        const c2y = curY + nextNum();
        curX += nextNum();
        curY += nextNum();
        doc.bezierCurveTo(ptX(c1x), ptY(c1y), ptX(c2x), ptY(c2y), ptX(curX), ptY(curY));
        break;
      }
      default: {
        // Consume unknown numeric token safely to avoid infinite loop
        i += 1;
        break;
      }
    }
  }
}

function applyClipIfPresent(
  doc: InstanceType<typeof PDFDocument>,
  clips: SceneClipRect[],
  clipId: string | undefined,
  offsetXPt: number,
  offsetYPt: number,
): boolean {
  if (!clipId) return false;
  const clip = clips.find((c) => c.id === clipId);
  if (!clip) return false;
  doc.save();
  const xPt = offsetXPt + mmToPt(clip.xMm);
  const yPt = offsetYPt + mmToPt(clip.yMm);
  const wPt = mmToPt(clip.wMm);
  const hPt = mmToPt(clip.hMm);
  if (clip.circle) {
    doc.circle(xPt + wPt / 2, yPt + hPt / 2, Math.min(wPt, hPt) / 2).clip();
  } else if (clip.rxMm && clip.rxMm > 0) {
    doc.roundedRect(xPt, yPt, wPt, hPt, mmToPt(clip.rxMm)).clip();
  } else {
    doc.rect(xPt, yPt, wPt, hPt).clip();
  }
  return true;
}

function strokeAndFillShape(
  doc: InstanceType<typeof PDFDocument>,
  drawPath: () => void,
  options: {
    fillColor?: string;
    fillGradient?: ReturnType<InstanceType<typeof PDFDocument>["linearGradient"]> | null;
    fillOpacity?: number;
    strokeColor?: string;
    strokeWidthMm?: number;
    strokeOpacity?: number;
    dashMm?: number[];
  },
): void {
  const hasFill = Boolean(options.fillGradient || (options.fillColor && options.fillColor !== "none"));
  const hasStroke = Boolean(options.strokeColor && options.strokeColor !== "none" && (options.strokeWidthMm ?? 0) > 0);
  if (!hasFill && !hasStroke) return;

  if (hasFill) {
    doc.save();
    drawPath();
    if (options.fillGradient) {
      doc.fillColor(options.fillGradient);
    } else if (options.fillColor) {
      doc.fillColor(options.fillColor);
    }
    if (options.fillOpacity !== undefined) {
      doc.fillOpacity(options.fillOpacity);
    }
    doc.fill();
    doc.restore();
  }

  if (hasStroke && options.strokeColor) {
    doc.save();
    drawPath();
    doc.strokeColor(options.strokeColor);
    doc.lineWidth(mmToPt(options.strokeWidthMm ?? 0.3));
    if (options.strokeOpacity !== undefined) {
      doc.strokeOpacity(options.strokeOpacity);
    }
    if (options.dashMm && options.dashMm.length > 0) {
      const dashLen = mmToPt(options.dashMm[0]!);
      const spaceLen = mmToPt(options.dashMm[1] ?? options.dashMm[0]!);
      doc.dash(dashLen, { space: spaceLen });
    }
    doc.stroke();
    doc.restore();
  }
}

function renderTextNodePdf(
  doc: InstanceType<typeof PDFDocument>,
  node: Extract<DocumentSceneNode, { kind: "text" }>,
  offsetXPt: number,
  offsetYPt: number,
): void {
  const lines = wrapTextToLines(
    node.text,
    node.wMm,
    node.fontSizePt,
    node.fontPreset,
    node.maxLines,
    node.uppercase,
  );
  if (lines.length === 0) return;

  const fontWeight = node.fontWeight ?? "400";
  const fontStyle = node.fontStyle ?? "normal";
  const lineHeight = node.lineHeight ?? 1.28;
  const fontSizePt = node.fontSizePt;
  const fontSizeMm = (fontSizePt * 25.4) / 72;
  const align = node.align ?? "left";

  doc.save();
  if (node.rotateDeg) {
    const cxPt = offsetXPt + mmToPt(node.xMm + node.wMm / 2);
    const cyPt = offsetYPt + mmToPt(node.yMm + (node.hMm ?? fontSizeMm) / 2);
    doc.rotate(node.rotateDeg, { origin: [cxPt, cyPt] });
  }
  doc.fillColor(node.color);
  if (node.opacity !== undefined) {
    doc.fillOpacity(node.opacity);
  }

  const baseFontName = pickPdfFontName(node.fontPreset, fontWeight, fontStyle, false);
  const devFontName = pickPdfFontName(node.fontPreset, fontWeight, fontStyle, true);
  const charSpacePt = node.letterSpacingEm ? node.letterSpacingEm * fontSizePt : 0;

  lines.forEach((line, lineIdx) => {
    const textValue = line || " ";
    const baselineMm = node.yMm + fontSizeMm * 0.85 + lineIdx * fontSizeMm * lineHeight;
    const baselinePt = offsetYPt + mmToPt(baselineMm);
    const hasDev = containsDevanagari(textValue) && node.fontPreset !== "noto-sans-devanagari";

    if (!hasDev) {
      const chosenFont = pickPdfFontName(
        node.fontPreset,
        fontWeight,
        fontStyle,
        containsDevanagari(textValue),
      );
      doc.font(chosenFont).fontSize(fontSizePt);
      const ascenderPt =
        (((doc as unknown as { _font?: { ascender?: number } })._font?.ascender ?? 800) / 1000) *
        fontSizePt;
      const topY = baselinePt - ascenderPt;
      const lineWidthPt = doc.widthOfString(textValue, { characterSpacing: charSpacePt });
      const boxXPt = offsetXPt + mmToPt(node.xMm);
      const boxWPt = mmToPt(node.wMm);
      const drawX =
        align === "center"
          ? boxXPt + (boxWPt - lineWidthPt) / 2
          : align === "right"
            ? boxXPt + (boxWPt - lineWidthPt)
            : boxXPt;
      doc.text(textValue, drawX, topY, {
        lineBreak: false,
        characterSpacing: charSpacePt,
      });
      return;
    }

    // Multi-script mixed run positioning (Latin + Devanagari on the same line)
    const runs = splitScriptRuns(textValue);
    let totalWidthPt = 0;
    const measuredRuns = runs.map((run) => {
      const fName = run.isDevanagari ? devFontName : baseFontName;
      doc.font(fName).fontSize(fontSizePt);
      const w = doc.widthOfString(run.text, {
        characterSpacing: run.isDevanagari ? 0 : charSpacePt,
      });
      const asc =
        (((doc as unknown as { _font?: { ascender?: number } })._font?.ascender ?? 800) / 1000) *
        fontSizePt;
      totalWidthPt += w;
      return { ...run, fName, widthPt: w, ascenderPt: asc };
    });

    const boxXPt = offsetXPt + mmToPt(node.xMm);
    const boxWPt = mmToPt(node.wMm);
    let cursorX =
      align === "center"
        ? boxXPt + (boxWPt - totalWidthPt) / 2
        : align === "right"
          ? boxXPt + (boxWPt - totalWidthPt)
          : boxXPt;

    for (const run of measuredRuns) {
      doc.font(run.fName).fontSize(fontSizePt);
      doc.text(run.text, cursorX, baselinePt - run.ascenderPt, {
        lineBreak: false,
        characterSpacing: run.isDevanagari ? 0 : charSpacePt,
      });
      cursorX += run.widthPt;
    }
  });

  doc.restore();
}

export function renderDocumentSceneToPdfPage(
  doc: InstanceType<typeof PDFDocument>,
  scene: DocumentScene,
  imageCache: Map<string, PreparedPdfImage>,
  offsetXPt = 0,
  offsetYPt = 0,
): void {
  for (const node of scene.nodes) {
    switch (node.kind) {
      case "rect": {
        const clipped = applyClipIfPresent(doc, scene.clips, node.clipId, offsetXPt, offsetYPt);
        const xPt = offsetXPt + mmToPt(node.xMm);
        const yPt = offsetYPt + mmToPt(node.yMm);
        const wPt = mmToPt(node.wMm);
        const hPt = mmToPt(node.hMm);
        const rxPt = node.rxMm ? mmToPt(node.rxMm) : 0;
        const grad = node.fillGradientId
          ? buildPdfLinearGradient(doc, scene, node.fillGradientId, xPt, yPt, wPt, hPt)
          : null;
        strokeAndFillShape(
          doc,
          () => {
            if (rxPt > 0) doc.roundedRect(xPt, yPt, wPt, hPt, rxPt);
            else doc.rect(xPt, yPt, wPt, hPt);
          },
          {
            fillColor: node.fill,
            fillGradient: grad,
            fillOpacity: node.fillOpacity,
            strokeColor: node.stroke,
            strokeWidthMm: node.strokeWidthMm,
            strokeOpacity: node.strokeOpacity,
            dashMm: node.dashMm,
          },
        );
        if (clipped) doc.restore();
        break;
      }
      case "circle": {
        const clipped = applyClipIfPresent(doc, scene.clips, node.clipId, offsetXPt, offsetYPt);
        const cxPt = offsetXPt + mmToPt(node.cxMm);
        const cyPt = offsetYPt + mmToPt(node.cyMm);
        const rPt = mmToPt(node.rMm);
        const grad = node.fillGradientId
          ? buildPdfLinearGradient(
              doc,
              scene,
              node.fillGradientId,
              cxPt - rPt,
              cyPt - rPt,
              rPt * 2,
              rPt * 2,
            )
          : null;
        strokeAndFillShape(
          doc,
          () => {
            doc.circle(cxPt, cyPt, rPt);
          },
          {
            fillColor: node.fill,
            fillGradient: grad,
            fillOpacity: node.fillOpacity,
            strokeColor: node.stroke,
            strokeWidthMm: node.strokeWidthMm,
            strokeOpacity: node.strokeOpacity,
            dashMm: node.dashMm,
          },
        );
        if (clipped) doc.restore();
        break;
      }
      case "line": {
        doc.save();
        doc
          .moveTo(offsetXPt + mmToPt(node.x1Mm), offsetYPt + mmToPt(node.y1Mm))
          .lineTo(offsetXPt + mmToPt(node.x2Mm), offsetYPt + mmToPt(node.y2Mm));
        doc.strokeColor(node.stroke);
        doc.lineWidth(mmToPt(node.strokeWidthMm));
        if (node.strokeOpacity !== undefined) doc.strokeOpacity(node.strokeOpacity);
        if (node.dashMm && node.dashMm.length > 0) {
          doc.dash(mmToPt(node.dashMm[0]!), { space: mmToPt(node.dashMm[1] ?? node.dashMm[0]!) });
        }
        doc.stroke();
        doc.restore();
        break;
      }
      case "polygon": {
        if (node.pointsMm.length < 3) break;
        const clipped = applyClipIfPresent(doc, scene.clips, node.clipId, offsetXPt, offsetYPt);
        const bounds = getPolygonBounds(node.pointsMm);
        const grad = node.fillGradientId
          ? buildPdfLinearGradient(
              doc,
              scene,
              node.fillGradientId,
              offsetXPt + mmToPt(bounds.x),
              offsetYPt + mmToPt(bounds.y),
              mmToPt(bounds.w),
              mmToPt(bounds.h),
            )
          : null;
        const ptsPt = node.pointsMm.map(
          ([px, py]): [number, number] => [offsetXPt + mmToPt(px), offsetYPt + mmToPt(py)],
        );
        strokeAndFillShape(
          doc,
          () => {
            doc.polygon(...ptsPt);
          },
          {
            fillColor: node.fill,
            fillGradient: grad,
            fillOpacity: node.fillOpacity,
            strokeColor: node.stroke,
            strokeWidthMm: node.strokeWidthMm,
            strokeOpacity: node.strokeOpacity,
          },
        );
        if (clipped) doc.restore();
        break;
      }
      case "path": {
        const clipped = applyClipIfPresent(doc, scene.clips, node.clipId, offsetXPt, offsetYPt);
        const grad = node.fillGradientId
          ? buildPdfLinearGradient(
              doc,
              scene,
              node.fillGradientId,
              offsetXPt,
              offsetYPt,
              mmToPt(scene.widthMm),
              mmToPt(scene.heightMm),
            )
          : null;
        strokeAndFillShape(
          doc,
          () => {
            drawSvgPathOnPdf(doc, node.d, offsetXPt, offsetYPt);
          },
          {
            fillColor: node.fill,
            fillGradient: grad,
            fillOpacity: node.fillOpacity,
            strokeColor: node.stroke,
            strokeWidthMm: node.strokeWidthMm,
            strokeOpacity: node.strokeOpacity,
          },
        );
        if (clipped) doc.restore();
        break;
      }
      case "text": {
        renderTextNodePdf(doc, node, offsetXPt, offsetYPt);
        break;
      }
      case "image": {
        if (!node.src) break;
        const prepared = imageCache.get(node.src);
        if (!prepared) break;
        const xPt = offsetXPt + mmToPt(node.xMm);
        const yPt = offsetYPt + mmToPt(node.yMm);
        const wPt = mmToPt(node.wMm);
        const hPt = mmToPt(node.hMm);
        const rxMm =
          node.shape === "rounded" ? node.rxMm ?? Math.min(node.wMm, node.hMm) * 0.14 : 0;

        doc.save();
        if (node.shape === "circle") {
          doc.circle(xPt + wPt / 2, yPt + hPt / 2, Math.min(wPt, hPt) / 2).clip();
        } else if (rxMm > 0) {
          doc.roundedRect(xPt, yPt, wPt, hPt, mmToPt(rxMm)).clip();
        } else {
          doc.rect(xPt, yPt, wPt, hPt).clip();
        }

        if (node.opacity !== undefined) {
          doc.opacity(node.opacity);
        }

        const zoom = Math.max(1, node.zoom ?? 1);
        const panXPt = (node.offsetX ?? 0) * wPt;
        const panYPt = (node.offsetY ?? 0) * hPt;
        const targetWPt = wPt * zoom;
        const targetHPt = hPt * zoom;
        const boxRatio = targetWPt / targetHPt;
        const imgRatio = prepared.width / prepared.height;

        let drawW = targetWPt;
        let drawH = targetHPt;
        if (node.fit === "contain") {
          if (imgRatio > boxRatio) {
            drawW = targetWPt;
            drawH = targetWPt / imgRatio;
          } else {
            drawH = targetHPt;
            drawW = targetHPt * imgRatio;
          }
        } else {
          // cover/slice: fill target box without distortion
          if (imgRatio > boxRatio) {
            drawH = targetHPt;
            drawW = targetHPt * imgRatio;
          } else {
            drawW = targetWPt;
            drawH = targetWPt / imgRatio;
          }
        }
        const drawX = xPt + (wPt - drawW) / 2 + panXPt;
        const drawY = yPt + (hPt - drawH) / 2 + panYPt;
        doc.image(prepared.buffer, drawX, drawY, { width: drawW, height: drawH });
        doc.restore();

        if (node.borderColor && node.borderWidthMm) {
          doc.save();
          doc.strokeColor(node.borderColor).lineWidth(mmToPt(node.borderWidthMm));
          if (node.shape === "circle") {
            doc.circle(xPt + wPt / 2, yPt + hPt / 2, Math.min(wPt, hPt) / 2).stroke();
          } else if (rxMm > 0) {
            doc.roundedRect(xPt, yPt, wPt, hPt, mmToPt(rxMm)).stroke();
          } else {
            doc.rect(xPt, yPt, wPt, hPt).stroke();
          }
          doc.restore();
        }
        break;
      }
      case "qr": {
        const matrix = buildQrMatrix(node.payload);
        const qz = node.quietZoneModules ?? 2;
        const totalMods = matrix.size + qz * 2;
        const cellMm = node.sizeMm / totalMods;
        const cellPt = mmToPt(cellMm);
        const xPt = offsetXPt + mmToPt(node.xMm);
        const yPt = offsetYPt + mmToPt(node.yMm);
        const sizePt = mmToPt(node.sizeMm);

        doc.save();
        doc.roundedRect(xPt, yPt, sizePt, sizePt, mmToPt(0.8)).fillColor(node.bgColor ?? "#FFFFFF").fill();
        doc.fillColor(node.fgColor ?? "#0F172A");
        const overlapPt = mmToPt(0.015);
        for (let r = 0; r < matrix.size; r += 1) {
          for (let c = 0; c < matrix.size; c += 1) {
            if (matrix.modules[r * matrix.size + c]) {
              const mx = xPt + mmToPt((c + qz) * cellMm);
              const my = yPt + mmToPt((r + qz) * cellMm);
              doc.rect(mx, my, cellPt + overlapPt, cellPt + overlapPt);
            }
          }
        }
        doc.fill();
        doc.restore();
        break;
      }
    }
  }
}

export async function renderScenesToPdfBuffer(
  scenes: DocumentScene[],
  metadata?: { title?: string; author?: string; subject?: string },
): Promise<Buffer> {
  if (scenes.length === 0) {
    throw new Error("Cannot generate PDF with zero document scenes");
  }
  const imageCache = await prepareSceneImageCache(scenes);
  const first = scenes[0]!;

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: [mmToPt(first.widthMm), mmToPt(first.heightMm)],
      margin: 0,
      autoFirstPage: true,
      info: {
        Title: metadata?.title ?? "Arclivo Student Document",
        Author: metadata?.author ?? "Arclivo School Cloud",
        Subject: metadata?.subject ?? "Official School Document",
        Creator: "Arclivo Document Studio Engine",
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    registerStudioPdfFonts(doc);

    scenes.forEach((scene, index) => {
      if (index > 0) {
        doc.addPage({
          size: [mmToPt(scene.widthMm), mmToPt(scene.heightMm)],
          margin: 0,
        });
      }
      renderDocumentSceneToPdfPage(doc, scene, imageCache, 0, 0);
    });

    doc.end();
  });
}

export async function renderDocumentSceneToPng(
  scene: DocumentScene,
  dpi = 300,
): Promise<Buffer> {
  ensureSharpFontConfig();
  const pixelWidth = mmToPxAtDpi(scene.widthMm, dpi);
  const pixelHeight = mmToPxAtDpi(scene.heightMm, dpi);
  const svg = renderDocumentSceneToSvg(scene, {
    pixelWidth,
    pixelHeight,
  });

  // Render SVG at high target resolution directly with librsvg + bundled fontconfig fonts
  return sharp(Buffer.from(svg, "utf8"), { density: dpi })
    .resize(pixelWidth, pixelHeight, { fit: "fill" })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
}

export async function generateStudentIdCardPairPdf(
  items: StudentIdCardPdfItem[],
  designInput?: Partial<StudentIdCardDesignConfig> | null,
): Promise<Buffer> {
  const scenes: DocumentScene[] = [];
  for (const item of items) {
    const data = toIdCardRenderData(item);
    const design = resolveIdCardDesign(
      { ...designInput, ...(item.design ?? {}) },
      { schoolName: data.schoolName },
    );
    if (design.sides === "FRONT_ONLY" || design.sides === "FRONT_AND_BACK") {
      scenes.push(buildIdCardFrontScene(data, design));
    }
    if (design.sides === "BACK_ONLY" || design.sides === "FRONT_AND_BACK") {
      scenes.push(buildIdCardBackScene(data, design));
    }
  }
  return renderScenesToPdfBuffer(scenes, {
    title: items.length === 1 ? `ID Card - ${items[0]!.cardNumber}` : `Bulk Student ID Cards (${items.length})`,
  });
}

export async function generateStudentIdCardPrintSheetPdf(
  items: StudentIdCardPdfItem[],
  designInput?: Partial<StudentIdCardDesignConfig> | null,
  printOptions?: Partial<PrintSheetOptionsInput>,
): Promise<Buffer> {
  const pairs = items.map((item) => {
    const data = toIdCardRenderData(item);
    const design = resolveIdCardDesign(
      { ...designInput, ...(item.design ?? {}) },
      { schoolName: data.schoolName },
    );
    return {
      front: buildIdCardFrontScene(data, design),
      back: buildIdCardBackScene(data, design),
      design,
    };
  });

  if (pairs.length === 0) {
    throw new Error("At least one student ID card is required to compose a print sheet");
  }

  const cardW = pairs[0]!.front.widthMm;
  const cardH = pairs[0]!.front.heightMm;
  const grid = calculatePrintSheetGrid(cardW, cardH, printOptions);
  if (!grid.fitsOnPaper || grid.cardsPerSheet < 1) {
    throw new Error(
      `Card dimensions (${cardW}×${cardH} mm) do not fit on ${grid.paperWidthMm}×${grid.paperHeightMm} mm paper with current margins.`,
    );
  }

  const sideMode: PrintSheetOptionsInput["sideMode"] =
    printOptions?.sideMode ??
    (pairs[0]!.design.sides === "BACK_ONLY"
      ? "BACK"
      : pairs[0]!.design.sides === "FRONT_ONLY"
        ? "FRONT"
        : "FRONT_AND_BACK");
  const sheetScenes: DocumentScene[] = [];

  for (let start = 0; start < pairs.length; start += grid.cardsPerSheet) {
    const slice = pairs.slice(start, start + grid.cardsPerSheet);
    if (sideMode === "FRONT" || sideMode === "FRONT_AND_BACK") {
      sheetScenes.push(composeA4PrintSheetPreviewScene(slice, printOptions, "FRONT").scene);
    }
    if (sideMode === "BACK" || sideMode === "FRONT_AND_BACK") {
      sheetScenes.push(composeA4PrintSheetPreviewScene(slice, printOptions, "BACK").scene);
    }
  }

  return renderScenesToPdfBuffer(sheetScenes, {
    title: `Student ID Cards A4 Print Sheet (${items.length} cards)`,
  });
}

/**
 * Generates ID card PDF using either explicit template/design configuration or legacy simple signature.
 */
export async function generateStudentIdCardsPdf(
  items: StudentIdCardPdfItem[],
  template: StudentIdCardPdfTemplateInput,
): Promise<Buffer> {
  const normalizedVisibleFields = template.visibleFields.filter(
    (f) => f !== "emergencyPhone",
  ) as StudentIdCardDesignConfig["visibleFields"];

  const baseDesign: Partial<StudentIdCardDesignConfig> = {
    orientation: template.orientation,
    primaryColorHex: template.primaryColorHex,
    accentColorHex: template.accentColorHex,
    headerText: template.headerText,
    footerText: template.footerText,
    visibleFields: normalizedVisibleFields.length > 0 ? normalizedVisibleFields : undefined,
    includeQrCode: template.includeQrCode,
    ...(template.design ?? {}),
  };

  if (template.exportMode === "A4_PRINT_SHEET" || template.printSheet) {
    return generateStudentIdCardPrintSheetPdf(items, baseDesign, template.printSheet);
  }
  return generateStudentIdCardPairPdf(items, baseDesign);
}

export async function generateStudentCertificatePdf(
  snapshot: StudentCertificateSnapshot,
  assets: CertificateRenderAssets = {},
): Promise<Buffer> {
  const scene = buildCertificateScene(snapshot, assets);
  return renderScenesToPdfBuffer([scene], {
    title: `${snapshot.title ?? snapshot.certificateType} - ${snapshot.certificateNumber}`,
    author: snapshot.schoolName,
    subject: `Student Certificate ${snapshot.certificateNumber}`,
  });
}

export async function generateBulkCertificatesPdf(
  entries: Array<{ snapshot: StudentCertificateSnapshot; assets?: CertificateRenderAssets }>,
): Promise<Buffer> {
  const scenes = entries.map((entry) => buildCertificateScene(entry.snapshot, entry.assets));
  return renderScenesToPdfBuffer(scenes, {
    title: `Bulk Student Certificates (${entries.length})`,
  });
}

export function buildStudentDocumentsZip(entries: ZipEntryInput[]): Buffer {
  return createZipArchiveBuffer(entries);
}

export async function generateStudentReportPdf(input: {
  title: string;
  schoolName: string;
  generatedAtIso: string;
  headers: string[];
  rows: string[][];
}): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: input.headers.length > 6 ? "landscape" : "portrait",
      margin: 36,
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    registerStudioPdfFonts(doc);

    const fontForText = (text: string, weight: "400" | "600" | "700" = "400"): string =>
      pickPdfFontName("inter" as DocumentFontPresetKey, weight, "normal", containsDevanagari(text));

    doc.font(fontForText(input.schoolName, "700")).fontSize(15).fillColor("#0F172A").text(input.schoolName);
    doc.font(fontForText(input.title, "600")).fontSize(12).fillColor("#1E3A8A").text(input.title);
    doc.font("StudioInter-Regular").fontSize(8.5).fillColor("#64748B").text(`Generated ${input.generatedAtIso}`);
    doc.moveDown(0.75);

    const usableW = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const colCount = Math.max(1, input.headers.length);
    const colW = usableW / colCount;
    const startX = doc.page.margins.left;
    let y = doc.y;

    doc.rect(startX, y, usableW, 20).fill("#1E293B");
    input.headers.forEach((header, idx) => {
      doc
        .font(fontForText(header, "600"))
        .fontSize(8)
        .fillColor("#FFFFFF")
        .text(header, startX + idx * colW + 4, y + 6, { width: colW - 8, ellipsis: true, lineBreak: false });
    });
    y += 20;

    input.rows.forEach((row, rIdx) => {
      if (y > doc.page.height - doc.page.margins.bottom - 24) {
        doc.addPage();
        y = doc.page.margins.top;
      }
      if (rIdx % 2 === 1) {
        doc.rect(startX, y, usableW, 18).fill("#F8FAFC");
      }
      row.slice(0, colCount).forEach((cell, cIdx) => {
        const text = String(cell ?? "");
        doc
          .font(fontForText(text, "400"))
          .fontSize(7.8)
          .fillColor("#1E293B")
          .text(text, startX + cIdx * colW + 4, y + 5, { width: colW - 8, ellipsis: true, lineBreak: false });
      });
      y += 18;
    });

    doc.end();
  });
}
