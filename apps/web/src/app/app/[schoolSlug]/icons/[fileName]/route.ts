import { deflateSync } from "node:zlib";
import { NextResponse } from "next/server";
import { loadSchoolPwaRelease } from "@/server/school-pwa-release";
import { loadPublicWebsiteMediaBytes } from "@/server/school/website-media.service";
import sharp from "sharp";

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunkType = Buffer.from(type, "ascii");
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  chunkType.copy(chunk, 4);
  data instanceof Uint8Array && Buffer.from(data).copy(chunk, 8);
  chunk.writeUInt32BE(crc32(new Uint8Array([...chunkType, ...data])), 8 + data.length);
  return chunk;
}

function createSolidPng(size: number, hex: string): Buffer {
  const value = hex.replace("#", "");
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  const rows = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const rowOffset = y * (size * 4 + 1);
    rows[rowOffset] = 0;
    for (let x = 0; x < size; x += 1) {
      const pixel = rowOffset + 1 + x * 4;
      rows[pixel] = red;
      rows[pixel + 1] = green;
      rows[pixel + 2] = blue;
      rows[pixel + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const signature = Buffer.from([137,80,78,71,13,10,26,10]);
  return Buffer.concat([
    signature,
    Buffer.from(pngChunk("IHDR", ihdr)),
    Buffer.from(pngChunk("IDAT", new Uint8Array(deflateSync(rows)))),
    Buffer.from(pngChunk("IEND", new Uint8Array())),
  ]);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ schoolSlug: string; fileName: string }> },
) {
  const { schoolSlug, fileName } = await context.params;
  const size = fileName === "icon-512.png" || fileName === "maskable-512.png" ? 512 : fileName === "icon-192.png" ? 192 : null;
  if (!size) return NextResponse.json({ error: "Unsupported icon size." }, { status: 404 });

  const release = await loadSchoolPwaRelease(schoolSlug);
  if (!release) return new Response(null, { status: 404 });
  const logo = release.logoAssetId ? await loadPublicWebsiteMediaBytes(release.schoolId, release.logoAssetId) : null;
  const background = release.manifest.theme_color;
  const padding = fileName === "maskable-512.png" ? Math.floor(size * 0.18) : 0;
  const image = logo && ["image/png", "image/jpeg", "image/webp"].includes(logo.mimeType)
    ? await sharp(logo.bytes, { limitInputPixels: 16_000_000 }).resize(size - 2 * padding, size - 2 * padding, { fit: "contain", background })
      .extend({ top: padding, left: padding, right: padding, bottom: padding, background }).png().toBuffer().catch(() => null)
    : null;
  return new NextResponse(new Uint8Array(image ?? createSolidPng(size, background)), {
    status: 200,
    headers: {
      "content-type": "image/png",
      "cache-control": "private, no-store",
      vary: "Host",
      "x-content-type-options": "nosniff",
    },
  });
}
