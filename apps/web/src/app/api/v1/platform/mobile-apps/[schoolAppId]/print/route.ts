import QRCode from "qrcode";
import sharp from "sharp";
import { z } from "zod";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse } from "@/server/api-response";
import { resolvePublicSchoolApplication } from "@/server/mobile-app-distribution.service";
import { createInstallationPoster, installPath } from "@/server/school-app-print";
import { getSchoolMobileAppDetail, loadAuthenticatedBrandAsset } from "@/server/white-label/mobile-apps.service";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";

export const dynamic = "force-dynamic";

const printQuerySchema = z.object({
  purpose: z.enum(["general", "android", "iphone"]).default("general"),
  format: z.enum(["png", "svg", "pdf"]).default("png"),
  preview: z.enum(["0", "1"]).default("0"),
  language: z.enum(["en", "hi", "bilingual"]).default("bilingual"),
  theme: z.enum(["premium-white", "modern-navy", "school-brand", "minimal-print"]).default("premium-white"),
}).strict();

export async function GET(request: Request, context: { params: Promise<{ schoolAppId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  const query = printQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return errorResponse("INVALID_FORMAT", "Choose a supported QR purpose and file format.", 400);

  try {
    const application = await getSchoolMobileAppDetail(actor, schoolAppId);
    const domain = application.school.domains.find((item) =>
      item.isPrimary && item.lifecycleStatus === "ACTIVE" && item.routingStatus === "ACTIVE" &&
      item.verificationStatus === "VERIFIED" && ["ACTIVE", "ISSUED", "RENEWING", "EXPIRING"].includes(item.certificateStatus),
    ) ?? application.school.domains.find((item) =>
      item.lifecycleStatus === "ACTIVE" && item.routingStatus === "ACTIVE" &&
      item.verificationStatus === "VERIFIED" && ["ACTIVE", "ISSUED", "RENEWING", "EXPIRING"].includes(item.certificateStatus),
    );
    if (!domain) return errorResponse("PUBLIC_DOMAIN_UNAVAILABLE", "A verified, routed HTTPS school domain is required before public installation materials can be generated.", 409);

    const publicApplication = await resolvePublicSchoolApplication(domain.normalizedHostname);
    if (!publicApplication || publicApplication.schoolId !== application.school.id || publicApplication.applicationId !== application.id) {
      return errorResponse("PUBLIC_DOWNLOAD_UNAVAILABLE", "The public school download page is not currently available for this application.", 409);
    }

    const url = `https://${domain.normalizedHostname}${installPath[query.data.purpose]}`;
    const responseHeaders = {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `${query.data.preview === "1" && query.data.format !== "pdf" ? "inline" : "attachment"}; filename="school-app-${query.data.purpose}.${query.data.format}"`,
      "X-Content-Type-Options": "nosniff",
    };
    if (query.data.format === "svg") {
      const svg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "Q", margin: 4 });
      return new Response(svg, { headers: { ...responseHeaders, "Content-Type": "image/svg+xml" } });
    }
    if (query.data.format === "png") {
      const png = await QRCode.toBuffer(url, { errorCorrectionLevel: "Q", width: 1200, margin: 4 });
      return new Response(new Uint8Array(png), { headers: { ...responseHeaders, "Content-Type": "image/png" } });
    }

    const logoAsset = application.branding?.logoAssetKey
      ? await loadAuthenticatedBrandAsset(actor, application.id, "logo").catch(() => null)
      : null;
    const logo = logoAsset && ["image/png", "image/jpeg", "image/webp"].includes(logoAsset.mimeType)
      ? await sharp(logoAsset.bytes, { limitInputPixels: 16_000_000 }).resize(360, 360, { fit: "inside" }).png().toBuffer().catch(() => undefined)
      : undefined;
    const pdf = await createInstallationPoster({
      name: application.school.name,
      url,
      contact: application.branding?.supportEmail ?? application.branding?.supportPhone ?? null,
      logo,
      language: query.data.language,
      theme: query.data.theme,
      primaryColor: application.branding?.primaryColor,
    });
    return new Response(new Uint8Array(pdf), { headers: { ...responseHeaders, "Content-Type": "application/pdf" } });
  } catch (error) {
    return handleMobileAppApiError(error, "PRINT_MATERIALS_FAILED", "Could not generate school installation materials.");
  }
}
