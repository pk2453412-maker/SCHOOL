import type { SchoolStudioConfig } from "../schemas/studio-config";
import { pickAccessibleForeground } from "@arclivo/website-builder";

export async function exportStudioConceptPreviewPng(input: {
  config: SchoolStudioConfig;
  templateName: string;
}): Promise<Blob | null> {
  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  canvas.width = 1440;
  canvas.height = 860;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const { config, templateName } = input;
  const primaryText = pickAccessibleForeground(config.primaryColor);
  const secondaryText = pickAccessibleForeground(config.secondaryColor);

  // Canvas Background
  ctx.fillStyle = "#F5F3EE";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Architectural Top Strip
  ctx.fillStyle = "#161B22";
  ctx.fillRect(0, 0, canvas.width, 64);

  ctx.fillStyle = "#FFCB70";
  ctx.font = "600 13px monospace";
  ctx.fillText("CONCEPT PREVIEW · ARCLIVO SCHOOL STUDIO · NON-PRODUCTION MOCKUP", 48, 38);

  ctx.fillStyle = "#AEB6C1";
  ctx.font = "400 13px monospace";
  ctx.fillText(config.schoolType.toUpperCase(), 1120, 38);

  // School Brand Plate
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(48, 96, 1344, 152);
  ctx.strokeStyle = "#DCDCD5";
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 96, 1344, 152);

  // Emblem Box or Optional Loaded Safe Raster Logo
  ctx.fillStyle = config.primaryColor;
  ctx.fillRect(80, 128, 88, 88);

  if (config.logoPreviewUrl) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new window.Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("logo load error"));
        el.src = config.logoPreviewUrl!;
      });
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(80, 128, 88, 88);
      ctx.drawImage(img, 86, 134, 76, 76);
    } catch {
      ctx.fillStyle = primaryText;
      ctx.font = "700 32px sans-serif";
      ctx.fillText(config.shortName.slice(0, 2).toUpperCase(), 102, 184);
    }
  } else {
    ctx.fillStyle = primaryText;
    ctx.font = "700 32px sans-serif";
    ctx.fillText(config.shortName.slice(0, 2).toUpperCase(), 102, 184);
  }

  ctx.fillStyle = "#161B22";
  ctx.font = "700 34px sans-serif";
  ctx.fillText(config.schoolName, 196, 166);

  ctx.fillStyle = "#565D69";
  ctx.font = "400 18px sans-serif";
  ctx.fillText(config.tagline || "Connected Campus Identity Preview", 196, 202);

  // Palette Swatches
  const swatches = [
    { label: "PRIMARY", hex: config.primaryColor },
    { label: "SECONDARY", hex: config.secondaryColor },
    { label: "ACCENT", hex: config.accentColor },
  ];
  swatches.forEach((sw, idx) => {
    const x = 1040 + idx * 112;
    ctx.fillStyle = sw.hex;
    ctx.fillRect(x, 128, 96, 48);
    ctx.fillStyle = "#161B22";
    ctx.font = "600 11px monospace";
    ctx.fillText(sw.label, x, 196);
    ctx.fillStyle = "#565D69";
    ctx.fillText(sw.hex, x, 214);
  });

  // Left: Website Concept Plate
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(48, 280, 820, 496);
  ctx.strokeStyle = "#161B22";
  ctx.strokeRect(48, 280, 820, 496);

  ctx.fillStyle = config.secondaryColor;
  ctx.fillRect(48, 280, 820, 64);
  ctx.fillStyle = secondaryText;
  ctx.font = "600 18px sans-serif";
  ctx.fillText(`${config.schoolName} — ${templateName}`, 76, 318);

  ctx.fillStyle = config.primaryColor;
  ctx.fillRect(80, 384, 756, 220);
  ctx.fillStyle = primaryText;
  ctx.font = "700 30px sans-serif";
  ctx.fillText(config.schoolName, 112, 464);
  ctx.font = "400 18px sans-serif";
  ctx.fillText(config.tagline.slice(0, 68), 112, 504);

  ctx.fillStyle = "#F5F3EE";
  ctx.fillRect(80, 632, 240, 110);
  ctx.fillRect(338, 632, 240, 110);
  ctx.fillRect(596, 632, 240, 110);
  ctx.fillStyle = "#161B22";
  ctx.font = "600 14px sans-serif";
  ctx.fillText("Academics & Curriculum", 96, 678);
  ctx.fillText("Admissions Portal", 354, 678);
  ctx.fillText("Public Notices", 612, 678);

  // Right: Android APK Concept + iPhone PWA Concept
  const phones = [
    { x: 900, badge: "ANDROID APK CONCEPT", identifier: `com.arclivolabs.school.${config.shortName.toLowerCase().replace(/[^a-z0-9]/g, "") || "campus"}` },
    { x: 1156, badge: "IPHONE SAFARI PWA", identifier: "/app/launch (Web App)" },
  ];

  phones.forEach((phone) => {
    ctx.fillStyle = config.darkMobilePreview ? "#161B22" : "#FFFFFF";
    ctx.fillRect(phone.x, 280, 236, 496);
    ctx.strokeStyle = "#161B22";
    ctx.lineWidth = 3;
    ctx.strokeRect(phone.x, 280, 236, 496);

    ctx.fillStyle = config.primaryColor;
    ctx.fillRect(phone.x + 12, 296, 212, 132);
    ctx.fillStyle = primaryText;
    ctx.font = "600 11px monospace";
    ctx.fillText(phone.badge, phone.x + 26, 326);
    ctx.font = "700 18px sans-serif";
    ctx.fillText(config.appName.slice(0, 20), phone.x + 26, 366);
    ctx.font = "400 12px sans-serif";
    ctx.fillText(config.shortName, phone.x + 26, 392);

    ctx.fillStyle = config.darkMobilePreview ? "#2C3442" : "#F5F3EE";
    ctx.fillRect(phone.x + 16, 452, 204, 72);
    ctx.fillRect(phone.x + 16, 540, 204, 72);
    ctx.fillRect(phone.x + 16, 628, 204, 72);

    ctx.fillStyle = config.darkMobilePreview ? "#FFFFFF" : "#161B22";
    ctx.font = "600 13px sans-serif";
    ctx.fillText("Attendance · Today", phone.x + 30, 492);
    ctx.fillText("Fee Receipts · Ledger", phone.x + 30, 580);
    ctx.fillText("Homework & Timetable", phone.x + 30, 668);

    ctx.fillStyle = config.darkMobilePreview ? "#AEB6C1" : "#565D69";
    ctx.font = "400 10px monospace";
    ctx.fillText(phone.identifier.slice(0, 30), phone.x + 16, 750);
  });

  // Footer Disclosure
  ctx.fillStyle = "#565D69";
  ctx.font = "400 12px sans-serif";
  ctx.fillText(
    "Concept visualization generated locally in browser for institutional exploration. Does not publish live websites, create tenant records, or build APK packages.",
    48,
    820,
  );

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}
