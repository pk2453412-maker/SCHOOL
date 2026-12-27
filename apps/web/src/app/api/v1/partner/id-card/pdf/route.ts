import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { arclivoMark } from "@/server/arclivo-mark";
import { getSalesPartnerProfile } from "@/server/marketing/sales-partner-profile.service";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try {
    const profile = await getSalesPartnerProfile(actor);
    const origin = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/+$/, "");
    const verifyUrl = `${origin}/partner/verify/${encodeURIComponent(profile.partnerId)}`;
    const qr = await QRCode.toBuffer(verifyUrl, { errorCorrectionLevel: "Q", width: 400, margin: 2 });
    const logo = await arclivoMark(120).png().toBuffer();
    const bytes = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: [360, 240], margin: 20, info: { Title: `Sales Partner ID ${profile.partnerId}` } });
      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.once("end", () => resolve(Buffer.concat(chunks)));
      doc.once("error", reject);
      doc.rect(0, 0, 360, 240).fill("#f8fafc");
      doc.rect(0, 0, 360, 52).fill("#0f172a");
      doc.image(logo, 300, 6, { width: 40, height: 40 });
      doc.fillColor("#ffffff").fontSize(17).font("Helvetica-Bold").text("ARCLIVO", 20, 17);
      doc.fontSize(10).font("Helvetica").text("SALES PARTNER IDENTIFICATION", 20, 37);
      doc.fillColor("#0f172a").fontSize(17).font("Helvetica-Bold").text(profile.displayName, 20, 72, { width: 225 });
      doc.fontSize(11).font("Helvetica").text("Sales Partner", 20, 99);
      doc.fontSize(10).font("Helvetica-Bold").text("PARTNER ID", 20, 127);
      doc.fontSize(14).text(profile.partnerId, 20, 143);
      doc.fontSize(9).font("Helvetica").text(`Territory: ${[profile.city, profile.workingArea, profile.state].filter(Boolean).join(", ") || "Not assigned"}`, 20, 171, { width: 215 });
      doc.fontSize(9).text("Scan to verify current status", 20, 201);
      doc.image(qr, 266, 72, { fit: [74, 74] });
      doc.fontSize(8).text("Status changes are shown online.", 248, 155, { width: 110, align: "center" });
      doc.end();
    });
    return new Response(new Uint8Array(bytes), { headers: {
      "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${profile.partnerId}.pdf"`,
      "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) { return respondSalesApiError(error, "PARTNER_ID_CARD_FAILED", "Could not generate the partner ID card."); }
}
