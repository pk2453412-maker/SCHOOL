import "server-only";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";

export const installPath = {
  general: "/download-app",
  android: "/download-app/android",
  iphone: "/download-app/iphone",
} as const;

export async function createInstallationPoster(input: {
  name: string;
  applicationName?: string;
  brandColor?: string;
  url: string;
  contact: string | null;
  logo?: Buffer;
}) {
  const png = await QRCode.toBuffer(input.url, { errorCorrectionLevel: "Q", width: 600, margin: 4 });
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: "Download Our School App" } });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.once("end", () => resolve(Buffer.concat(chunks)));
    doc.once("error", reject);
    if (input.logo) {
      doc.image(input.logo, (doc.page.width - 58) / 2, doc.y, { fit: [58, 58], align: "center", valign: "center" });
      doc.y += 64;
    }
    const color = /^#[0-9a-f]{6}$/i.test(input.brandColor ?? "") ? input.brandColor! : "#172554";
    doc.fillColor(color).fontSize(19).text(input.name, { align: "center" });
    doc.moveDown().fillColor("#0f172a").fontSize(27).text("Download Our School App", { align: "center" });
    if (input.applicationName && input.applicationName !== input.name) {
      doc.moveDown(0.25).fontSize(15).text(input.applicationName, { align: "center" });
    }
    doc.moveDown().fontSize(12).text("Scan with your phone to open the school download page.", { align: "center" });
    const imageSize = 235;
    const imageY = doc.y + 16;
    doc.image(png, (doc.page.width - imageSize) / 2, imageY, { width: imageSize });
    doc.y = imageY + imageSize + 16;
    doc.fontSize(13).text("Android: Download the APK and follow Android’s installation prompts.");
    doc.moveDown().text("iPhone: Open in Safari, then choose Add to Home Screen.");
    doc.moveDown().text("Sign in with your school-issued account.");
    doc.moveDown().text(input.url, { link: input.url });
    if (input.contact) doc.moveDown().text(`School support: ${input.contact}`);
    doc.end();
  });
}
