import { NextResponse } from "next/server";
import { renderBrandedPng } from "@arclivo/app-generator/assets";
import { loadSchoolPwaRelease } from "@/server/school-pwa-release";
import { loadPublicWebsiteMediaBytes } from "@/server/school/website-media.service";
import sharp from "sharp";

const ICON_SIZES = new Map<string, { size: number; maskable: boolean }>([
  ["icon-192.png", { size: 192, maskable: false }],
  ["icon-512.png", { size: 512, maskable: false }],
  ["maskable-512.png", { size: 512, maskable: true }],
  ["apple-touch-icon.png", { size: 180, maskable: false }],
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ schoolSlug: string; fileName: string }> },
) {
  const { schoolSlug, fileName } = await context.params;
  const spec = ICON_SIZES.get(fileName);
  if (!spec) return NextResponse.json({ error: "Unsupported icon size." }, { status: 404 });

  const release = await loadSchoolPwaRelease(schoolSlug);
  if (!release) return new Response(null, { status: 404 });

  const logo = release.logoAssetId
    ? await loadPublicWebsiteMediaBytes(release.schoolId, release.logoAssetId).catch(() => null)
    : null;
  const background = release.primaryColor || release.manifest.theme_color;
  const padding = Math.floor(spec.size * (spec.maskable ? 0.18 : 0.08));
  const image =
    logo && ["image/png", "image/jpeg", "image/webp"].includes(logo.mimeType)
      ? await sharp(logo.bytes, { limitInputPixels: 16_000_000 })
          .resize(spec.size - 2 * padding, spec.size - 2 * padding, { fit: "contain", background })
          .extend({ top: padding, left: padding, right: padding, bottom: padding, background })
          .png()
          .toBuffer()
          .catch(() => null)
      : null;

  const fallbackBytes = renderBrandedPng({
    width: spec.size,
    height: spec.size,
    primaryColor: release.primaryColor,
    secondaryColor: release.secondaryColor,
    backgroundColor: release.backgroundColor,
    maskable: spec.maskable,
  });

  return new NextResponse(new Uint8Array(image ?? fallbackBytes), {
    status: 200,
    headers: {
      "content-type": "image/png",
      "cache-control": "private, no-store",
      vary: "Host",
      "x-content-type-options": "nosniff",
    },
  });
}
