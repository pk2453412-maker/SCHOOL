import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { parseHexRgb, sanitizeHexColor } from "../branding/branding";
import type { UploadedAssetValidationResult } from "../types/white-label";
import { buildRelativeAssetKey, getWhiteLabelStorageRoots, resolveUnderRoot } from "../storage/paths";

export type BrandAssetRole =
  | "logo"
  | "android-icon"
  | "adaptive-icon"
  | "notification-icon"
  | "iphone-icon"
  | "icon-192"
  | "icon-512"
  | "maskable-512"
  | "apple-touch-icon"
  | "splash"
  | "login-background";

export interface GeneratedAssetFile {
  assetKind: BrandAssetRole;
  fileName: string;
  relativePath: string;
  mimeType: "image/png";
  width: number;
  height: number;
  sizeBytes: number;
  sha256: string;
  bytes: Buffer;
}

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i]!;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const chunkType = Buffer.from(type, "ascii");
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  chunkType.copy(chunk, 4);
  if (data.length > 0) {
    data.copy(chunk, 8);
  }
  const crcInput = Buffer.concat([chunkType, data]);
  chunk.writeUInt32BE(crc32(crcInput), 8 + data.length);
  return chunk;
}

export function renderBrandedPng(options: {
  width: number;
  height: number;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  maskable?: boolean;
  monochromeNotification?: boolean;
}): Buffer {
  const width = Math.max(16, Math.min(2048, Math.trunc(options.width)));
  const height = Math.max(16, Math.min(2048, Math.trunc(options.height)));
  const primary = parseHexRgb(sanitizeHexColor(options.primaryColor, "#4F46E5"));
  const secondary = parseHexRgb(sanitizeHexColor(options.secondaryColor, "#818CF8"));
  const bg = parseHexRgb(sanitizeHexColor(options.backgroundColor, "#FFFFFF"));

  const rows = Buffer.alloc((width * 4 + 1) * height);
  const cx = width / 2;
  const cy = height / 2;
  const emblemRadius = Math.min(width, height) * (options.maskable ? 0.30 : 0.36);
  const innerRadius = emblemRadius * 0.56;
  const frameInset = Math.floor(Math.min(width, height) * 0.08);

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * (width * 4 + 1);
    rows[rowOffset] = 0;
    const dy = y - cy;

    for (let x = 0; x < width; x += 1) {
      const dx = x - cx;
      const pixel = rowOffset + 1 + x * 4;
      const dist = Math.hypot(dx, dy);

      if (options.monochromeNotification) {
        const inBadge = dist <= emblemRadius;
        rows[pixel] = 255;
        rows[pixel + 1] = 255;
        rows[pixel + 2] = 255;
        rows[pixel + 3] = inBadge ? 255 : 0;
        continue;
      }

      const isBorder =
        !options.maskable &&
        (x < frameInset || x >= width - frameInset || y < frameInset || y >= height - frameInset);

      let r = bg.red;
      let g = bg.green;
      let b = bg.blue;

      if (isBorder) {
        r = primary.red;
        g = primary.green;
        b = primary.blue;
      } else if (dist <= innerRadius) {
        r = 255;
        g = 255;
        b = 255;
      } else if (dist <= emblemRadius) {
        r = dx + dy < 0 ? primary.red : secondary.red;
        g = dx + dy < 0 ? primary.green : secondary.green;
        b = dx + dy < 0 ? primary.blue : secondary.blue;
      } else if (options.maskable) {
        r = primary.red;
        g = primary.green;
        b = primary.blue;
      }

      rows[pixel] = r;
      rows[pixel + 1] = g;
      rows[pixel + 2] = b;
      rows[pixel + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const compressed = deflateSync(rows, { level: 6 });
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function inspectImageDimensions(
  bytes: Buffer,
): { mimeType: "image/png" | "image/jpeg" | "image/webp"; width: number; height: number } | null {
  if (bytes.length < 24) return null;

  // PNG: signature + IHDR width (bytes 16..19) + height (bytes 20..23)
  if (bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    return { mimeType: "image/png", width, height };
  }

  // JPEG: FF D8 FF ... find SOF0/SOF2 marker
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1]!;
      const segLength = bytes.readUInt16BE(offset + 2);
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        const height = bytes.readUInt16BE(offset + 5);
        const width = bytes.readUInt16BE(offset + 7);
        return { mimeType: "image/jpeg", width, height };
      }
      if (segLength < 2) break;
      offset += 2 + segLength;
    }
    return { mimeType: "image/jpeg", width: 0, height: 0 };
  }

  // WebP: RIFF....WEBP
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") {
    const chunk = bytes.subarray(12, 16).toString("ascii");
    if (chunk === "VP8 " && bytes.length >= 30) {
      const width = bytes.readUInt16LE(26) & 0x3fff;
      const height = bytes.readUInt16LE(28) & 0x3fff;
      return { mimeType: "image/webp", width, height };
    }
    if (chunk === "VP8L" && bytes.length >= 25) {
      const bits = bytes.readUInt32LE(21);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      return { mimeType: "image/webp", width, height };
    }
    if (chunk === "VP8X" && bytes.length >= 30) {
      const width = 1 + (bytes[24]! | (bytes[25]! << 8) | (bytes[26]! << 16));
      const height = 1 + (bytes[27]! | (bytes[28]! << 8) | (bytes[29]! << 16));
      return { mimeType: "image/webp", width, height };
    }
    return { mimeType: "image/webp", width: 0, height: 0 };
  }

  return null;
}

export function validateUploadedImageBuffer(
  bytes: Buffer,
  declaredMimeType: string,
  requirements: { minWidth?: number; minHeight?: number; maxBytes?: number } = {},
): UploadedAssetValidationResult {
  const maxBytes = requirements.maxBytes ?? MAX_UPLOAD_BYTES;
  if (bytes.length === 0) {
    return { valid: false, mimeType: null, width: null, height: null, sizeBytes: 0, error: "Uploaded file is empty." };
  }
  if (bytes.length > maxBytes) {
    return {
      valid: false,
      mimeType: null,
      width: null,
      height: null,
      sizeBytes: bytes.length,
      error: `Image exceeds ${Math.round(maxBytes / 1048576)} MiB upload limit.`,
    };
  }
  const inspected = inspectImageDimensions(bytes);
  if (!inspected) {
    return {
      valid: false,
      mimeType: null,
      width: null,
      height: null,
      sizeBytes: bytes.length,
      error: "File signature is not a valid PNG, JPEG, or WebP image (SVG and scripts are rejected).",
    };
  }
  if (declaredMimeType && declaredMimeType !== inspected.mimeType) {
    return {
      valid: false,
      mimeType: inspected.mimeType,
      width: inspected.width,
      height: inspected.height,
      sizeBytes: bytes.length,
      error: `Declared MIME type (${declaredMimeType}) does not match binary signature (${inspected.mimeType}).`,
    };
  }
  const minW = requirements.minWidth ?? 96;
  const minH = requirements.minHeight ?? 96;
  if (inspected.width < minW || inspected.height < minH) {
    return {
      valid: false,
      mimeType: inspected.mimeType,
      width: inspected.width,
      height: inspected.height,
      sizeBytes: bytes.length,
      error: `Image dimensions (${inspected.width}x${inspected.height}) are smaller than minimum required ${minW}x${minH}.`,
    };
  }
  return {
    valid: true,
    mimeType: inspected.mimeType,
    width: inspected.width,
    height: inspected.height,
    sizeBytes: bytes.length,
    error: null,
  };
}

export async function generateAndStoreSchoolBrandAssets(input: {
  schoolId: string;
  applicationId: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  brandingVersion: number;
}): Promise<GeneratedAssetFile[]> {
  const specs: Array<{
    assetKind: BrandAssetRole;
    fileName: string;
    width: number;
    height: number;
    maskable?: boolean;
    monochromeNotification?: boolean;
  }> = [
    { assetKind: "logo", fileName: `logo-v${input.brandingVersion}.png`, width: 512, height: 512 },
    { assetKind: "android-icon", fileName: `android-icon-v${input.brandingVersion}.png`, width: 512, height: 512 },
    { assetKind: "adaptive-icon", fileName: `adaptive-icon-v${input.brandingVersion}.png`, width: 512, height: 512, maskable: true },
    { assetKind: "notification-icon", fileName: `notification-icon-v${input.brandingVersion}.png`, width: 96, height: 96, monochromeNotification: true },
    { assetKind: "iphone-icon", fileName: `apple-touch-icon-v${input.brandingVersion}.png`, width: 180, height: 180 },
    { assetKind: "icon-192", fileName: `icon-192-v${input.brandingVersion}.png`, width: 192, height: 192 },
    { assetKind: "icon-512", fileName: `icon-512-v${input.brandingVersion}.png`, width: 512, height: 512 },
    { assetKind: "maskable-512", fileName: `maskable-512-v${input.brandingVersion}.png`, width: 512, height: 512, maskable: true },
    { assetKind: "apple-touch-icon", fileName: `apple-touch-180-v${input.brandingVersion}.png`, width: 180, height: 180 },
    { assetKind: "splash", fileName: `splash-v${input.brandingVersion}.png`, width: 642, height: 1389 },
  ];

  const { appAssetsRoot } = getWhiteLabelStorageRoots();
  const targetDir = resolveUnderRoot(appAssetsRoot, input.schoolId, input.applicationId);
  await mkdir(targetDir, { recursive: true });

  const generated: GeneratedAssetFile[] = [];
  for (const spec of specs) {
    const bytes = renderBrandedPng({
      width: spec.width,
      height: spec.height,
      primaryColor: input.primaryColor,
      secondaryColor: input.secondaryColor,
      backgroundColor: input.backgroundColor,
      maskable: spec.maskable,
      monochromeNotification: spec.monochromeNotification,
    });
    const filePath = resolveUnderRoot(targetDir, spec.fileName);
    await writeFile(filePath, bytes);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    generated.push({
      assetKind: spec.assetKind,
      fileName: spec.fileName,
      relativePath: buildRelativeAssetKey(input.schoolId, input.applicationId, spec.fileName),
      mimeType: "image/png",
      width: spec.width,
      height: spec.height,
      sizeBytes: bytes.length,
      sha256,
      bytes,
    });
  }
  return generated;
}

export async function saveValidatedUploadedAsset(input: {
  schoolId: string;
  applicationId: string;
  assetRole: BrandAssetRole;
  bytes: Buffer;
  declaredMimeType: string;
}): Promise<{
  relativePath: string;
  mimeType: "image/png" | "image/jpeg" | "image/webp";
  width: number | null;
  height: number | null;
  sizeBytes: number;
  sha256: string;
}> {
  const minDim = input.assetRole === "notification-icon" ? 48 : input.assetRole === "splash" ? 256 : 128;
  const check = validateUploadedImageBuffer(input.bytes, input.declaredMimeType, {
    minWidth: minDim,
    minHeight: minDim,
  });
  if (!check.valid || !check.mimeType) {
    throw Object.assign(new Error(check.error ?? "Invalid uploaded image."), { status: 400 });
  }
  const ext = check.mimeType === "image/png" ? "png" : check.mimeType === "image/jpeg" ? "jpg" : "webp";
  const fileName = `${input.assetRole}-${randomUUID()}.${ext}`;
  const { appAssetsRoot } = getWhiteLabelStorageRoots();
  const targetDir = resolveUnderRoot(appAssetsRoot, input.schoolId, input.applicationId);
  await mkdir(targetDir, { recursive: true });
  const destination = resolveUnderRoot(targetDir, fileName);
  await writeFile(destination, input.bytes);
  return {
    relativePath: buildRelativeAssetKey(input.schoolId, input.applicationId, fileName),
    mimeType: check.mimeType,
    width: check.width,
    height: check.height,
    sizeBytes: check.sizeBytes,
    sha256: createHash("sha256").update(input.bytes).digest("hex"),
  };
}

export async function readStoredSchoolAssetBytes(
  schoolId: string,
  relativeKey: string,
): Promise<Buffer | null> {
  const match = /^app-assets\/([a-f0-9-]{36})\/([a-f0-9-]{36})\/([a-zA-Z0-9._-]+)$/.exec(relativeKey);
  if (!match || match[1] !== schoolId) return null;
  const { appAssetsRoot } = getWhiteLabelStorageRoots();
  const filePath = resolveUnderRoot(appAssetsRoot, match[1], match[2]!, match[3]!);
  const info = await stat(filePath).catch(() => null);
  if (!info?.isFile()) return null;
  return readFile(filePath);
}
