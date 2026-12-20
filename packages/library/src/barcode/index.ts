/**
 * Pure TypeScript ISO/IEC 15417 Code 128B encoder & round-trip decoder.
 * Zero external dependencies — renders crisply in SVG previews AND pdfkit vector PDFs.
 * Supports printable ASCII 32..126 (all standard library barcodes & accession numbers).
 */

const CODE128_PATTERNS: readonly string[] = [
  "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
  "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
  "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
  "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
  "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
  "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
  "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
  "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
  "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
  "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
  "114131","311141","411131","211412","211214","211232","2331112",
];

const START_B = 104;
const STOP = 106;

const PATTERN_TO_CODE = new Map<string, number>();
CODE128_PATTERNS.forEach((pattern, index) => {
  PATTERN_TO_CODE.set(pattern, index);
});

export interface EncodedCode128 {
  value: string;
  /** Widths of alternating bar/space runs starting with a bar (in modules). */
  widths: number[];
  /** Total symbol width in modules (excluding quiet zones). */
  totalModules: number;
  /** Binary module string: "1" = bar, "0" = space. */
  modules: string;
  /** Computed ISO mod-103 checksum value. */
  checksum: number;
}

export function isEncodableCode128B(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 80) return false;
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code < 32 || code > 126) return false;
  }
  return true;
}

export function encodeCode128B(rawValue: string): EncodedCode128 {
  const value = rawValue.trim();
  if (!isEncodableCode128B(value)) {
    throw new RangeError("Code 128B value must be 1-80 printable ASCII characters.");
  }

  const symbolCodes: number[] = [START_B];
  let checksumSum = START_B;

  for (let i = 0; i < value.length; i += 1) {
    const symbolCode = value.charCodeAt(i) - 32;
    symbolCodes.push(symbolCode);
    checksumSum += symbolCode * (i + 1);
  }

  const checksum = checksumSum % 103;
  symbolCodes.push(checksum);
  symbolCodes.push(STOP);

  const widths: number[] = [];
  let modules = "";
  let totalModules = 0;

  for (const code of symbolCodes) {
    const pattern = CODE128_PATTERNS[code];
    if (!pattern) throw new Error(`Missing Code 128 pattern for code ${code}.`);
    for (let j = 0; j < pattern.length; j += 1) {
      const w = Number(pattern[j]);
      widths.push(w);
      modules += (j % 2 === 0 ? "1" : "0").repeat(w);
      totalModules += w;
    }
  }

  return { value, widths, totalModules, modules, checksum };
}

/**
 * Decodes a Code 128B binary module string ("1"/"0") back to text and validates
 * the Start B symbol, mod-103 checksum, and Stop symbol.
 */
export function decodeCode128B(modules: string): string {
  if (!modules || !/^[01]+$/.test(modules)) {
    throw new Error("Invalid Code 128 module stream.");
  }
  const trimmed = modules.replace(/^0+/, "").replace(/0+$/, "");
  const runs: number[] = [];
  let i = 0;
  while (i < trimmed.length) {
    const ch = trimmed[i]!;
    let len = 1;
    while (i + len < trimmed.length && trimmed[i + len] === ch) len += 1;
    runs.push(len);
    i += len;
  }

  if (runs.length < 19 || (runs.length - 1) % 6 !== 0) {
    throw new Error("Unexpected Code 128 bar/space run count.");
  }

  const symbolCount = (runs.length - 7) / 6;
  const codes: number[] = [];
  for (let s = 0; s < symbolCount; s += 1) {
    const pat = runs.slice(s * 6, s * 6 + 6).join("");
    const code = PATTERN_TO_CODE.get(pat);
    if (code === undefined) throw new Error(`Unrecognized Code 128 pattern: ${pat}`);
    codes.push(code);
  }
  const stopPat = runs.slice(symbolCount * 6).join("");
  if (PATTERN_TO_CODE.get(stopPat) !== STOP) {
    throw new Error("Invalid Code 128 stop symbol.");
  }
  if (codes[0] !== START_B) {
    throw new Error("Only Code 128B start symbol is supported.");
  }

  const payloadCodes = codes.slice(1, -1);
  const checksum = codes[codes.length - 1]!;
  let expectedSum = START_B;
  payloadCodes.forEach((code, idx) => {
    expectedSum += code * (idx + 1);
  });
  if (expectedSum % 103 !== checksum) {
    throw new Error("Code 128B checksum mismatch.");
  }

  return payloadCodes.map((code) => String.fromCharCode(code + 32)).join("");
}

/**
 * Generates horizontal bar segments `{ x, width }` in module coordinates for
 * crisp vector rendering in SVG or pdfkit.
 */
export function getCode128Bars(encoded: EncodedCode128): Array<{ x: number; width: number }> {
  const bars: Array<{ x: number; width: number }> = [];
  let cursor = 0;
  for (let i = 0; i < encoded.widths.length; i += 1) {
    const w = encoded.widths[i]!;
    if (i % 2 === 0) {
      bars.push({ x: cursor, width: w });
    }
    cursor += w;
  }
  return bars;
}

export const BARCODE_LABEL_PRESETS = {
  A4_3x8: { id: "A4_3x8", label: "A4 Sticker Sheet (3 × 8 · 24/page)", cols: 3, rows: 8, marginMm: 10, gapXMm: 3, gapYMm: 2 },
  A4_2x7: { id: "A4_2x7", label: "A4 Wide Labels (2 × 7 · 14/page)", cols: 2, rows: 7, marginMm: 10, gapXMm: 4, gapYMm: 3 },
  A4_4x10: { id: "A4_4x10", label: "A4 Compact Labels (4 × 10 · 40/page)", cols: 4, rows: 10, marginMm: 8, gapXMm: 2, gapYMm: 2 },
  SINGLE: { id: "SINGLE", label: "Single Spine/Cover Label (50 × 25 mm)", cols: 1, rows: 1, marginMm: 2, gapXMm: 0, gapYMm: 0 },
} as const;

export type BarcodeLabelPresetId = keyof typeof BARCODE_LABEL_PRESETS;
