import QRCode from "qrcode";
import type { DocumentFontPresetKey } from "../types/index";

export const MM_TO_PT = 72 / 25.4;

export function mmToPt(mm: number): number {
  return mm * MM_TO_PT;
}

export function mmToPxAtDpi(mm: number, dpi = 300): number {
  return Math.round((mm / 25.4) * dpi);
}

export interface SceneLinearGradient {
  id: string;
  x1Pct: number;
  y1Pct: number;
  x2Pct: number;
  y2Pct: number;
  stops: Array<{ offsetPct: number; color: string; opacity?: number }>;
}

export interface SceneClipRect {
  id: string;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  rxMm?: number;
  circle?: boolean;
}

export type DocumentSceneNode =
  | {
      kind: "rect";
      xMm: number;
      yMm: number;
      wMm: number;
      hMm: number;
      rxMm?: number;
      fill?: string;
      fillGradientId?: string;
      fillOpacity?: number;
      stroke?: string;
      strokeWidthMm?: number;
      strokeOpacity?: number;
      dashMm?: number[];
      clipId?: string;
    }
  | {
      kind: "circle";
      cxMm: number;
      cyMm: number;
      rMm: number;
      fill?: string;
      fillGradientId?: string;
      fillOpacity?: number;
      stroke?: string;
      strokeWidthMm?: number;
      strokeOpacity?: number;
      dashMm?: number[];
      clipId?: string;
    }
  | {
      kind: "line";
      x1Mm: number;
      y1Mm: number;
      x2Mm: number;
      y2Mm: number;
      stroke: string;
      strokeWidthMm: number;
      strokeOpacity?: number;
      dashMm?: number[];
    }
  | {
      kind: "polygon";
      pointsMm: Array<[number, number]>;
      fill?: string;
      fillGradientId?: string;
      fillOpacity?: number;
      stroke?: string;
      strokeWidthMm?: number;
      strokeOpacity?: number;
      clipId?: string;
    }
  | {
      kind: "path";
      d: string;
      fill?: string;
      fillGradientId?: string;
      fillOpacity?: number;
      stroke?: string;
      strokeWidthMm?: number;
      strokeOpacity?: number;
      clipId?: string;
    }
  | {
      kind: "text";
      xMm: number;
      yMm: number;
      wMm: number;
      hMm?: number;
      text: string;
      fontPreset: DocumentFontPresetKey;
      fontSizePt: number;
      fontWeight?: "400" | "600" | "700";
      fontStyle?: "normal" | "italic";
      color: string;
      opacity?: number;
      align?: "left" | "center" | "right";
      lineHeight?: number;
      maxLines?: number;
      uppercase?: boolean;
      letterSpacingEm?: number;
      rotateDeg?: number;
    }
  | {
      kind: "image";
      xMm: number;
      yMm: number;
      wMm: number;
      hMm: number;
      src: string;
      fit?: "cover" | "contain";
      shape?: "rect" | "rounded" | "square" | "circle";
      rxMm?: number;
      zoom?: number;
      offsetX?: number;
      offsetY?: number;
      opacity?: number;
      borderColor?: string;
      borderWidthMm?: number;
    }
  | {
      kind: "qr";
      xMm: number;
      yMm: number;
      sizeMm: number;
      payload: string;
      fgColor?: string;
      bgColor?: string;
      quietZoneModules?: number;
    };

export interface DocumentScene {
  widthMm: number;
  heightMm: number;
  bleedMm?: number;
  gradients: SceneLinearGradient[];
  clips: SceneClipRect[];
  nodes: DocumentSceneNode[];
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const FONT_PRESET_CSS_FAMILIES: Record<DocumentFontPresetKey, string> = {
  inter: "'StudioInter', 'Inter', 'StudioDevanagari', 'Noto Sans Devanagari', sans-serif",
  manrope: "'StudioManrope', 'Manrope', 'StudioDevanagari', 'Noto Sans Devanagari', sans-serif",
  "dm-sans": "'StudioDMSans', 'DM Sans', 'StudioDevanagari', 'Noto Sans Devanagari', sans-serif",
  "playfair-display": "'StudioPlayfair', 'Playfair Display', 'StudioDevanagari', 'Noto Sans Devanagari', Georgia, serif",
  "libre-baskerville": "'StudioBaskerville', 'Libre Baskerville', 'StudioDevanagari', 'Noto Sans Devanagari', Georgia, serif",
  "noto-sans-devanagari": "'StudioDevanagari', 'Noto Sans Devanagari', 'StudioInter', sans-serif",
};

// Word wrapping in millimeter units using script-aware character width estimation.
// Ensures deterministic multi-line wrapping across browser SVG preview, sharp PNG, and PDFKit.
export function wrapTextToLines(
  rawText: string,
  widthMm: number,
  fontSizePt: number,
  fontPreset: DocumentFontPresetKey,
  maxLines?: number,
  uppercase?: boolean,
): string[] {
  const source = (uppercase ? rawText.toUpperCase() : rawText).replace(/\r\n/g, "\n").trim();
  if (!source) return [];

  const fontSizeMm = (fontSizePt * 25.4) / 72;
  const isSerif = fontPreset === "playfair-display" || fontPreset === "libre-baskerville";
  const avgCharFactor = uppercase ? 0.68 : isSerif ? 0.61 : 0.56;
  const approxCharWidthMm = (ch: string) => {
    const code = ch.codePointAt(0) ?? 32;
    if (code === 32) return fontSizeMm * 0.32;
    if (code >= 0x0900 && code <= 0x097f) return fontSizeMm * 0.60;
    if ("ilI.,;:|!'`".includes(ch)) return fontSizeMm * 0.32;
    if ("mwMW@#%&".includes(ch)) return fontSizeMm * 0.86;
    if (ch >= "A" && ch <= "Z") return fontSizeMm * 0.68;
    return fontSizeMm * avgCharFactor;
  };
  const measureWidth = (s: string) => {
    let w = 0;
    for (const ch of s) w += approxCharWidthMm(ch);
    return w;
  };

  const paragraphs = source.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureWidth(candidate) <= widthMm) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (measureWidth(word) <= widthMm) {
          current = word;
        } else {
          // Break exceptionally long unbroken tokens safely
          let chunk = "";
          for (const ch of word) {
            if (measureWidth(chunk + ch) > widthMm && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
  }

  if (maxLines && lines.length > maxLines) {
    const trimmed = lines.slice(0, maxLines);
    const last = trimmed[maxLines - 1] ?? "";
    trimmed[maxLines - 1] = last.length > 3 ? `${last.slice(0, Math.max(1, last.length - 1))}…` : `${last}…`;
    return trimmed;
  }

  return lines;
}

export interface QrMatrixData {
  size: number;
  modules: Uint8Array;
}

export function buildQrMatrix(payload: string): QrMatrixData {
  const safePayload = payload.trim() || "https://arclivo.school/verify";
  const qr = QRCode.create(safePayload, { errorCorrectionLevel: "M" });
  return {
    size: qr.modules.size,
    modules: qr.modules.data,
  };
}

export function renderDocumentSceneToSvg(
  scene: DocumentScene,
  options?: {
    pixelWidth?: number;
    pixelHeight?: number;
    className?: string;
    includeFontCss?: boolean;
    serverFontCss?: string;
  },
): string {
  const wAttr = options?.pixelWidth ? String(options.pixelWidth) : `${scene.widthMm}mm`;
  const hAttr = options?.pixelHeight ? String(options.pixelHeight) : `${scene.heightMm}mm`;
  // Deterministic scene hash so sibling inline <svg> previews in the browser DOM never collide on gradient/clip IDs
  let h = 2166136261;
  const sig = `${scene.widthMm}|${scene.heightMm}|${scene.nodes.length}|${scene.gradients.map((g) => g.stops.map((s) => s.color).join(",")).join(";")}|${scene.nodes
    .slice(0, 6)
    .map((n) => (n.kind === "text" ? n.text.slice(0, 12) : n.kind))
    .join("|")}`;
  for (let i = 0; i < sig.length; i += 1) {
    h ^= sig.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const idPrefix = `s${(h >>> 0).toString(36)}_`;
  const scopeId = (id: string) => `${idPrefix}${id}`;
  const defsParts: string[] = [];

  for (const grad of scene.gradients) {
    const stops = grad.stops
      .map(
        (s) =>
          `<stop offset="${s.offsetPct}%" stop-color="${escapeXml(s.color)}"${
            s.opacity !== undefined ? ` stop-opacity="${s.opacity}"` : ""
          }/>`,
      )
      .join("");
    defsParts.push(
      `<linearGradient id="${escapeXml(scopeId(grad.id))}" x1="${grad.x1Pct}%" y1="${grad.y1Pct}%" x2="${grad.x2Pct}%" y2="${grad.y2Pct}%">${stops}</linearGradient>`,
    );
  }

  for (const clip of scene.clips) {
    if (clip.circle) {
      const r = Math.min(clip.wMm, clip.hMm) / 2;
      defsParts.push(
        `<clipPath id="${escapeXml(scopeId(clip.id))}"><circle cx="${clip.xMm + clip.wMm / 2}" cy="${clip.yMm + clip.hMm / 2}" r="${r}"/></clipPath>`,
      );
    } else {
      defsParts.push(
        `<clipPath id="${escapeXml(scopeId(clip.id))}"><rect x="${clip.xMm}" y="${clip.yMm}" width="${clip.wMm}" height="${clip.hMm}"${
          clip.rxMm ? ` rx="${clip.rxMm}" ry="${clip.rxMm}"` : ""
        }/></clipPath>`,
      );
    }
  }

  let autoClipIdx = 0;
  const bodyParts: string[] = [];

  for (const node of scene.nodes) {
    switch (node.kind) {
      case "rect": {
        const fill = node.fillGradientId ? `url(#${escapeXml(scopeId(node.fillGradientId))})` : escapeXml(node.fill ?? "none");
        const attrs = [
          `x="${node.xMm}"`,
          `y="${node.yMm}"`,
          `width="${node.wMm}"`,
          `height="${node.hMm}"`,
          node.rxMm ? `rx="${node.rxMm}" ry="${node.rxMm}"` : "",
          `fill="${fill}"`,
          node.fillOpacity !== undefined ? `fill-opacity="${node.fillOpacity}"` : "",
          node.stroke ? `stroke="${escapeXml(node.stroke)}"` : "",
          node.strokeWidthMm ? `stroke-width="${node.strokeWidthMm}"` : "",
          node.strokeOpacity !== undefined ? `stroke-opacity="${node.strokeOpacity}"` : "",
          node.dashMm?.length ? `stroke-dasharray="${node.dashMm.join(" ")}"` : "",
          node.clipId ? `clip-path="url(#${escapeXml(scopeId(node.clipId))})"` : "",
        ]
          .filter(Boolean)
          .join(" ");
        bodyParts.push(`<rect ${attrs}/>`);
        break;
      }
      case "circle": {
        const fill = node.fillGradientId ? `url(#${escapeXml(scopeId(node.fillGradientId))})` : escapeXml(node.fill ?? "none");
        const attrs = [
          `cx="${node.cxMm}"`,
          `cy="${node.cyMm}"`,
          `r="${node.rMm}"`,
          `fill="${fill}"`,
          node.fillOpacity !== undefined ? `fill-opacity="${node.fillOpacity}"` : "",
          node.stroke ? `stroke="${escapeXml(node.stroke)}"` : "",
          node.strokeWidthMm ? `stroke-width="${node.strokeWidthMm}"` : "",
          node.strokeOpacity !== undefined ? `stroke-opacity="${node.strokeOpacity}"` : "",
          node.dashMm?.length ? `stroke-dasharray="${node.dashMm.join(" ")}"` : "",
          node.clipId ? `clip-path="url(#${escapeXml(scopeId(node.clipId))})"` : "",
        ]
          .filter(Boolean)
          .join(" ");
        bodyParts.push(`<circle ${attrs}/>`);
        break;
      }
      case "line": {
        const attrs = [
          `x1="${node.x1Mm}"`,
          `y1="${node.y1Mm}"`,
          `x2="${node.x2Mm}"`,
          `y2="${node.y2Mm}"`,
          `stroke="${escapeXml(node.stroke)}"`,
          `stroke-width="${node.strokeWidthMm}"`,
          node.strokeOpacity !== undefined ? `stroke-opacity="${node.strokeOpacity}"` : "",
          node.dashMm?.length ? `stroke-dasharray="${node.dashMm.join(" ")}"` : "",
        ]
          .filter(Boolean)
          .join(" ");
        bodyParts.push(`<line ${attrs}/>`);
        break;
      }
      case "polygon": {
        const fill = node.fillGradientId ? `url(#${escapeXml(scopeId(node.fillGradientId))})` : escapeXml(node.fill ?? "none");
        const pts = node.pointsMm.map(([x, y]) => `${x},${y}`).join(" ");
        const attrs = [
          `points="${pts}"`,
          `fill="${fill}"`,
          node.fillOpacity !== undefined ? `fill-opacity="${node.fillOpacity}"` : "",
          node.stroke ? `stroke="${escapeXml(node.stroke)}"` : "",
          node.strokeWidthMm ? `stroke-width="${node.strokeWidthMm}"` : "",
          node.strokeOpacity !== undefined ? `stroke-opacity="${node.strokeOpacity}"` : "",
          node.clipId ? `clip-path="url(#${escapeXml(scopeId(node.clipId))})"` : "",
        ]
          .filter(Boolean)
          .join(" ");
        bodyParts.push(`<polygon ${attrs}/>`);
        break;
      }
      case "path": {
        const fill = node.fillGradientId ? `url(#${escapeXml(scopeId(node.fillGradientId))})` : escapeXml(node.fill ?? "none");
        const attrs = [
          `d="${escapeXml(node.d)}"`,
          `fill="${fill}"`,
          node.fillOpacity !== undefined ? `fill-opacity="${node.fillOpacity}"` : "",
          node.stroke ? `stroke="${escapeXml(node.stroke)}"` : "",
          node.strokeWidthMm ? `stroke-width="${node.strokeWidthMm}"` : "",
          node.strokeOpacity !== undefined ? `stroke-opacity="${node.strokeOpacity}"` : "",
          node.clipId ? `clip-path="url(#${escapeXml(scopeId(node.clipId))})"` : "",
        ]
          .filter(Boolean)
          .join(" ");
        bodyParts.push(`<path ${attrs}/>`);
        break;
      }
      case "text": {
        const fontSizeMm = (node.fontSizePt * 25.4) / 72;
        const lineHeight = node.lineHeight ?? 1.28;
        const lines = wrapTextToLines(
          node.text,
          node.wMm,
          node.fontSizePt,
          node.fontPreset,
          node.maxLines,
          node.uppercase,
        );
        if (lines.length === 0) break;
        const align = node.align ?? "left";
        const anchor = align === "center" ? "middle" : align === "right" ? "end" : "start";
        const anchorX = align === "center" ? node.xMm + node.wMm / 2 : align === "right" ? node.xMm + node.wMm : node.xMm;
        const fontFamily = FONT_PRESET_CSS_FAMILIES[node.fontPreset];
        const firstBaselineY = node.yMm + fontSizeMm * 0.85;
        const tspans = lines
          .map((line, i) => {
            const dy = i === 0 ? 0 : fontSizeMm * lineHeight;
            return `<tspan x="${anchorX}" dy="${dy}">${escapeXml(line || " ")}</tspan>`;
          })
          .join("");
        const transform = node.rotateDeg
          ? ` transform="rotate(${node.rotateDeg} ${node.xMm + node.wMm / 2} ${node.yMm + (node.hMm ?? fontSizeMm) / 2})"`
          : "";
        const attrs = [
          `x="${anchorX}"`,
          `y="${firstBaselineY}"`,
          `text-anchor="${anchor}"`,
          `font-family="${escapeXml(fontFamily)}"`,
          `font-size="${fontSizeMm}"`,
          `font-weight="${node.fontWeight ?? "400"}"`,
          node.fontStyle === "italic" ? `font-style="italic"` : "",
          `fill="${escapeXml(node.color)}"`,
          node.opacity !== undefined ? `fill-opacity="${node.opacity}"` : "",
          node.letterSpacingEm ? `letter-spacing="${node.letterSpacingEm}em"` : "",
        ]
          .filter(Boolean)
          .join(" ");
        bodyParts.push(`<text ${attrs}${transform}>${tspans}</text>`);
        break;
      }
      case "image": {
        if (!node.src) break;
        const clipId = `${idPrefix}imgclip_${++autoClipIdx}`;
        const rx = node.shape === "rounded" ? node.rxMm ?? Math.min(node.wMm, node.hMm) * 0.14 : 0;
        if (node.shape === "circle") {
          const r = Math.min(node.wMm, node.hMm) / 2;
          defsParts.push(
            `<clipPath id="${clipId}"><circle cx="${node.xMm + node.wMm / 2}" cy="${node.yMm + node.hMm / 2}" r="${r}"/></clipPath>`,
          );
        } else {
          defsParts.push(
            `<clipPath id="${clipId}"><rect x="${node.xMm}" y="${node.yMm}" width="${node.wMm}" height="${node.hMm}"${
              rx > 0 ? ` rx="${rx}" ry="${rx}"` : ""
            }/></clipPath>`,
          );
        }
        const zoom = Math.max(1, node.zoom ?? 1);
        const panX = (node.offsetX ?? 0) * node.wMm;
        const panY = (node.offsetY ?? 0) * node.hMm;
        const drawW = node.wMm * zoom;
        const drawH = node.hMm * zoom;
        const drawX = node.xMm - (drawW - node.wMm) / 2 + panX;
        const drawY = node.yMm - (drawH - node.hMm) / 2 + panY;
        const par = node.fit === "contain" ? "xMidYMid meet" : "xMidYMid slice";
        bodyParts.push(
          `<image href="${escapeXml(node.src)}" x="${drawX}" y="${drawY}" width="${drawW}" height="${drawH}" preserveAspectRatio="${par}" clip-path="url(#${clipId})"${
            node.opacity !== undefined ? ` opacity="${node.opacity}"` : ""
          }/>`,
        );
        if (node.borderColor && node.borderWidthMm) {
          if (node.shape === "circle") {
            const r = Math.min(node.wMm, node.hMm) / 2;
            bodyParts.push(
              `<circle cx="${node.xMm + node.wMm / 2}" cy="${node.yMm + node.hMm / 2}" r="${r}" fill="none" stroke="${escapeXml(node.borderColor)}" stroke-width="${node.borderWidthMm}"/>`,
            );
          } else {
            bodyParts.push(
              `<rect x="${node.xMm}" y="${node.yMm}" width="${node.wMm}" height="${node.hMm}"${
                rx > 0 ? ` rx="${rx}" ry="${rx}"` : ""
              } fill="none" stroke="${escapeXml(node.borderColor)}" stroke-width="${node.borderWidthMm}"/>`,
            );
          }
        }
        break;
      }
      case "qr": {
        const matrix = buildQrMatrix(node.payload);
        const qz = node.quietZoneModules ?? 2;
        const totalMods = matrix.size + qz * 2;
        const cell = node.sizeMm / totalMods;
        const bg = node.bgColor ?? "#FFFFFF";
        const fg = node.fgColor ?? "#0F172A";
        const rects: string[] = [
          `<rect x="${node.xMm}" y="${node.yMm}" width="${node.sizeMm}" height="${node.sizeMm}" rx="0.8" fill="${escapeXml(bg)}"/>`,
        ];
        let dPath = "";
        for (let r = 0; r < matrix.size; r += 1) {
          for (let c = 0; c < matrix.size; c += 1) {
            if (matrix.modules[r * matrix.size + c]) {
              const rx = (node.xMm + (c + qz) * cell).toFixed(3);
              const ry = (node.yMm + (r + qz) * cell).toFixed(3);
              const cw = (cell + 0.015).toFixed(3);
              dPath += `M${rx},${ry}h${cw}v${cw}h-${cw}z`;
            }
          }
        }
        if (dPath) {
          rects.push(`<path d="${dPath}" fill="${escapeXml(fg)}"/>`);
        }
        bodyParts.push(`<g>${rects.join("")}</g>`);
        break;
      }
    }
  }

  const styleBlock = options?.serverFontCss ? `<style>${options.serverFontCss}</style>` : "";
  const defsBlock = defsParts.length > 0 ? `<defs>${defsParts.join("")}</defs>` : "";
  const classAttr = options?.className ? ` class="${escapeXml(options.className)}"` : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${wAttr}" height="${hAttr}" viewBox="0 0 ${scene.widthMm} ${scene.heightMm}"${classAttr}>${styleBlock}${defsBlock}${bodyParts.join("")}</svg>`;
}
