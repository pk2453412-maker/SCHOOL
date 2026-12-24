import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";

export const installPath = {
  general: "/download-app",
  android: "/download-app/android",
  iphone: "/download-app/iphone",
} as const;

function readableBrandText(hexColor: string): string {
  const channels = hexColor.slice(1).match(/.{2}/g)?.map((channel) => Number.parseInt(channel, 16) / 255) ?? [0, 0, 0];
  const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
  const whiteContrast = 1.05 / (luminance + 0.05);
  const darkContrast = (luminance + 0.05) / 0.05;
  return darkContrast >= whiteContrast ? "#10233F" : "#FFFFFF";
}

export async function createInstallationPoster(input: {
  name: string;
  applicationName?: string;
  brandColor?: string;
  url: string;
  contact: string | null;
  logo?: Buffer;
  language?: "en" | "hi" | "bilingual";
  theme?: "premium-white" | "modern-navy" | "school-brand" | "minimal-print";
  primaryColor?: string;
}) {
  const language = input.language ?? "bilingual";
  const theme = input.theme ?? "premium-white";
  const requestedColor = input.primaryColor ?? input.brandColor;
  const primaryColor = /^#[0-9a-f]{6}$/i.test(requestedColor ?? "") ? requestedColor! : "#243B63";
  const needsHindi = language !== "en";
  let devanagariFont: Buffer | null = null;
  if (needsHindi) {
    for (const fontPath of [
      path.resolve(process.cwd(), "public/fonts/student-studio/NotoSansDevanagari-Regular.ttf"),
      path.resolve(process.cwd(), "apps/web/public/fonts/student-studio/NotoSansDevanagari-Regular.ttf"),
    ]) {
      try {
        devanagariFont = await readFile(fontPath);
        break;
      } catch {
        // Try the monorepo and Next app working-directory layouts.
      }
    }
    if (!devanagariFont) throw new Error("The approved Hindi poster font is unavailable on this server.");
  }
  const png = await QRCode.toBuffer(input.url, { errorCorrectionLevel: "Q", width: 600, margin: 4 });
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: "Download Our School App" } });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.once("end", () => resolve(Buffer.concat(chunks)));
    doc.once("error", reject);
    if (devanagariFont) doc.registerFont("SchoolPoster", devanagariFont);
    doc.font(devanagariFont ? "SchoolPoster" : "Helvetica");
    const isNavy = theme === "modern-navy";
    const isBrand = theme === "school-brand";
    const isMinimal = theme === "minimal-print";
    const headerColor = isNavy ? "#10233F" : isBrand ? primaryColor : "#FFFFFF";
    const textColor = isNavy ? "#FFFFFF" : isBrand ? readableBrandText(primaryColor) : "#152338";
    const subtitleColor = isNavy ? "#DCE8F7" : "#526174";
    if (!isMinimal) doc.rect(0, 0, doc.page.width, 116).fill(headerColor);
    doc.fillColor(textColor);
    doc.y = isMinimal ? 52 : 28;
    if (input.logo) {
      doc.image(input.logo, (doc.page.width - 58) / 2, doc.y, { fit: [58, 58], align: "center", valign: "center" });
      doc.y += 64;
    }
    doc.fontSize(18).text(input.name, { align: "center" });
    if (input.applicationName && input.applicationName !== input.name) {
      doc.moveDown(0.25).fontSize(15).text(input.applicationName, { align: "center" });
    }
    const title = language === "hi" ? "स्कूल ऐप डाउनलोड करें" : "Download Our School App";
    const scan = language === "hi" ? "फ़ोन कैमरे से स्कैन करके स्कूल डाउनलोड पेज खोलें।" : "Scan with your phone to open the school download page.";
    doc.moveDown().fontSize(25).text(title, { align: "center" });
    if (language === "bilingual") doc.moveDown(0.25).fontSize(14).text("स्कूल ऐप डाउनलोड करें", { align: "center" });
    doc.moveDown().fontSize(12).fillColor(subtitleColor).text(scan, { align: "center" });
    const imageSize = 235;
    const imageY = doc.y + 16;
    doc.image(png, (doc.page.width - imageSize) / 2, imageY, { width: imageSize });
    doc.y = imageY + imageSize + 16;
    doc.fillColor(textColor).fontSize(12);
    const instructions = language === "hi"
      ? ["Android: APK डाउनलोड करें और Android की स्थापना सूचनाओं का पालन करें।", "iPhone: Safari में खोलें और Add to Home Screen चुनें।", "स्कूल द्वारा जारी खाते से साइन इन करें।"]
      : ["Android: Download the APK and follow Android’s installation prompts.", "iPhone: Open in Safari, then choose Add to Home Screen.", "Sign in with your school-issued account."];
    instructions.forEach((instruction) => doc.moveDown(0.5).text(instruction, { align: "center" }));
    if (language === "bilingual") {
      doc.moveDown().fontSize(10).fillColor(subtitleColor)
        .text("Android: APK डाउनलोड करें और स्थापना के निर्देशों का पालन करें।", { align: "center" })
        .text("iPhone: Safari में खोलें और Add to Home Screen चुनें।", { align: "center" });
    }
    doc.moveDown().fontSize(11).fillColor(textColor).text(input.url, { align: "center", link: input.url });
    if (input.contact) doc.moveDown(0.5).fontSize(10).fillColor(subtitleColor).text(`${language === "hi" ? "स्कूल सहायता" : "School support"}: ${input.contact}`, { align: "center" });
    doc.end();
  });
}
