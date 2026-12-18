// @vitest-environment node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { afterAll, describe, expect, it } from "vitest";
import {
  buildCertificateScene,
  CERTIFICATE_TEMPLATE_PRESETS,
} from "../src/documents/certificate-templates";
import { buildIdCardScenes, ID_CARD_TEMPLATE_PRESETS } from "../src/documents/id-card-templates";
import {
  generateBulkCertificatesPdf,
  generateStudentCertificatePdf,
  generateStudentIdCardPairPdf,
  generateStudentIdCardPrintSheetPdf,
  renderDocumentSceneToPng,
} from "../src/documents/pdf";
import { composeA4PrintSheetPreviewScene } from "../src/documents/print-sheet";
import { mmToPt } from "../src/documents/scene";
import type { StudentCertificateSnapshot } from "../src/types/index";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(packageRoot, "../..");
const runId = (
  process.env.QA_RUN_ID ?? `phase3-${new Date().toISOString().replace(/[:.]/g, "-")}`
).replace(/[^a-zA-Z0-9_-]/g, "-");
const outputRoot = path.resolve(repoRoot, "artifacts/qa/runs", runId, "documents");

function mediaBox(pdf: Buffer): { widthPt: number; heightPt: number } {
  const match = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(pdf.toString("latin1"));
  if (!match) throw new Error("Generated PDF has no page MediaBox");
  return { widthPt: Number(match[1]), heightPt: Number(match[2]) };
}

function pageCount(pdf: Buffer): number {
  return (pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) ?? []).length;
}

async function fixtureImage(color: string): Promise<string> {
  const bytes = await sharp({ create: { width: 96, height: 96, channels: 4, background: color } })
    .png()
    .toBuffer();
  return `data:image/png;base64,${bytes.toString("base64")}`;
}

function idFixture(index: number) {
  return {
    cardNumber: `QA-ID-${String(index + 1).padStart(3, "0")}`,
    studentName: "Aarav Sharma (आरव शर्मा)",
    admissionNumber: `QA-STU-${String(index + 1).padStart(4, "0")}`,
    rollNumber: "19",
    className: "Grade 10",
    sectionName: "A",
    academicSessionName: "2026–2027",
    branchName: "Fictional Main Campus",
    schoolName: "QA Fictional Academy",
    schoolCode: "QA-SCHOOL-001",
    schoolAddress: "100 Sample Road, New Delhi",
    schoolPhone: "+91 11 4000 0000",
    schoolEmail: "qa@example.invalid",
    qrVerifyUrl: `https://example.invalid/qa/verify/${index + 1}`,
    qrShortCode: `QA-${String(index + 1).padStart(4, "0")}`,
    issuedAt: "2026-04-01",
    expiresAt: "2027-03-31",
    isDraftSample: true,
  };
}

function certificateFixture(templateKey: string, index: number): StudentCertificateSnapshot {
  return {
    certificateNumber: `QA-CERT-${String(index + 1).padStart(3, "0")}`,
    certificateType: "ACADEMIC_EXCELLENCE",
    schoolName: "QA Fictional Academy",
    schoolLegalName: "QA Education Trust (Fictional)",
    schoolCode: "QA-SCHOOL-001",
    schoolAddress: "100 Sample Road, New Delhi",
    schoolPhone: "+91 11 4000 0000",
    schoolEmail: "qa@example.invalid",
    educationBoard: "CBSE",
    affiliationNumber: "QA-AFFILIATION-0001",
    branchName: "Fictional Main Campus",
    studentName: "Aarav Sharma (आरव शर्मा)",
    admissionNumber: "QA-STU-0001",
    rollNumber: "19",
    dateOfBirth: "2010-08-14",
    academicSessionName: "2026–2027",
    className: "Grade 10",
    sectionName: "A",
    guardianPrimaryName: "Fictional Parent",
    admissionDate: "2020-04-01",
    issuedAt: "2026-04-01",
    signatoryTitle: "Principal",
    signatoryName: "Dr. Sample Principal",
    remarks: "Fictional QA sample record.",
    title: "Academic Excellence",
    introText: "This certificate is presented to",
    bodyText: "For outstanding fictional academic performance during the 2026–2027 session.",
    closingText: "With appreciation for continued effort.",
    achievement: "Academic Excellence",
    eventName: "QA Recognition Day",
    eventDate: "2026-03-25",
    purpose: "Fictional QA rendering sample",
    qrVerifyUrl: `https://example.invalid/qa/certificate/${index + 1}`,
    qrShortCode: `QA-C-${String(index + 1).padStart(3, "0")}`,
    templateKey: templateKey as StudentCertificateSnapshot["templateKey"],
    design: { templateKey: templateKey as StudentCertificateSnapshot["templateKey"] },
    isDraftWatermark: true,
  };
}

interface GeneratedDocumentArtifact {
  schemaVersion: 1;
  path: string;
  templateVersion: null;
  category: string;
  templateId: string;
  format: string;
  fileValidationStatus: "PASS";
  physicalDimensionStatus: "PASS" | "NOT_APPLICABLE";
  rasterDimensionStatus: "PASS" | "NOT_APPLICABLE";
  contentVerificationStatus: "STRUCTURE_ONLY";
  qrVerificationStatus: "NOT_RUN";
  printValidationStatus: "DIMENSIONS_CHECKED" | "NOT_PRINTED";
  width?: number;
  height?: number;
  pageCount?: number;
  widthMm?: number;
  heightMm?: number;
}

const generatedFiles: GeneratedDocumentArtifact[] = [];

afterAll(async () => {
  if (generatedFiles.length === 0) return;
  await fs.mkdir(outputRoot, { recursive: true });
  const result = {
    schemaVersion: 1,
    runId,
    generatedAt: new Date().toISOString(),
    fixture: "Fictional QA records only; no database or production storage access.",
    fixtureVersion: "fictional-v1",
    manualVisualReview: "PENDING",
    qrDecoding: "NOT_RUN",
    coverage: {
      idCardTemplatesGenerated: ID_CARD_TEMPLATE_PRESETS.length,
      certificateTemplatesGenerated: CERTIFICATE_TEMPLATE_PRESETS.length,
      generatedPdfCount: generatedFiles.filter((entry) => entry.format === "PDF").length,
      generatedPngCount: generatedFiles.filter((entry) => entry.format === "PNG").length,
      contentVerificationStatus: "STRUCTURE_ONLY",
      qrVerificationStatus: "NOT_RUN",
      physicalPrintingStatus: "NOT_RUN",
    },
    generatedFiles,
  };
  await fs.writeFile(
    path.join(outputRoot, "results.json"),
    JSON.stringify(result, null, 2),
    "utf8",
  );
});

describe("Phase 3 real document artifact generation", () => {
  it("generates and validates every registered student ID card and certificate preset", async () => {
    await fs.mkdir(path.join(outputRoot, "id-cards"), { recursive: true });
    await fs.mkdir(path.join(outputRoot, "certificates"), { recursive: true });
    await fs.mkdir(path.join(outputRoot, "print-sheets"), { recursive: true });
    const logo = await fixtureImage("#172554");
    const signature = await fixtureImage("#334155");
    const seal = await fixtureImage("#B8860B");

    expect(ID_CARD_TEMPLATE_PRESETS.length).toBeGreaterThan(0);
    for (const [index, preset] of ID_CARD_TEMPLATE_PRESETS.entries()) {
      const sample = {
        ...idFixture(index),
        schoolLogoSrc: logo,
        signatureImageSrc: signature,
        design: { templateKey: preset.key },
      };
      const { front, back, design } = buildIdCardScenes(sample, { templateKey: preset.key });
      const [frontPng, backPng, pdf] = await Promise.all([
        renderDocumentSceneToPng(front, 300),
        renderDocumentSceneToPng(back, 300),
        generateStudentIdCardPairPdf([sample], {
          templateKey: preset.key,
          sides: "FRONT_AND_BACK",
        }),
      ]);
      expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
      expect(pageCount(pdf)).toBe(2);
      const box = mediaBox(pdf);
      expect(Math.abs(box.widthPt - mmToPt(design.widthMm))).toBeLessThan(0.5);
      expect(Math.abs(box.heightPt - mmToPt(design.heightMm))).toBeLessThan(0.5);
      const [frontMeta, backMeta] = await Promise.all([
        sharp(frontPng).metadata(),
        sharp(backPng).metadata(),
      ]);
      expect(frontMeta.width).toBeGreaterThan(500);
      expect(backMeta.width).toBe(frontMeta.width);
      const stem = `${String(index + 1).padStart(2, "0")}-${preset.key}`;
      for (const [extension, bytes, meta] of [
        ["pdf", pdf, null],
        ["front.png", frontPng, frontMeta],
        ["back.png", backPng, backMeta],
      ] as const) {
        const relative = `id-cards/${stem}.${extension}`;
        await fs.writeFile(path.join(outputRoot, relative), bytes);
        generatedFiles.push({
          schemaVersion: 1,
          path: relative,
          templateVersion: null,
          category: "STUDENT_ID_CARD",
          templateId: preset.key,
          format: extension.endsWith("png") ? "PNG" : "PDF",
          fileValidationStatus: "PASS",
          physicalDimensionStatus: extension === "pdf" ? "PASS" : "NOT_APPLICABLE",
          rasterDimensionStatus: extension.endsWith("png") ? "PASS" : "NOT_APPLICABLE",
          contentVerificationStatus: "STRUCTURE_ONLY",
          qrVerificationStatus: "NOT_RUN",
          printValidationStatus: extension === "pdf" ? "DIMENSIONS_CHECKED" : "NOT_PRINTED",
          ...(meta?.width ? { width: meta.width, height: meta.height } : {}),
          ...(extension === "pdf"
            ? { pageCount: 2, widthMm: design.widthMm, heightMm: design.heightMm }
            : {}),
        });
      }
    }

    expect(CERTIFICATE_TEMPLATE_PRESETS.length).toBeGreaterThan(0);
    const bulkCertificates: Array<{
      snapshot: StudentCertificateSnapshot;
      assets: { schoolLogoSrc: string; signatureImageSrc: string; sealImageSrc: string };
    }> = [];
    for (const [index, preset] of CERTIFICATE_TEMPLATE_PRESETS.entries()) {
      const fixture = certificateFixture(preset.key, index);
      const assets = { schoolLogoSrc: logo, signatureImageSrc: signature, sealImageSrc: seal };
      bulkCertificates.push({ snapshot: fixture, assets });
      const scene = buildCertificateScene(fixture, assets);
      const [png, pdf] = await Promise.all([
        renderDocumentSceneToPng(scene, 140),
        generateStudentCertificatePdf(fixture, assets),
      ]);
      expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
      expect(pageCount(pdf)).toBe(1);
      const box = mediaBox(pdf);
      expect(Math.abs(box.widthPt - mmToPt(scene.widthMm))).toBeLessThan(0.5);
      expect(Math.abs(box.heightPt - mmToPt(scene.heightMm))).toBeLessThan(0.5);
      const pngMeta = await sharp(png).metadata();
      expect(pngMeta.width).toBeGreaterThan(800);
      const stem = `${String(index + 1).padStart(2, "0")}-${preset.key}`;
      for (const [extension, bytes, meta] of [
        ["pdf", pdf, null],
        ["png", png, pngMeta],
      ] as const) {
        const relative = `certificates/${stem}.${extension}`;
        await fs.writeFile(path.join(outputRoot, relative), bytes);
        generatedFiles.push({
          schemaVersion: 1,
          path: relative,
          templateVersion: null,
          category: "STUDENT_CERTIFICATE",
          templateId: preset.key,
          format: extension.toUpperCase(),
          fileValidationStatus: "PASS",
          physicalDimensionStatus: extension === "pdf" ? "PASS" : "NOT_APPLICABLE",
          rasterDimensionStatus: extension === "png" ? "PASS" : "NOT_APPLICABLE",
          contentVerificationStatus: "STRUCTURE_ONLY",
          qrVerificationStatus: "NOT_RUN",
          printValidationStatus: extension === "pdf" ? "DIMENSIONS_CHECKED" : "NOT_PRINTED",
          ...(meta?.width ? { width: meta.width, height: meta.height } : {}),
          ...(extension === "pdf"
            ? { pageCount: 1, widthMm: scene.widthMm, heightMm: scene.heightMm }
            : {}),
        });
      }
    }

    const bulkCertificatePdf = await generateBulkCertificatesPdf(bulkCertificates.slice(0, 3));
    expect(bulkCertificatePdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pageCount(bulkCertificatePdf)).toBe(3);
    const firstBulkScene = buildCertificateScene(
      bulkCertificates[0]!.snapshot,
      bulkCertificates[0]!.assets,
    );
    const firstBulkBox = mediaBox(bulkCertificatePdf);
    expect(Math.abs(firstBulkBox.widthPt - mmToPt(firstBulkScene.widthMm))).toBeLessThan(0.5);
    expect(Math.abs(firstBulkBox.heightPt - mmToPt(firstBulkScene.heightMm))).toBeLessThan(0.5);
    const bulkCertificatePath = "certificates/bulk-three-fictional-students.pdf";
    await fs.writeFile(path.join(outputRoot, bulkCertificatePath), bulkCertificatePdf);
    generatedFiles.push({
      schemaVersion: 1,
      path: bulkCertificatePath,
      templateVersion: null,
      category: "BULK_STUDENT_CERTIFICATE",
      templateId: "mixed-registered-presets",
      format: "PDF",
      fileValidationStatus: "PASS",
      physicalDimensionStatus: "PASS",
      rasterDimensionStatus: "NOT_APPLICABLE",
      contentVerificationStatus: "STRUCTURE_ONLY",
      qrVerificationStatus: "NOT_RUN",
      printValidationStatus: "DIMENSIONS_CHECKED",
      pageCount: 3,
    });

    const sheetItems = Array.from({ length: 9 }, (_, index) => ({
      ...idFixture(index),
      studentName: `QA Student ${index + 1} (आरव शर्मा)`,
      design: { templateKey: "classic-academic" as const },
    }));
    const pairs = sheetItems.map((item) => {
      const { front, back } = buildIdCardScenes(
        { ...item, schoolLogoSrc: logo, signatureImageSrc: signature },
        { templateKey: "classic-academic" },
      );
      return { front, back };
    });
    const frontSheet = composeA4PrintSheetPreviewScene(
      pairs,
      { paperSize: "A4_PORTRAIT", sideMode: "FRONT_AND_BACK", cropMarks: true },
      "FRONT",
    ).scene;
    const [sheetPdf, sheetPng] = await Promise.all([
      generateStudentIdCardPrintSheetPdf(
        sheetItems,
        { templateKey: "classic-academic", sides: "FRONT_AND_BACK" },
        {
          paperSize: "A4_PORTRAIT",
          sideMode: "FRONT_AND_BACK",
          cropMarks: true,
        },
      ),
      renderDocumentSceneToPng(frontSheet, 140),
    ]);
    expect(pageCount(sheetPdf)).toBe(2);
    expect(sheetPdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    const sheetBox = mediaBox(sheetPdf);
    expect(Math.abs(sheetBox.widthPt - mmToPt(210))).toBeLessThan(0.5);
    expect(Math.abs(sheetBox.heightPt - mmToPt(297))).toBeLessThan(0.5);
    const sheetPngMeta = await sharp(sheetPng).metadata();
    for (const [relative, bytes, format, meta] of [
      ["print-sheets/a4-portrait-9-card-duplex.pdf", sheetPdf, "PDF", null],
      ["print-sheets/a4-portrait-9-card-front.png", sheetPng, "PNG", sheetPngMeta],
    ] as const) {
      await fs.writeFile(path.join(outputRoot, relative), bytes);
      generatedFiles.push({
        schemaVersion: 1,
        path: relative,
        templateVersion: null,
        category: "STUDENT_ID_CARD_PRINT_SHEET",
        templateId: "classic-academic",
        format,
        fileValidationStatus: "PASS",
        physicalDimensionStatus: format === "PDF" ? "PASS" : "NOT_APPLICABLE",
        rasterDimensionStatus: format === "PNG" ? "PASS" : "NOT_APPLICABLE",
        contentVerificationStatus: "STRUCTURE_ONLY",
        qrVerificationStatus: "NOT_RUN",
        printValidationStatus: format === "PDF" ? "DIMENSIONS_CHECKED" : "NOT_PRINTED",
        ...(meta?.width ? { width: meta.width, height: meta.height } : {}),
        ...(format === "PDF" ? { pageCount: 2, widthMm: 210, heightMm: 297 } : {}),
      });
    }
  }, 180_000);
});
