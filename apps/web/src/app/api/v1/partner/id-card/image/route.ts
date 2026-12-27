import QRCode from "qrcode";
import sharp from "sharp";
import { arclivoMark } from "@/server/arclivo-mark";
import { getSalesPartnerProfile } from "@/server/marketing/sales-partner-profile.service";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function xml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

export async function GET(request: Request) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try {
    const profile = await getSalesPartnerProfile(actor);
    const origin = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/+$/, "");
    const verifyUrl = `${origin}/partner/verify/${encodeURIComponent(profile.partnerId)}`;
    const qr = await QRCode.toBuffer(verifyUrl, { errorCorrectionLevel: "Q", width: 280, margin: 1 });
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600"><rect width="960" height="600" rx="36" fill="#f8fafc"/><path d="M36 0h888a36 36 0 0 1 36 36v112H0V36A36 36 0 0 1 36 0" fill="#0f172a"/><text x="64" y="76" fill="#fff" font-family="Arial,sans-serif" font-size="42" font-weight="700">ARCLIVO</text><text x="64" y="120" fill="#cbd5e1" font-family="Arial,sans-serif" font-size="22">SALES PARTNER IDENTIFICATION</text><text x="64" y="224" fill="#0f172a" font-family="Arial,sans-serif" font-size="42" font-weight="700">${xml(profile.displayName)}</text><text x="64" y="272" fill="#334155" font-family="Arial,sans-serif" font-size="24">Sales Partner</text><text x="64" y="354" fill="#64748b" font-family="Arial,sans-serif" font-size="18">PARTNER ID</text><text x="64" y="395" fill="#0f172a" font-family="Arial,sans-serif" font-size="30" font-weight="700">${xml(profile.partnerId)}</text><text x="64" y="470" fill="#334155" font-family="Arial,sans-serif" font-size="20">Territory: ${xml([profile.city, profile.workingArea, profile.state].filter(Boolean).join(", ") || "Not assigned")}</text><text x="64" y="535" fill="#64748b" font-family="Arial,sans-serif" font-size="17">Scan to verify current partner status</text></svg>`);
    const logo = await arclivoMark(120).png().toBuffer();
    const image = await sharp(svg).composite([
      { input: logo, left: 800, top: 14 },
      { input: qr, left: 650, top: 230 },
    ]).png().toBuffer();
    return new Response(new Uint8Array(image), { headers: {
      "Content-Type": "image/png", "Content-Disposition": `attachment; filename="${profile.partnerId}.png"`,
      "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) { return respondSalesApiError(error, "PARTNER_ID_CARD_IMAGE_FAILED", "Could not generate the partner ID card image."); }
}
