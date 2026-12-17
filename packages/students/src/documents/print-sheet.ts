import type { PrintSheetOptionsInput } from "../schemas/index";
import type { DocumentScene, DocumentSceneNode } from "./scene";

export interface ComputedPrintSheetGrid {
  paperWidthMm: number;
  paperHeightMm: number;
  cardWidthMm: number;
  cardHeightMm: number;
  bleedMm: number;
  cols: number;
  rows: number;
  cardsPerSheet: number;
  usableWidthMm: number;
  usableHeightMm: number;
  offsetXMm: number;
  offsetYMm: number;
  stepXMm: number;
  stepYMm: number;
  fitsOnPaper: boolean;
}

export function calculatePrintSheetGrid(
  cardWidthMm: number,
  cardHeightMm: number,
  rawOptions?: Partial<PrintSheetOptionsInput>,
): ComputedPrintSheetGrid {
  const opts: PrintSheetOptionsInput = {
    paperSize: rawOptions?.paperSize ?? "A4_PORTRAIT",
    marginTopMm: rawOptions?.marginTopMm ?? 10,
    marginRightMm: rawOptions?.marginRightMm ?? 10,
    marginBottomMm: rawOptions?.marginBottomMm ?? 10,
    marginLeftMm: rawOptions?.marginLeftMm ?? 10,
    gapXMm: rawOptions?.gapXMm ?? 6,
    gapYMm: rawOptions?.gapYMm ?? 6,
    bleedMm: rawOptions?.bleedMm ?? 0,
    cropMarks: rawOptions?.cropMarks ?? true,
    sideMode: rawOptions?.sideMode ?? "FRONT",
  };

  const paperWidthMm = opts.paperSize === "A4_LANDSCAPE" ? 297 : 210;
  const paperHeightMm = opts.paperSize === "A4_LANDSCAPE" ? 210 : 297;
  const usableWidthMm = Math.max(0, paperWidthMm - opts.marginLeftMm - opts.marginRightMm);
  const usableHeightMm = Math.max(0, paperHeightMm - opts.marginTopMm - opts.marginBottomMm);

  const cellW = cardWidthMm + opts.bleedMm * 2;
  const cellH = cardHeightMm + opts.bleedMm * 2;

  // Never shrink cards below physical mm dimensions to fit extra cards
  const cols = cellW <= usableWidthMm
    ? Math.max(1, Math.floor((usableWidthMm + opts.gapXMm) / (cellW + opts.gapXMm)))
    : 0;
  const rows = cellH <= usableHeightMm
    ? Math.max(1, Math.floor((usableHeightMm + opts.gapYMm) / (cellH + opts.gapYMm)))
    : 0;

  const totalGridW = cols > 0 ? cols * cellW + (cols - 1) * opts.gapXMm : 0;
  const totalGridH = rows > 0 ? rows * cellH + (rows - 1) * opts.gapYMm : 0;

  // Center grid inside usable area so front & horizontally-mirrored back sheets align on duplex print
  const offsetXMm = opts.marginLeftMm + Math.max(0, (usableWidthMm - totalGridW) / 2) + opts.bleedMm;
  const offsetYMm = opts.marginTopMm + Math.max(0, (usableHeightMm - totalGridH) / 2) + opts.bleedMm;

  return {
    paperWidthMm,
    paperHeightMm,
    cardWidthMm,
    cardHeightMm,
    bleedMm: opts.bleedMm,
    cols,
    rows,
    cardsPerSheet: cols * rows,
    usableWidthMm,
    usableHeightMm,
    offsetXMm,
    offsetYMm,
    stepXMm: cellW + opts.gapXMm,
    stepYMm: cellH + opts.gapYMm,
    fitsOnPaper: cols >= 1 && rows >= 1,
  };
}

export function buildCropMarkNodes(
  xMm: number,
  yMm: number,
  wMm: number,
  hMm: number,
): DocumentSceneNode[] {
  const len = 3.0;
  const gap = 0.8;
  const color = "#64748B";
  const strokeWidthMm = 0.18;
  return [
    // Top-left
    { kind: "line", x1Mm: xMm - gap - len, y1Mm: yMm, x2Mm: xMm - gap, y2Mm: yMm, stroke: color, strokeWidthMm },
    { kind: "line", x1Mm: xMm, y1Mm: yMm - gap - len, x2Mm: xMm, y2Mm: yMm - gap, stroke: color, strokeWidthMm },
    // Top-right
    { kind: "line", x1Mm: xMm + wMm + gap, y1Mm: yMm, x2Mm: xMm + wMm + gap + len, y2Mm: yMm, stroke: color, strokeWidthMm },
    { kind: "line", x1Mm: xMm + wMm, y1Mm: yMm - gap - len, x2Mm: xMm + wMm, y2Mm: yMm - gap, stroke: color, strokeWidthMm },
    // Bottom-left
    { kind: "line", x1Mm: xMm - gap - len, y1Mm: yMm + hMm, x2Mm: xMm - gap, y2Mm: yMm + hMm, stroke: color, strokeWidthMm },
    { kind: "line", x1Mm: xMm, y1Mm: yMm + hMm + gap, x2Mm: xMm, y2Mm: yMm + hMm + gap + len, stroke: color, strokeWidthMm },
    // Bottom-right
    { kind: "line", x1Mm: xMm + wMm + gap, y1Mm: yMm + hMm, x2Mm: xMm + wMm + gap + len, y2Mm: yMm + hMm, stroke: color, strokeWidthMm },
    { kind: "line", x1Mm: xMm + wMm, y1Mm: yMm + hMm + gap, x2Mm: xMm + wMm, y2Mm: yMm + hMm + gap + len, stroke: color, strokeWidthMm },
  ];
}

function translateSceneNodes(scene: DocumentScene, dxMm: number, dyMm: number, gradPrefix: string): {
  gradients: DocumentScene["gradients"];
  nodes: DocumentSceneNode[];
} {
  const gradMap = new Map(scene.gradients.map((g) => [g.id, `${gradPrefix}_${g.id}`]));
  const gradients = scene.gradients.map((g) => ({ ...g, id: gradMap.get(g.id)! }));

  const nodes = scene.nodes.map((node): DocumentSceneNode => {
    switch (node.kind) {
      case "rect":
        return {
          ...node,
          xMm: node.xMm + dxMm,
          yMm: node.yMm + dyMm,
          fillGradientId: node.fillGradientId ? gradMap.get(node.fillGradientId) : undefined,
        };
      case "circle":
        return {
          ...node,
          cxMm: node.cxMm + dxMm,
          cyMm: node.cyMm + dyMm,
          fillGradientId: node.fillGradientId ? gradMap.get(node.fillGradientId) : undefined,
        };
      case "line":
        return {
          ...node,
          x1Mm: node.x1Mm + dxMm,
          y1Mm: node.y1Mm + dyMm,
          x2Mm: node.x2Mm + dxMm,
          y2Mm: node.y2Mm + dyMm,
        };
      case "polygon":
        return {
          ...node,
          pointsMm: node.pointsMm.map(([px, py]) => [px + dxMm, py + dyMm]),
          fillGradientId: node.fillGradientId ? gradMap.get(node.fillGradientId) : undefined,
        };
      case "path": {
        return {
          ...node,
          d: shiftSvgPath(node.d, dxMm, dyMm),
          fillGradientId: node.fillGradientId ? gradMap.get(node.fillGradientId) : undefined,
        };
      }
      case "text":
        return { ...node, xMm: node.xMm + dxMm, yMm: node.yMm + dyMm };
      case "image":
        return { ...node, xMm: node.xMm + dxMm, yMm: node.yMm + dyMm };
      case "qr":
        return { ...node, xMm: node.xMm + dxMm, yMm: node.yMm + dyMm };
    }
  });

  return { gradients, nodes };
}

function shiftSvgPath(d: string, dx: number, dy: number): string {
  const tokens = d.match(/[A-Za-z]|[-+]?\d*\.?\d+/g);
  if (!tokens) return d;
  const out: string[] = [];
  let cmd = "";
  let argIdx = 0;
  for (const tok of tokens) {
    if (/^[A-Za-z]$/.test(tok)) {
      cmd = tok;
      argIdx = 0;
      out.push(tok);
      continue;
    }
    const num = Number(tok);
    if (cmd === "Z" || cmd === "z" || Number.isNaN(num)) {
      out.push(tok);
      continue;
    }
    // Our SVG paths use M, L, Q, C with absolute (x,y) pairs
    if (cmd === "M" || cmd === "L" || cmd === "Q" || cmd === "C") {
      out.push(String(Number((num + (argIdx % 2 === 0 ? dx : dy)).toFixed(3))));
      argIdx += 1;
    } else {
      out.push(tok);
    }
  }
  return out.join(" ");
}

export function composeA4PrintSheetPreviewScene(
  cards: Array<{ front: DocumentScene; back: DocumentScene }>,
  options?: Partial<PrintSheetOptionsInput>,
  sheetSide: "FRONT" | "BACK" = "FRONT",
): { scene: DocumentScene; grid: ComputedPrintSheetGrid } {
  const first = cards[0]?.front;
  const cardW = first?.widthMm ?? 53.98;
  const cardH = first?.heightMm ?? 85.6;
  const grid = calculatePrintSheetGrid(cardW, cardH, options);
  const pageCards = cards.slice(0, Math.max(1, grid.cardsPerSheet));

  const gradients: DocumentScene["gradients"] = [];
  const nodes: DocumentSceneNode[] = [
    { kind: "rect", xMm: 0, yMm: 0, wMm: grid.paperWidthMm, hMm: grid.paperHeightMm, fill: "#FFFFFF" },
  ];

  const isMirroredBack = sheetSide === "BACK";
  pageCards.forEach((pair, idx) => {
    const col = idx % grid.cols;
    const row = Math.floor(idx / grid.cols);
    // Mirror columns horizontally on back side so duplex long-edge flip aligns front & back
    const effectiveCol = isMirroredBack ? grid.cols - 1 - col : col;
    const xMm = grid.offsetXMm + effectiveCol * grid.stepXMm;
    const yMm = grid.offsetYMm + row * grid.stepYMm;

    const sourceScene = isMirroredBack ? pair.back : pair.front;
    const shifted = translateSceneNodes(sourceScene, xMm, yMm, `c${idx}`);
    gradients.push(...shifted.gradients);
    nodes.push(...shifted.nodes);

    if (options?.cropMarks !== false) {
      nodes.push(...buildCropMarkNodes(xMm, yMm, cardW, cardH));
    }
  });

  nodes.push({
    kind: "text",
    xMm: grid.offsetXMm,
    yMm: grid.paperHeightMm - 6,
    wMm: grid.paperWidthMm - grid.offsetXMm * 2,
    text: `Arclivo Print Sheet · ${sheetSide} · ${grid.cols}×${grid.rows} (${cardW}×${cardH} mm physical) · Duplex: flip on long edge`,
    fontPreset: "inter",
    fontSizePt: 6.5,
    color: "#64748B",
    align: "center",
  });

  return {
    scene: {
      widthMm: grid.paperWidthMm,
      heightMm: grid.paperHeightMm,
      gradients,
      clips: [],
      nodes,
    },
    grid,
  };
}
