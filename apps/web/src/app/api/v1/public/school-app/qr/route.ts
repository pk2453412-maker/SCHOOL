import QRCode from "qrcode";
import { resolvePublicSchoolApplication } from "@/server/mobile-app-distribution.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const hostname = request.headers.get("x-arclivo-public-hostname");
  const school = hostname ? await resolvePublicSchoolApplication(hostname) : null;
  if (!school) return new Response(null, { status: 404 });
  const png = await QRCode.toBuffer(`https://${hostname}/download-app`, { width: 300, errorCorrectionLevel: "Q", margin: 4 });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store", Vary: "Host" } });
}
