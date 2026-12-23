import QRCode from "qrcode";
import { z } from "zod";
import { errorResponse } from "@/server/api-response";
import { getSchoolAppSettings } from "@/server/school-app-settings";
import { loadPublicWebsiteMediaBytes } from "@/server/school/website-media.service";
import sharp from "sharp";
import { createInstallationPoster, installPath } from "@/server/school-app-print";

export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const options = z.object({ purpose: z.enum(["general", "android", "iphone"]).default("general"), format: z.enum(["png", "svg", "pdf"]).default("png") }).strict().safeParse(params);
  if (!options.success) return errorResponse("INVALID_FORMAT", "Invalid print format or purpose.", 400);
  const requiredPerm = options.data.format === "pdf" ? "school.mobile_app.download_poster" : "school.mobile_app.download_qr";
  const settings = await getSchoolAppSettings(requiredPerm);
  if (!settings?.origin || !settings.app || !settings.published) return errorResponse("UNAVAILABLE", "School installation materials are unavailable.", 404);
  const { purpose, format } = options.data;
  const url = settings.origin + installPath[format === "pdf" ? "general" : purpose];
  const headers = { "Content-Disposition": `attachment; filename="school-app-${purpose}.${format}"`,
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (format === "svg") return new Response(await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "Q", margin: 4 }),
    { headers: { ...headers, "Content-Type": "image/svg+xml" } });
  const logoId = format === "pdf" ? settings.published.logoAssetId : null;
  const media = logoId ? await loadPublicWebsiteMediaBytes(settings.schoolId, logoId) : null;
  const logo = media && ["image/png", "image/jpeg", "image/webp"].includes(media.mimeType) ?
    await sharp(media.bytes, { limitInputPixels: 16_000_000 }).resize(180, 180, { fit: "inside" }).png().toBuffer().catch(() => undefined) : undefined;
  const bytes = format === "pdf" ? await createInstallationPoster({ name: settings.app.school.name,
    applicationName: settings.published.applicationName, brandColor: settings.published.theme?.primary, url, logo,
    contact: settings.published.supportEmail ?? settings.published.supportPhone }) :
    await QRCode.toBuffer(url, { width: 600, errorCorrectionLevel: "Q", margin: 4 });
  return new Response(new Uint8Array(bytes), { headers: { ...headers, "Content-Type": format === "pdf" ? "application/pdf" : "image/png" } });
}
