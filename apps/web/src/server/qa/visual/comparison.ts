import sharp from "sharp";

export type ScreenshotComparisonState = "BASELINE_MISSING" | "VISUAL_MATCH" | "VISUAL_REGRESSION";

export interface ScreenshotComparisonOptions {
  maxChannelDelta?: number;
  maxDifferentPixelRatio?: number;
}

export interface ScreenshotComparisonResult {
  schemaVersion: 1;
  state: ScreenshotComparisonState;
  width: number | null;
  height: number | null;
  changedPixelCount: number;
  differentPixelRatio: number | null;
  threshold: { maxChannelDelta: number; maxDifferentPixelRatio: number };
  affectedRegion: { x: number; y: number; width: number; height: number } | null;
  summary: string;
  differencePng: Buffer | null;
}

interface DecodedPng {
  data: Buffer;
  width: number;
  height: number;
}

async function decode(bytes: Buffer): Promise<DecodedPng> {
  const decoded = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: decoded.data, width: decoded.info.width, height: decoded.info.height };
}

export async function comparePngScreenshots(
  approvedBaseline: Buffer | null,
  currentScreenshot: Buffer,
  options: ScreenshotComparisonOptions = {},
): Promise<ScreenshotComparisonResult> {
  const threshold = {
    maxChannelDelta: options.maxChannelDelta ?? 18,
    maxDifferentPixelRatio: options.maxDifferentPixelRatio ?? 0.001,
  };
  if (
    !Number.isFinite(threshold.maxChannelDelta) ||
    threshold.maxChannelDelta < 0 ||
    threshold.maxChannelDelta > 255
  ) {
    throw new RangeError("maxChannelDelta must be between 0 and 255");
  }
  if (
    !Number.isFinite(threshold.maxDifferentPixelRatio) ||
    threshold.maxDifferentPixelRatio < 0 ||
    threshold.maxDifferentPixelRatio > 1
  ) {
    throw new RangeError("maxDifferentPixelRatio must be between 0 and 1");
  }

  if (!approvedBaseline) {
    const actual = await decode(currentScreenshot);
    return {
      schemaVersion: 1,
      state: "BASELINE_MISSING",
      width: actual.width,
      height: actual.height,
      changedPixelCount: 0,
      differentPixelRatio: null,
      threshold,
      affectedRegion: null,
      summary: "No approved baseline exists; the screenshot is a candidate and requires review.",
      differencePng: null,
    };
  }

  const [baseline, current] = await Promise.all([
    decode(approvedBaseline),
    decode(currentScreenshot),
  ]);
  const width = Math.max(baseline.width, current.width);
  const height = Math.max(baseline.height, current.height);
  const diff = Buffer.alloc(width * height * 4);
  let changedPixelCount = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const inBaseline = x < baseline.width && y < baseline.height;
      const inCurrent = x < current.width && y < current.height;
      let changed = inBaseline !== inCurrent;
      if (inBaseline && inCurrent) {
        const bi = (y * baseline.width + x) * 4;
        const ci = (y * current.width + x) * 4;
        changed = [0, 1, 2, 3].some(
          (channel) =>
            Math.abs(baseline.data[bi + channel]! - current.data[ci + channel]!) >
            threshold.maxChannelDelta,
        );
      }
      const di = (y * width + x) * 4;
      if (changed) {
        changedPixelCount += 1;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
        diff[di] = 255;
        diff[di + 1] = 0;
        diff[di + 2] = 0;
        diff[di + 3] = 255;
      } else {
        diff[di + 3] = 0;
      }
    }
  }

  const differentPixelRatio = changedPixelCount / (width * height);
  const state =
    differentPixelRatio <= threshold.maxDifferentPixelRatio ? "VISUAL_MATCH" : "VISUAL_REGRESSION";
  const differencePng = await sharp(diff, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
  return {
    schemaVersion: 1,
    state,
    width,
    height,
    changedPixelCount,
    differentPixelRatio,
    threshold,
    affectedRegion:
      maxX < 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
    summary: `${changedPixelCount} changed pixels (${(differentPixelRatio * 100).toFixed(4)}% of ${width}×${height}); threshold ${(threshold.maxDifferentPixelRatio * 100).toFixed(4)}%.`,
    differencePng,
  };
}
